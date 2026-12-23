import { Router } from 'express';
import { all, get, run } from '../db.js';
import {
  authMiddleware, requireRole, requireActive, getSettings, nowISO, dateStr, round2, safeJson, wallet, generateCode, asyncRoute,
} from '../helpers.js';

const router = Router();
router.use(authMiddleware, requireRole('creator'), requireActive);

const PLATFORMS = ['facebook', 'instagram', 'youtube', 'tiktok', 'x', 'snapchat', 'other'];

function creatorDeals(userId) {
  return all(`
    SELECT s.*, c.name AS campaign_name, c.description AS campaign_description, c.headline AS campaign_headline,
      c.creative_url AS campaign_creative, c.end_date AS campaign_end_date, c.status AS campaign_status,
      c.target_platforms AS campaign_platforms, c.bid AS campaign_bid,
      COALESCE(ap.company_name, au.name) AS advertiser_company, au.name AS advertiser_name, au.avatar_color AS advertiser_color,
      sa.platform AS social_platform, sa.handle AS social_handle, sa.followers AS social_followers
    FROM sponsorships s JOIN campaigns c ON c.id = s.campaign_id JOIN users au ON au.id = c.advertiser_id
    LEFT JOIN advertiser_profiles ap ON ap.user_id = au.id
    LEFT JOIN social_accounts sa ON sa.id = s.social_account_id
    WHERE s.creator_id = ? ORDER BY s.updated_at DESC
  `, userId).map((d) => ({ ...d, campaign_platforms: safeJson(d.campaign_platforms, []) }));
}

function openOpportunities(userId) {
  const settings = getSettings();
  const accounts = all("SELECT * FROM social_accounts WHERE user_id = ? AND status = 'verified'", userId);
  const verifiedPlatforms = [...new Set(accounts.map((a) => a.platform))];
  if (!verifiedPlatforms.length) return [];
  const rows = all(`
    SELECT c.*, COALESCE(ap.company_name, u.name) AS advertiser_company, u.name AS advertiser_name, u.avatar_color AS advertiser_color,
      (SELECT COUNT(*) FROM sponsorships s WHERE s.campaign_id = c.id AND s.status != 'rejected') AS taken,
      (SELECT COUNT(*) FROM sponsorships s WHERE s.campaign_id = c.id AND s.creator_id = ? AND s.status != 'rejected') AS mine
    FROM campaigns c JOIN users u ON u.id = c.advertiser_id LEFT JOIN advertiser_profiles ap ON ap.user_id = u.id
    WHERE c.status = 'active' AND c.pricing_model = 'fixed' AND u.status = 'active' AND c.end_date >= ?
    ORDER BY c.created_at DESC
  `, userId, dateStr(0));
  return rows
    .map((c) => {
      const platforms = safeJson(c.target_platforms, []);
      const eligibleAccounts = accounts.filter((a) => platforms.includes(a.platform));
      return {
        id: c.id, name: c.name, headline: c.headline, description: c.description, category: c.category,
        creative_url: c.creative_url, end_date: c.end_date, creator_slots: c.creator_slots, taken: c.taken,
        spots_left: Math.max(0, c.creator_slots - c.taken), platforms, countries: safeJson(c.target_countries, []),
        languages: safeJson(c.target_languages, []), interests: safeJson(c.target_interests, []),
        advertiser_company: c.advertiser_company, advertiser_name: c.advertiser_name, advertiser_color: c.advertiser_color,
        deal_value: c.bid, your_share: round2(c.bid * (settings.creator_share / 100)),
        eligible_accounts: eligibleAccounts.map((a) => ({ id: a.id, platform: a.platform, handle: a.handle, followers: a.followers })),
        mine: c.mine,
      };
    })
    .filter((c) => c.spots_left > 0 && !c.mine && c.eligible_accounts.length > 0);
}

function earningsSeries(userId, days = 30) {
  const series = [];
  for (let i = days - 1; i >= 0; i--) series.push({ date: dateStr(-i), amount: 0 });
  const byDate = Object.fromEntries(series.map((s) => [s.date, s]));
  for (const row of all("SELECT substr(created_at, 1, 10) AS date, SUM(amount) AS amount FROM transactions WHERE user_id = ? AND type IN ('earning','bonus','adjustment') AND created_at >= ? GROUP BY substr(created_at, 1, 10)", userId, dateStr(-(days - 1)))) {
    if (byDate[row.date]) byDate[row.date].amount = round2(byDate[row.date].amount + row.amount);
  }
  return series;
}

// ---------- Overview ----------
router.get('/overview', asyncRoute(async (req, res) => {
  const settings = getSettings();
  const accounts = all('SELECT * FROM social_accounts WHERE user_id = ? ORDER BY followers DESC', req.user.id);
  const verified = accounts.filter((a) => a.status === 'verified');
  const deals = creatorDeals(req.user.id);
  const w = wallet(req.user.id);
  const opportunities = openOpportunities(req.user.id);
  const totalFollowers = verified.reduce((a, x) => a + x.followers, 0);
  const avgEngagement = verified.length ? round2(verified.reduce((a, x) => a + x.engagement_rate, 0) / verified.length) : 0;
  res.json({
    profile: req.user.profile,
    kpis: {
      totalFollowers, avgEngagement, connectedAccounts: verified.length, pendingAccounts: accounts.filter((a) => a.status === 'pending').length,
      totalEarned: w.totalEarned, available: w.available, pendingPayout: w.pendingPayout, paidOut: w.paidOut,
      activeDeals: deals.filter((d) => ['accepted', 'submitted'].includes(d.status)).length,
      actionNeeded: deals.filter((d) => d.status === 'accepted').length,
      totalDeals: deals.length, openOpportunities: opportunities.length,
    },
    accounts, deals: deals.slice(0, 5), opportunities: opportunities.slice(0, 3),
    series: earningsSeries(req.user.id, 30), creator_share: settings.creator_share, min_withdrawal: settings.min_withdrawal,
  });
}));

// ---------- Social accounts ----------
router.get('/accounts', asyncRoute(async (req, res) => {
  const accounts = all('SELECT * FROM social_accounts WHERE user_id = ? ORDER BY followers DESC', req.user.id);
  res.json({ accounts });
}));

router.post('/accounts', asyncRoute(async (req, res) => {
  const { platform, handle, url, followers, engagement_rate } = req.body || {};
  if (!PLATFORMS.includes(platform)) return res.status(400).json({ error: 'Choose a supported social platform.' });
  const cleanHandle = String(handle || '').trim();
  if (cleanHandle.length < 2 || cleanHandle.length > 60) return res.status(400).json({ error: 'Enter a valid handle (2–60 characters).' });
  let cleanUrl = String(url || '').trim();
  if (!cleanUrl) cleanUrl = `https://${platform === 'x' ? 'x.com' : platform === 'other' ? 'example.com' : platform + '.com'}/${cleanHandle.replace(/^@/, '')}`;
  try {
    const u = new URL(cleanUrl);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
  } catch { return res.status(400).json({ error: 'Enter a valid profile URL.' }); }
  const f = Math.round(Number(followers));
  const eng = Number(engagement_rate);
  if (!Number.isFinite(f) || f < 0) return res.status(400).json({ error: 'Enter a valid follower count.' });
  if (!Number.isFinite(eng) || eng < 0 || eng > 100) return res.status(400).json({ error: 'Engagement rate must be between 0 and 100.' });
  const existing = get('SELECT id FROM social_accounts WHERE user_id = ? AND platform = ? AND lower(handle) = lower(?)', req.user.id, platform, cleanHandle);
  if (existing) return res.status(409).json({ error: 'This social account is already connected.' });
  const created = run(
    "INSERT INTO social_accounts (user_id, platform, handle, url, followers, engagement_rate, status, verification_code, created_at) VALUES (?,?,?,?,?,?,'pending',?,?)",
    req.user.id, platform, cleanHandle, cleanUrl, f, round2(eng), generateCode('ADR'), nowISO()
  );
  res.status(201).json({ account: get('SELECT * FROM social_accounts WHERE id = ?', created.lastInsertRowid) });
}));

router.delete('/accounts/:id', asyncRoute(async (req, res) => {
  const account = get('SELECT * FROM social_accounts WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!account) return res.status(404).json({ error: 'Social account not found.' });
  const active = get("SELECT COUNT(*) AS c FROM sponsorships WHERE social_account_id = ? AND status IN ('applied','accepted','submitted','approved')", account.id).c;
  if (active > 0) return res.status(400).json({ error: 'This account is linked to an active or completed creator deal and cannot be disconnected.' });
  run('DELETE FROM social_accounts WHERE id = ?', account.id);
  res.json({ ok: true });
}));

// ---------- Opportunities ----------
router.get('/opportunities', asyncRoute(async (req, res) => {
  const settings = getSettings();
  const accounts = all("SELECT * FROM social_accounts WHERE user_id = ? AND status = 'verified'", req.user.id);
  res.json({ opportunities: openOpportunities(req.user.id), creator_share: settings.creator_share, verified_platforms: [...new Set(accounts.map((a) => a.platform))] });
}));

router.post('/opportunities/:campaignId/apply', asyncRoute(async (req, res) => {
  const { social_account_id, pitch } = req.body || {};
  const campaign = get(`
    SELECT c.*, u.status AS advertiser_status FROM campaigns c JOIN users u ON u.id = c.advertiser_id WHERE c.id = ?
  `, req.params.campaignId);
  if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });
  if (campaign.status !== 'active' || campaign.pricing_model !== 'fixed' || campaign.advertiser_status !== 'active') return res.status(400).json({ error: 'This collaboration is not open for applications.' });
  if (campaign.end_date < dateStr(0)) return res.status(400).json({ error: 'This collaboration has ended.' });
  const existing = get("SELECT id FROM sponsorships WHERE campaign_id = ? AND creator_id = ? AND status != 'rejected'", campaign.id, req.user.id);
  if (existing) return res.status(409).json({ error: 'You already have a deal or application for this campaign.' });
  const taken = get("SELECT COUNT(*) AS c FROM sponsorships WHERE campaign_id = ? AND status != 'rejected'", campaign.id).c;
  if (taken >= campaign.creator_slots) return res.status(400).json({ error: 'All creator slots for this campaign are filled.' });
  const account = get('SELECT * FROM social_accounts WHERE id = ? AND user_id = ?', social_account_id, req.user.id);
  if (!account) return res.status(400).json({ error: 'Choose one of your connected social accounts.' });
  if (account.status !== 'verified') return res.status(400).json({ error: 'This social account must be verified before you can apply.' });
  const platforms = safeJson(campaign.target_platforms, []);
  if (!platforms.includes(account.platform)) return res.status(400).json({ error: `This campaign accepts creators on ${platforms.join(', ')}. Choose a matching verified account.` });
  const cleanPitch = String(pitch || '').trim();
  if (cleanPitch.length < 10) return res.status(400).json({ error: 'Tell the brand a little about your idea (at least 10 characters).' });
  if (cleanPitch.length > 600) return res.status(400).json({ error: 'Keep your pitch under 600 characters.' });
  const now = nowISO();
  const created = run(
    "INSERT INTO sponsorships (campaign_id, creator_id, social_account_id, status, pitch, compensation, created_at, updated_at) VALUES (?,?,?,'applied',?,?,?,?)",
    campaign.id, req.user.id, account.id, cleanPitch, campaign.bid, now, now
  );
  res.status(201).json({ deal: creatorDeals(req.user.id).find((d) => d.id === Number(created.lastInsertRowid)) });
}));

// ---------- My deals ----------
router.get('/sponsorships', asyncRoute(async (req, res) => {
  const settings = getSettings();
  res.json({ deals: creatorDeals(req.user.id), creator_share: settings.creator_share });
}));

router.post('/sponsorships/:id/submit', asyncRoute(async (req, res) => {
  const deal = get('SELECT * FROM sponsorships WHERE id = ? AND creator_id = ?', req.params.id, req.user.id);
  if (!deal) return res.status(404).json({ error: 'Deal not found.' });
  if (deal.status !== 'accepted') return res.status(400).json({ error: 'Only accepted deals are waiting for content.' });
  const contentUrl = String(req.body?.content_url || '').trim();
  try {
    const u = new URL(contentUrl);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
  } catch { return res.status(400).json({ error: 'Enter a valid link to your published content (https://...).' }); }
  const now = nowISO();
  run("UPDATE sponsorships SET status = 'submitted', content_url = ?, submitted_at = ?, updated_at = ?, review_note = NULL WHERE id = ?", contentUrl, now, now, deal.id);
  res.json({ deal: creatorDeals(req.user.id).find((d) => d.id === deal.id) });
}));

// ---------- Earnings & payouts ----------
function earningsPayload(userId) {
  const settings = getSettings();
  const w = wallet(userId);
  const transactions = all('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100', userId);
  const payouts = all('SELECT * FROM payouts WHERE user_id = ? ORDER BY requested_at DESC, id DESC', userId);
  return {
    wallet: w, transactions, payouts, series: earningsSeries(userId, 30),
    min_withdrawal: settings.min_withdrawal, payout_methods: settings.payout_methods, payout_schedule: settings.payout_schedule,
    creator_share: settings.creator_share,
  };
}

router.get('/earnings', asyncRoute(async (req, res) => {
  res.json(earningsPayload(req.user.id));
}));

router.post('/payouts', asyncRoute(async (req, res) => {
  const settings = getSettings();
  const { amount, method, details } = req.body || {};
  const value = round2(Number(amount));
  if (!Number.isFinite(value) || value <= 0) return res.status(400).json({ error: 'Enter a valid payout amount.' });
  if (value < settings.min_withdrawal) return res.status(400).json({ error: `The minimum withdrawal is $${settings.min_withdrawal}.` });
  if (!settings.payout_methods.includes(method)) return res.status(400).json({ error: 'Choose an available payout method.' });
  const cleanDetails = String(details || '').trim();
  if (cleanDetails.length < 4) return res.status(400).json({ error: 'Enter your payout account details.' });
  const w = wallet(req.user.id);
  if (value > w.available + 0.001) return res.status(400).json({ error: `Your available balance is $${w.available.toFixed(2)}.` });
  const created = run(
    "INSERT INTO payouts (user_id, amount, method, details, status, requested_at) VALUES (?,?,?,?,'pending',?)",
    req.user.id, value, method, cleanDetails.slice(0, 160), nowISO()
  );
  res.status(201).json({ payout: get('SELECT * FROM payouts WHERE id = ?', created.lastInsertRowid), ...earningsPayload(req.user.id) });
}));

export default router;
