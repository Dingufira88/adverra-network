import { Router } from 'express';
import { all, get, run } from '../db.js';
import {
  authMiddleware, requireRole, requireActive, getSettings, nowISO, dateStr, round2, safeJson, campaignWithStats, loadUser, asyncRoute,
} from '../helpers.js';

const router = Router();
router.use(authMiddleware, requireRole('admin'), requireActive);

const PROFILE_JOIN = `LEFT JOIN advertiser_profiles ap ON ap.user_id = u.id
  LEFT JOIN creator_profiles cp ON cp.user_id = u.id
  LEFT JOIN publisher_profiles pp ON pp.user_id = u.id`;
const ACCOUNT_NAME = `COALESCE(pp.company_name, ap.company_name, cp.display_name, u.name)`;

function pctChange(curr, prev) {
  const c = Number(curr) || 0;
  const p = Number(prev) || 0;
  if (p === 0) return c === 0 ? 0 : 100;
  return Math.round(((c - p) / p) * 1000) / 10;
}

function pendingCounts() {
  const advertisers = get("SELECT COUNT(*) AS c FROM users u JOIN advertiser_profiles p ON p.user_id = u.id WHERE u.role = 'advertiser' AND u.status = 'pending' AND p.status = 'pending'").c;
  const publishers = get("SELECT COUNT(*) AS c FROM users u JOIN publisher_profiles p ON p.user_id = u.id WHERE u.role = 'publisher' AND u.status = 'pending' AND p.status = 'pending'").c;
  const creators = get("SELECT COUNT(*) AS c FROM users u JOIN creator_profiles p ON p.user_id = u.id WHERE u.role = 'creator' AND u.status = 'pending' AND p.status = 'pending'").c;
  const properties = get("SELECT COUNT(*) AS c FROM properties WHERE status = 'pending'").c;
  const social = get("SELECT COUNT(*) AS c FROM social_accounts WHERE status = 'pending'").c;
  const campaigns = get("SELECT COUNT(*) AS c FROM campaigns WHERE status = 'pending_review'").c;
  return { advertisers, publishers, creators, properties, social, campaigns, total: advertisers + publishers + creators + properties + social + campaigns };
}

function netTotals() {
  const delivered = round2(get('SELECT COALESCE(SUM(spend),0) AS v FROM campaigns').v);
  const publisherEarnings = round2(get("SELECT COALESCE(SUM(t.amount),0) AS v FROM transactions t JOIN users u ON u.id = t.user_id WHERE u.role = 'publisher'").v);
  const creatorEarnings = round2(get("SELECT COALESCE(SUM(t.amount),0) AS v FROM transactions t JOIN users u ON u.id = t.user_id WHERE u.role = 'creator'").v);
  const partnerEarnings = round2(publisherEarnings + creatorEarnings);
  const platformRevenue = round2(delivered - partnerEarnings);
  return { delivered, publisherEarnings, creatorEarnings, partnerEarnings, platformRevenue };
}

function adminCampaignList() {
  const rows = all(`
    SELECT c.*, u.name AS advertiser_name, u.email AS advertiser_email, ap.company_name AS advertiser_company,
      (SELECT COALESCE(SUM(d.impressions),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS impressions,
      (SELECT COALESCE(SUM(d.clicks),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS clicks,
      (SELECT COALESCE(SUM(d.views),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS views,
      (SELECT COALESCE(SUM(d.conversions),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS conversions,
      (SELECT COALESCE(SUM(d.installs),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS installs,
      (SELECT i.status FROM invoices i WHERE i.campaign_id = c.id ORDER BY i.id DESC LIMIT 1) AS invoice_status,
      (SELECT COUNT(*) FROM sponsorships s WHERE s.campaign_id = c.id AND s.status NOT IN ('rejected')) AS deal_count
    FROM campaigns c JOIN users u ON u.id = c.advertiser_id LEFT JOIN advertiser_profiles ap ON ap.user_id = u.id
    ORDER BY c.created_at DESC
  `);
  return rows.map((c) => ({ ...campaignWithStats(c), ctr: c.impressions ? round2((c.clicks / c.impressions) * 100) : 0 }));
}

// ---------- Overview ----------
router.get('/overview', asyncRoute(async (req, res) => {
  const settings = getSettings();
  const totals = netTotals();
  const counts = {
    activeCampaigns: get("SELECT COUNT(*) AS c FROM campaigns WHERE status = 'active'").c,
    advertisers: get("SELECT COUNT(*) AS c FROM users WHERE role = 'advertiser' AND status = 'active'").c,
    creators: get("SELECT COUNT(*) AS c FROM users WHERE role = 'creator' AND status = 'active'").c,
    publishers: get("SELECT COUNT(*) AS c FROM users WHERE role = 'publisher' AND status = 'active'").c,
    verifiedProperties: get("SELECT COUNT(*) AS c FROM properties WHERE status = 'verified'").c,
    openFraud: get("SELECT COUNT(*) AS c FROM fraud_alerts WHERE status IN ('open','investigating')").c,
    highFraud: get("SELECT COUNT(*) AS c FROM fraud_alerts WHERE severity = 'high' AND status IN ('open','investigating')").c,
    pendingTickets: get("SELECT COUNT(*) AS c FROM tickets WHERE status IN ('open','in_progress')").c,
    blockedEvents: get("SELECT COUNT(*) AS c FROM ad_events WHERE is_fraud = 1").c,
  };
  const pending = pendingCounts();

  const series = [];
  for (let i = 13; i >= 0; i--) series.push({ date: dateStr(-i), impressions: 0, clicks: 0, spend: 0, platform: 0 });
  const byDate = Object.fromEntries(series.map((s) => [s.date, s]));
  for (const row of all('SELECT date, SUM(impressions) AS impressions, SUM(clicks) AS clicks, SUM(spend) AS spend, SUM(platform_fee) AS platform FROM daily_stats WHERE date >= ? GROUP BY date', dateStr(-13))) {
    if (byDate[row.date]) {
      byDate[row.date].impressions += row.impressions;
      byDate[row.date].clicks += row.clicks;
      byDate[row.date].spend += round2(row.spend);
      byDate[row.date].platform += round2(row.platform);
    }
  }
  for (const s of series) s.ctr = s.impressions ? round2((s.clicks / s.impressions) * 100) : 0;

  const last7 = series.slice(7).reduce((a, s) => ({ spend: a.spend + s.spend, impressions: a.impressions + s.impressions, clicks: a.clicks + s.clicks }), { spend: 0, impressions: 0, clicks: 0 });
  const prev7 = series.slice(0, 7).reduce((a, s) => ({ spend: a.spend + s.spend, impressions: a.impressions + s.impressions, clicks: a.clicks + s.clicks }), { spend: 0, impressions: 0, clicks: 0 });

  const totalImpr = get('SELECT COALESCE(SUM(impressions),0) AS v FROM daily_stats').v;
  const totalClicks = get('SELECT COALESCE(SUM(clicks),0) AS v FROM daily_stats').v;

  const topCampaigns = adminCampaignList().filter((c) => c.spend > 0).sort((a, b) => b.spend - a.spend).slice(0, 5);
  const topPublishers = all(`
    SELECT u.id, u.name, pp.company_name, COALESCE(SUM(t.amount),0) AS total_earned,
      (SELECT COUNT(*) FROM properties p WHERE p.user_id = u.id AND p.status = 'verified') AS properties
    FROM users u JOIN publisher_profiles pp ON pp.user_id = u.id
    LEFT JOIN transactions t ON t.user_id = u.id
    WHERE u.role = 'publisher' AND u.status = 'active'
    GROUP BY u.id ORDER BY total_earned DESC LIMIT 5
  `).map((p) => ({ ...p, total_earned: round2(p.total_earned) }));

  const alerts = all(`
    SELECT f.*, c.name AS campaign_name, p.name AS property_name
    FROM fraud_alerts f LEFT JOIN campaigns c ON c.id = f.campaign_id LEFT JOIN properties p ON p.id = f.property_id
    ORDER BY f.detected_at DESC LIMIT 4
  `).map((a) => ({ ...a, metadata: safeJson(a.metadata, {}) }));

  const pendingCampaigns = adminCampaignList().filter((c) => c.status === 'pending_review').slice(0, 4);
  const spendByModel = all("SELECT pricing_model AS name, ROUND(SUM(spend),2) AS value FROM campaigns WHERE spend > 0 GROUP BY pricing_model ORDER BY value DESC");
  const recentInvoices = all(`
    SELECT i.*, COALESCE(ap.company_name, u.name) AS advertiser_name, c.name AS campaign_name
    FROM invoices i JOIN users u ON u.id = i.advertiser_id LEFT JOIN advertiser_profiles ap ON ap.user_id = u.id
    LEFT JOIN campaigns c ON c.id = i.campaign_id ORDER BY i.issued_at DESC, i.id DESC LIMIT 5
  `);

  res.json({
    totals: { ...totals, impressions: totalImpr, clicks: totalClicks, avgCtr: totalImpr ? round2((totalClicks / totalImpr) * 100) : 0 },
    counts,
    pending,
    deltas: {
      spend: pctChange(last7.spend, prev7.spend),
      impressions: pctChange(last7.impressions, prev7.impressions),
      clicks: pctChange(last7.clicks, prev7.clicks),
    },
    series,
    spendByModel,
    topCampaigns,
    topPublishers,
    alerts,
    pendingCampaigns,
    recentInvoices,
    shares: { publisher_share: settings.publisher_share, creator_share: settings.creator_share },
  });
}));

// ---------- Approvals ----------
router.get('/approvals', asyncRoute(async (req, res) => {
  const advertisers = all(`
    SELECT u.id AS user_id, u.name, u.email, u.created_at, ap.company_name, ap.website, ap.industry, ap.billing_email
    FROM users u JOIN advertiser_profiles ap ON ap.user_id = u.id
    WHERE u.role = 'advertiser' AND u.status = 'pending' AND ap.status = 'pending' ORDER BY u.created_at DESC
  `);
  const publishers = all(`
    SELECT u.id AS user_id, u.name, u.email, u.created_at, pp.company_name, pp.website, pp.payout_method
    FROM users u JOIN publisher_profiles pp ON pp.user_id = u.id
    WHERE u.role = 'publisher' AND u.status = 'pending' AND pp.status = 'pending' ORDER BY u.created_at DESC
  `);
  const creators = all(`
    SELECT u.id AS user_id, u.name, u.email, u.created_at, cp.display_name, cp.niche, cp.bio,
      (SELECT COUNT(*) FROM social_accounts s WHERE s.user_id = u.id) AS social_count
    FROM users u JOIN creator_profiles cp ON cp.user_id = u.id
    WHERE u.role = 'creator' AND u.status = 'pending' AND cp.status = 'pending' ORDER BY u.created_at DESC
  `);
  const properties = all(`
    SELECT p.*, u.name AS owner_name, u.email AS owner_email
    FROM properties p JOIN users u ON u.id = p.user_id WHERE p.status = 'pending' ORDER BY p.created_at DESC
  `);
  const social = all(`
    SELECT s.*, u.name AS creator_name, u.email AS creator_email
    FROM social_accounts s JOIN users u ON u.id = s.user_id WHERE s.status = 'pending' ORDER BY s.created_at DESC
  `);
  const campaigns = adminCampaignList().filter((c) => c.status === 'pending_review');
  res.json({ advertisers, publishers, creators, properties, social, campaigns, counts: pendingCounts() });
}));

router.post('/registrations/:id/approve', asyncRoute(async (req, res) => {
  const user = loadUser(req.params.id);
  if (!user || !['advertiser', 'creator', 'publisher'].includes(user.role)) return res.status(404).json({ error: 'Registration not found.' });
  if (user.status !== 'pending') return res.status(400).json({ error: 'This registration is not awaiting review.' });
  run("UPDATE users SET status = 'active' WHERE id = ?", user.id);
  const table = user.role === 'advertiser' ? 'advertiser_profiles' : user.role === 'creator' ? 'creator_profiles' : 'publisher_profiles';
  run(`UPDATE ${table} SET status = 'approved', rejection_reason = NULL WHERE user_id = ?`, user.id);
  res.json({ user: loadUser(user.id) });
}));

router.post('/registrations/:id/reject', asyncRoute(async (req, res) => {
  const user = loadUser(req.params.id);
  if (!user || !['advertiser', 'creator', 'publisher'].includes(user.role)) return res.status(404).json({ error: 'Registration not found.' });
  if (user.status !== 'pending') return res.status(400).json({ error: 'This registration is not awaiting review.' });
  const reason = String(req.body?.reason || 'The application did not meet our current onboarding requirements.').trim();
  run("UPDATE users SET status = 'rejected' WHERE id = ?", user.id);
  const table = user.role === 'advertiser' ? 'advertiser_profiles' : user.role === 'creator' ? 'creator_profiles' : 'publisher_profiles';
  run(`UPDATE ${table} SET status = 'rejected', rejection_reason = ? WHERE user_id = ?`, reason, user.id);
  res.json({ user: loadUser(user.id) });
}));

router.post('/properties/:id/review', asyncRoute(async (req, res) => {
  const { decision, reason } = req.body || {};
  if (!['approve', 'reject'].includes(decision)) return res.status(400).json({ error: 'Decision must be approve or reject.' });
  const property = get('SELECT * FROM properties WHERE id = ?', req.params.id);
  if (!property) return res.status(404).json({ error: 'Property not found.' });
  if (property.status !== 'pending') return res.status(400).json({ error: 'This property is not awaiting review.' });
  const now = nowISO();
  if (decision === 'approve') {
    run("UPDATE properties SET status = 'verified', verified_at = ?, rejection_reason = NULL WHERE id = ?", now, property.id);
  } else {
    run("UPDATE properties SET status = 'rejected', rejection_reason = ? WHERE id = ?", String(reason || 'Ownership could not be confirmed.').trim(), property.id);
  }
  res.json({ property: get('SELECT * FROM properties WHERE id = ?', property.id) });
}));

router.post('/social/:id/review', asyncRoute(async (req, res) => {
  const { decision, reason } = req.body || {};
  if (!['approve', 'reject'].includes(decision)) return res.status(400).json({ error: 'Decision must be approve or reject.' });
  const account = get('SELECT * FROM social_accounts WHERE id = ?', req.params.id);
  if (!account) return res.status(404).json({ error: 'Social account not found.' });
  if (account.status !== 'pending') return res.status(400).json({ error: 'This social account is not awaiting review.' });
  if (decision === 'approve') {
    run("UPDATE social_accounts SET status = 'verified', verified_at = ?, rejection_reason = NULL WHERE id = ?", nowISO(), account.id);
  } else {
    run("UPDATE social_accounts SET status = 'rejected', rejection_reason = ? WHERE id = ?", String(reason || 'We could not verify ownership of this account.').trim(), account.id);
  }
  res.json({ account: get('SELECT * FROM social_accounts WHERE id = ?', account.id) });
}));

// ---------- Users ----------
router.get('/users', asyncRoute(async (req, res) => {
  const { role, status, q } = req.query;
  const where = ['1 = 1'];
  const params = [];
  if (role && role !== 'all') { where.push('u.role = ?'); params.push(role); }
  if (status && status !== 'all') { where.push('u.status = ?'); params.push(status); }
  if (q) { where.push("(lower(u.name) LIKE ? OR lower(u.email) LIKE ? OR lower(COALESCE(ap.company_name, pp.company_name, '')) LIKE ?)"); const term = `%${String(q).toLowerCase()}%`; params.push(term, term, term); }
  const users = all(`
    SELECT u.id, u.name, u.email, u.role, u.status, u.avatar_color, u.created_at,
      ${ACCOUNT_NAME} AS account_name, ap.industry, cp.niche, COALESCE(ap.website, pp.website) AS website,
      (SELECT COUNT(*) FROM properties p WHERE p.user_id = u.id) AS property_count,
      (SELECT COUNT(*) FROM social_accounts s WHERE s.user_id = u.id) AS social_count,
      (SELECT COUNT(*) FROM campaigns c WHERE c.advertiser_id = u.id) AS campaign_count,
      (SELECT COALESCE(SUM(t.amount),0) FROM transactions t WHERE t.user_id = u.id) AS total_earned,
      (SELECT COALESCE(SUM(c.spend),0) FROM campaigns c WHERE c.advertiser_id = u.id) AS total_spend
    FROM users u ${PROFILE_JOIN} WHERE ${where.join(' AND ')} ORDER BY u.created_at DESC
  `, ...params);
  res.json({
    users: users.map((u) => ({ ...u, total_earned: round2(u.total_earned), total_spend: round2(u.total_spend) })),
    counts: {
      all: get('SELECT COUNT(*) AS c FROM users').c,
      admin: get("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").c,
      advertiser: get("SELECT COUNT(*) AS c FROM users WHERE role = 'advertiser'").c,
      creator: get("SELECT COUNT(*) AS c FROM users WHERE role = 'creator'").c,
      publisher: get("SELECT COUNT(*) AS c FROM users WHERE role = 'publisher'").c,
    },
  });
}));

router.post('/users/:id/status', asyncRoute(async (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'suspended'].includes(status)) return res.status(400).json({ error: 'Status must be active or suspended.' });
  const target = loadUser(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.role === 'admin') return res.status(400).json({ error: 'Administrator accounts cannot be suspended here.' });
  if (status === 'active' && target.status === 'pending') {
    run("UPDATE users SET status = 'active' WHERE id = ?", target.id);
    const table = target.role === 'advertiser' ? 'advertiser_profiles' : target.role === 'creator' ? 'creator_profiles' : 'publisher_profiles';
    run(`UPDATE ${table} SET status = 'approved', rejection_reason = NULL WHERE user_id = ?`, target.id);
  } else {
    run('UPDATE users SET status = ? WHERE id = ?', status, target.id);
  }
  res.json({ user: loadUser(target.id) });
}));

// ---------- Campaigns ----------
router.get('/campaigns', asyncRoute(async (req, res) => {
  res.json({ campaigns: adminCampaignList() });
}));

router.post('/campaigns/:id/review', asyncRoute(async (req, res) => {
  const { decision, reason, note } = req.body || {};
  if (!['approve', 'reject'].includes(decision)) return res.status(400).json({ error: 'Decision must be approve or reject.' });
  const campaign = get('SELECT * FROM campaigns WHERE id = ?', req.params.id);
  if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });
  if (campaign.status !== 'pending_review') return res.status(400).json({ error: 'Only campaigns awaiting review can be approved or rejected.' });
  const now = nowISO();
  if (decision === 'approve') {
    run("UPDATE campaigns SET status = 'active', reviewed_by = ?, review_note = ?, rejection_reason = NULL, updated_at = ? WHERE id = ?", req.user.id, note || null, now, campaign.id);
    run("UPDATE invoices SET status = 'paid', paid_at = ? WHERE campaign_id = ? AND status = 'due'", now, campaign.id);
  } else {
    run("UPDATE campaigns SET status = 'rejected', reviewed_by = ?, rejection_reason = ?, updated_at = ? WHERE id = ?", req.user.id, String(reason || 'The campaign did not meet our advertising policies.').trim(), now, campaign.id);
    run("UPDATE invoices SET status = 'void' WHERE campaign_id = ? AND status = 'due'", campaign.id);
  }
  res.json({ campaign: adminCampaignList().find((c) => c.id === campaign.id) });
}));

router.post('/campaigns/:id/status', asyncRoute(async (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'paused', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Invalid campaign status.' });
  const campaign = get('SELECT * FROM campaigns WHERE id = ?', req.params.id);
  if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });
  if (campaign.status === 'pending_review' || campaign.status === 'rejected') {
    return res.status(400).json({ error: 'This campaign must be approved before its delivery status can change.' });
  }
  if (status === 'active' && campaign.status !== 'paused') return res.status(400).json({ error: 'Only paused campaigns can be resumed.' });
  if (status === 'paused' && campaign.status !== 'active') return res.status(400).json({ error: 'Only active campaigns can be paused.' });
  if (status === 'cancelled' && ['completed', 'cancelled'].includes(campaign.status)) return res.status(400).json({ error: 'This campaign can no longer be cancelled.' });
  run('UPDATE campaigns SET status = ?, updated_at = ? WHERE id = ?', status, nowISO(), campaign.id);
  if (status === 'cancelled') run("UPDATE invoices SET status = 'void' WHERE campaign_id = ? AND status = 'due'", campaign.id);
  res.json({ campaign: adminCampaignList().find((c) => c.id === campaign.id) });
}));

// ---------- Payouts ----------
router.get('/payouts', asyncRoute(async (req, res) => {
  const status = req.query.status;
  const where = status && status !== 'all' ? 'WHERE po.status = ?' : '';
  const params = status && status !== 'all' ? [status] : [];
  const payouts = all(`
    SELECT po.*, u.name AS user_name, u.email AS user_email, u.role AS user_role, ${ACCOUNT_NAME} AS account_name
    FROM payouts po JOIN users u ON u.id = po.user_id ${PROFILE_JOIN} ${where}
    ORDER BY CASE WHEN po.status = 'pending' THEN 0 ELSE 1 END, po.requested_at DESC
  `, ...params);
  const pending = get("SELECT COUNT(*) AS count, COALESCE(SUM(amount),0) AS total FROM payouts WHERE status = 'pending'");
  const paid = get("SELECT COUNT(*) AS count, COALESCE(SUM(amount),0) AS total FROM payouts WHERE status = 'paid'");
  res.json({ payouts, summary: { pendingCount: pending.count, pendingTotal: round2(pending.total), paidCount: paid.count, paidTotal: round2(paid.total) } });
}));

router.post('/payouts/:id', asyncRoute(async (req, res) => {
  const { action, note } = req.body || {};
  if (!['pay', 'reject'].includes(action)) return res.status(400).json({ error: 'Action must be pay or reject.' });
  const payout = get('SELECT * FROM payouts WHERE id = ?', req.params.id);
  if (!payout) return res.status(404).json({ error: 'Payout request not found.' });
  if (payout.status !== 'pending') return res.status(400).json({ error: 'This payout request was already processed.' });
  const now = nowISO();
  if (action === 'pay') {
    run("UPDATE payouts SET status = 'paid', processed_at = ?, note = ? WHERE id = ?", now, String(note || `Paid via ${String(payout.method).replace('_', ' ')}`).trim(), payout.id);
  } else {
    run("UPDATE payouts SET status = 'rejected', processed_at = ?, note = ? WHERE id = ?", now, String(note || 'Payout request rejected. Funds returned to your available balance.').trim(), payout.id);
  }
  res.json({ payout: get('SELECT * FROM payouts WHERE id = ?', payout.id) });
}));

// ---------- Fraud center ----------
router.get('/fraud', asyncRoute(async (req, res) => {
  const settings = getSettings();
  const alerts = all(`
    SELECT f.*, c.name AS campaign_name, p.name AS property_name, p.user_id AS property_owner_id
    FROM fraud_alerts f LEFT JOIN campaigns c ON c.id = f.campaign_id LEFT JOIN properties p ON p.id = f.property_id
    ORDER BY CASE WHEN f.status IN ('open','investigating') THEN 0 ELSE 1 END, f.detected_at DESC
  `).map((a) => ({ ...a, metadata: safeJson(a.metadata, {}) }));
  const stats = {
    open: alerts.filter((a) => a.status === 'open').length,
    investigating: alerts.filter((a) => a.status === 'investigating').length,
    high: alerts.filter((a) => a.severity === 'high' && ['open', 'investigating'].includes(a.status)).length,
    resolved: alerts.filter((a) => ['resolved', 'dismissed'].includes(a.status)).length,
    blockedEvents: get('SELECT COUNT(*) AS c FROM ad_events WHERE is_fraud = 1').c,
    billedEvents: get('SELECT COUNT(*) AS c FROM ad_events WHERE is_fraud = 0').c,
  };
  const rules = [
    { key: 'click_velocity', label: 'Click velocity limit', value: `${settings.fraud_click_threshold} clicks / IP / 5 min`, description: 'Clicks above this limit from one IP are blocked from billing and create a high-severity alert.' },
    { key: 'duplicate_click', label: 'Duplicate click window', value: '1 click / 30 sec', description: 'Repeat clicks from the same IP on the same campaign within 30 seconds are marked as fraud.' },
    { key: 'ctr_anomaly', label: 'CTR anomaly threshold', value: `${settings.fraud_ctr_threshold}% over 5 min`, description: 'When short-window CTR passes this limit, an engagement anomaly alert is opened for review.' },
    { key: 'budget_guard', label: 'Budget guard', value: 'Daily + total caps', description: 'Delivery stops automatically when a campaign reaches its daily or total budget.' },
  ];
  res.json({ alerts, stats, rules });
}));

router.post('/fraud/:id', asyncRoute(async (req, res) => {
  const { status, note } = req.body || {};
  if (!['investigating', 'resolved', 'dismissed'].includes(status)) return res.status(400).json({ error: 'Invalid alert status.' });
  const alert = get('SELECT * FROM fraud_alerts WHERE id = ?', req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alert not found.' });
  const now = nowISO();
  const final = ['resolved', 'dismissed'].includes(status);
  run(
    'UPDATE fraud_alerts SET status = ?, resolved_at = ?, resolution_note = COALESCE(?, resolution_note) WHERE id = ?',
    status, final ? now : null, note ? String(note).trim() : null, alert.id
  );
  res.json({ alert: get('SELECT * FROM fraud_alerts WHERE id = ?', alert.id) });
}));

// ---------- Finance ----------
router.get('/finance', asyncRoute(async (req, res) => {
  const totals = netTotals();
  const invoices = all(`
    SELECT i.*, COALESCE(ap.company_name, u.name) AS advertiser_name, c.name AS campaign_name
    FROM invoices i JOIN users u ON u.id = i.advertiser_id LEFT JOIN advertiser_profiles ap ON ap.user_id = u.id
    LEFT JOIN campaigns c ON c.id = i.campaign_id ORDER BY i.issued_at DESC, i.id DESC
  `);
  const collected = round2(invoices.filter((i) => i.status === 'paid').reduce((a, i) => a + i.total, 0));
  const outstanding = round2(invoices.filter((i) => i.status === 'due').reduce((a, i) => a + i.total, 0));
  const voided = round2(invoices.filter((i) => i.status === 'void').reduce((a, i) => a + i.total, 0));

  const settings = getSettings();
  const share = settings.creator_share / 100;
  const series = [];
  for (let i = 29; i >= 0; i--) series.push({ date: dateStr(-i), spend: 0, publisherPayout: 0, creatorPayout: 0, platform: 0 });
  const byDate = Object.fromEntries(series.map((s) => [s.date, s]));
  for (const row of all('SELECT date, SUM(spend) AS spend, SUM(publisher_payout) AS pub, SUM(platform_fee) AS fee FROM daily_stats WHERE date >= ? GROUP BY date', dateStr(-29))) {
    const s = byDate[row.date];
    if (s) {
      s.spend += row.spend;
      s.publisherPayout += row.pub;
      s.platform += row.fee;
    }
  }
  for (const row of all("SELECT compensation, reviewed_at FROM sponsorships WHERE status = 'approved' AND reviewed_at >= ?", dateStr(-29))) {
    const s = byDate[String(row.reviewed_at).slice(0, 10)];
    if (s) {
      s.spend += row.compensation;
      s.creatorPayout += row.compensation * share;
      s.platform += row.compensation * (1 - share);
    }
  }
  for (const s of series) {
    s.spend = round2(s.spend); s.publisherPayout = round2(s.publisherPayout);
    s.creatorPayout = round2(s.creatorPayout); s.platform = round2(s.platform);
  }
  const spendByModel = all("SELECT pricing_model AS name, ROUND(SUM(spend),2) AS value FROM campaigns WHERE spend > 0 GROUP BY pricing_model ORDER BY value DESC");
  const topAdvertisers = all(`
    SELECT u.id, COALESCE(ap.company_name, u.name) AS name, ROUND(SUM(c.spend),2) AS spend, COUNT(c.id) AS campaigns
    FROM users u JOIN advertiser_profiles ap ON ap.user_id = u.id LEFT JOIN campaigns c ON c.advertiser_id = u.id
    WHERE u.role = 'advertiser' GROUP BY u.id ORDER BY spend DESC LIMIT 5
  `);
  const payouts = get("SELECT COUNT(*) AS pending_count, COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END),0) AS pending_total, COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END),0) AS paid_total FROM payouts");
  res.json({
    totals: { ...totals, invoiced: round2(collected + outstanding + voided), collected, outstanding, voided },
    invoices,
    series,
    spendByModel,
    topAdvertisers,
    payouts: { pendingCount: payouts.pending_count, pendingTotal: round2(payouts.pending_total), paidTotal: round2(payouts.paid_total) },
    shares: { publisher_share: settings.publisher_share, creator_share: settings.creator_share },
  });
}));

// ---------- Settings ----------
router.get('/settings', asyncRoute(async (req, res) => {
  const { raw, ...rest } = getSettings();
  res.json({ settings: rest });
}));

router.put('/settings', asyncRoute(async (req, res) => {
  const b = req.body || {};
  const updates = {};
  const num = (key, min, max, label) => {
    if (b[key] === undefined) return;
    const v = Number(b[key]);
    if (!Number.isFinite(v) || v < min || v > max) throw Object.assign(new Error(`${label} must be between ${min} and ${max}.`), { status: 400 });
    updates[key] = String(v);
  };
  try {
    num('publisher_share', 0, 95, 'Publisher revenue share');
    num('creator_share', 0, 95, 'Creator revenue share');
    num('min_withdrawal', 0, 100000, 'Minimum withdrawal');
    num('fraud_click_threshold', 1, 100, 'Click velocity limit');
    num('fraud_ctr_threshold', 1, 100, 'CTR anomaly threshold');
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
  if (b.payout_methods !== undefined) {
    const allowed = ['bank_transfer', 'paypal', 'wise', 'crypto'];
    if (!Array.isArray(b.payout_methods) || !b.payout_methods.length || b.payout_methods.some((m) => !allowed.includes(m))) {
      return res.status(400).json({ error: 'Choose at least one valid payout method.' });
    }
    updates.payout_methods = JSON.stringify(b.payout_methods);
  }
  if (b.require_campaign_review !== undefined) updates.require_campaign_review = b.require_campaign_review ? 'true' : 'false';
  if (b.support_email !== undefined) {
    if (!/^\S+@\S+\.\S+$/.test(String(b.support_email))) return res.status(400).json({ error: 'Enter a valid support email.' });
    updates.support_email = String(b.support_email).trim();
  }
  if (b.payout_schedule !== undefined) updates.payout_schedule = String(b.payout_schedule).trim().slice(0, 40) || 'Net-15';
  if (b.platform_name !== undefined) updates.platform_name = String(b.platform_name).trim().slice(0, 40) || 'Adverra';

  for (const [key, value] of Object.entries(updates)) {
    run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
  }
  const { raw, ...rest } = getSettings();
  res.json({ settings: rest, message: 'Settings saved.' });
}));

// ---------- Support tickets ----------
router.get('/tickets', asyncRoute(async (req, res) => {
  const tickets = all(`
    SELECT t.*, u.name AS user_name, u.email AS user_email, u.role AS user_role, ${ACCOUNT_NAME} AS account_name,
      (SELECT COUNT(*) FROM ticket_messages m WHERE m.ticket_id = t.id) AS message_count,
      (SELECT body FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_message
    FROM tickets t JOIN users u ON u.id = t.user_id ${PROFILE_JOIN}
    ORDER BY CASE WHEN t.status IN ('open','in_progress') THEN 0 ELSE 1 END, t.updated_at DESC
  `);
  res.json({ tickets });
}));

router.get('/tickets/:id', asyncRoute(async (req, res) => {
  const ticket = get(`
    SELECT t.*, u.name AS user_name, u.email AS user_email, u.role AS user_role, ${ACCOUNT_NAME} AS account_name
    FROM tickets t JOIN users u ON u.id = t.user_id ${PROFILE_JOIN} WHERE t.id = ?
  `, req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  const messages = all(`
    SELECT m.*, u.name AS sender_name, u.role AS sender_role FROM ticket_messages m JOIN users u ON u.id = m.sender_id
    WHERE m.ticket_id = ? ORDER BY m.id ASC
  `, ticket.id);
  res.json({ ticket, messages });
}));

router.post('/tickets/:id/reply', asyncRoute(async (req, res) => {
  const ticket = get('SELECT * FROM tickets WHERE id = ?', req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  const message = String(req.body?.message || '').trim();
  const requestedStatus = req.body?.status;
  if (!message && !requestedStatus) return res.status(400).json({ error: 'Write a reply or choose a new status.' });
  const now = nowISO();
  if (message) run('INSERT INTO ticket_messages (ticket_id, sender_id, body, created_at) VALUES (?,?,?,?)', ticket.id, req.user.id, message, now);
  let status = ticket.status;
  if (['open', 'in_progress', 'resolved'].includes(requestedStatus)) status = requestedStatus;
  else if (ticket.status === 'open' && message) status = 'in_progress';
  run('UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?', status, now, ticket.id);
  const messages = all(`
    SELECT m.*, u.name AS sender_name, u.role AS sender_role FROM ticket_messages m JOIN users u ON u.id = m.sender_id
    WHERE m.ticket_id = ? ORDER BY m.id ASC
  `, ticket.id);
  res.json({ ticket: get('SELECT * FROM tickets WHERE id = ?', ticket.id), messages });
}));

export default router;
