import { Router } from 'express';
import { all, get, run, tx } from '../db.js';
import {
  authMiddleware, requireRole, requireActive, getSettings, nowISO, dateStr, addDays, round2, safeJson,
  campaignWithStats, nextInvoiceNumber, creditEarning, asyncRoute,
} from '../helpers.js';

const router = Router();
router.use(authMiddleware, requireRole('advertiser'), requireActive);

const OBJECTIVES = ['views', 'clicks', 'conversions', 'app_installs', 'brand_awareness'];
const PRICING = ['CPM', 'CPC', 'CPA', 'fixed'];
const PLATFORMS = ['website', 'mobile_app', 'facebook', 'instagram', 'youtube', 'tiktok', 'x', 'snapchat', 'other'];
const SOCIAL = ['facebook', 'instagram', 'youtube', 'tiktok', 'x', 'snapchat', 'other'];

function bad(message) {
  throw Object.assign(new Error(message), { status: 400 });
}
function validDate(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T00:00:00Z`).getTime());
}
function validUrl(s) {
  try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:'; } catch { return false; }
}
function pctChange(curr, prev) {
  const c = Number(curr) || 0, p = Number(prev) || 0;
  if (p === 0) return c === 0 ? 0 : 100;
  return Math.round(((c - p) / p) * 1000) / 10;
}

function campaignRows(advertiserId, onlyId = null) {
  const params = [advertiserId];
  let extra = '';
  if (onlyId != null) { extra = 'AND c.id = ?'; params.push(onlyId); }
  const rows = all(`
    SELECT c.*,
      (SELECT COALESCE(SUM(d.impressions),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS impressions,
      (SELECT COALESCE(SUM(d.clicks),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS clicks,
      (SELECT COALESCE(SUM(d.views),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS views,
      (SELECT COALESCE(SUM(d.conversions),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS conversions,
      (SELECT COALESCE(SUM(d.installs),0) FROM daily_stats d WHERE d.campaign_id = c.id) AS installs,
      (SELECT i.status FROM invoices i WHERE i.campaign_id = c.id ORDER BY i.id DESC LIMIT 1) AS invoice_status,
      (SELECT COUNT(*) FROM sponsorships s WHERE s.campaign_id = c.id AND s.status NOT IN ('rejected')) AS deal_count,
      (SELECT COUNT(*) FROM sponsorships s WHERE s.campaign_id = c.id AND s.status = 'approved') AS approved_deals
    FROM campaigns c WHERE c.advertiser_id = ? ${extra} ORDER BY c.created_at DESC, c.id DESC
  `, ...params);
  return rows.map((c) => ({
    ...campaignWithStats(c),
    ctr: c.impressions ? round2((c.clicks / c.impressions) * 100) : 0,
    remaining: round2(Math.max(0, c.budget_total - c.spend)),
    progress: c.budget_total ? Math.min(100, Math.round((c.spend / c.budget_total) * 100)) : 0,
    spots_left: c.pricing_model === 'fixed' ? Math.max(0, c.creator_slots - c.deal_count) : null,
  }));
}

function advertiserSeries(advertiserId, days) {
  const series = [];
  for (let i = days - 1; i >= 0; i--) series.push({ date: dateStr(-i), impressions: 0, clicks: 0, views: 0, conversions: 0, installs: 0, spend: 0 });
  const byDate = Object.fromEntries(series.map((s) => [s.date, s]));
  for (const row of all(`
    SELECT d.date, SUM(d.impressions) AS impressions, SUM(d.clicks) AS clicks, SUM(d.views) AS views,
      SUM(d.conversions) AS conversions, SUM(d.installs) AS installs, SUM(d.spend) AS spend
    FROM daily_stats d JOIN campaigns c ON c.id = d.campaign_id
    WHERE c.advertiser_id = ? AND d.date >= ? GROUP BY d.date
  `, advertiserId, dateStr(-(days - 1)))) {
    const s = byDate[row.date];
    if (s) {
      s.impressions += row.impressions; s.clicks += row.clicks; s.views += row.views;
      s.conversions += row.conversions; s.installs += row.installs; s.spend += row.spend;
    }
  }
  for (const row of all(`
    SELECT s.compensation, s.reviewed_at FROM sponsorships s JOIN campaigns c ON c.id = s.campaign_id
    WHERE c.advertiser_id = ? AND s.status = 'approved' AND s.reviewed_at >= ?
  `, advertiserId, dateStr(-(days - 1)))) {
    const s = byDate[String(row.reviewed_at).slice(0, 10)];
    if (s) s.spend += row.compensation;
  }
  for (const s of series) {
    s.spend = round2(s.spend);
    s.ctr = s.impressions ? round2((s.clicks / s.impressions) * 100) : 0;
  }
  return series;
}

function createInvoice(advertiserId, campaignId, description, amount, paid) {
  const today = dateStr(0);
  run(
    'INSERT INTO invoices (invoice_no, advertiser_id, campaign_id, description, amount, tax, total, status, issued_at, due_at, paid_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    nextInvoiceNumber(), advertiserId, campaignId, description, amount, 0, amount, paid ? 'paid' : 'due', today, addDays(today, 7), paid ? nowISO() : null
  );
}

function validateCampaign(body, existingSpend = 0) {
  const b = body || {};
  const name = String(b.name || '').trim();
  const headline = String(b.headline || '').trim();
  const description = String(b.description || '').trim();
  if (name.length < 3 || name.length > 100) bad('Campaign name must be between 3 and 100 characters.');
  if (!OBJECTIVES.includes(b.objective)) bad('Choose a valid campaign objective.');
  if (!PRICING.includes(b.pricing_model)) bad('Choose a valid pricing model.');
  const pricing = b.pricing_model;
  const bid = Number(b.bid);
  if (!Number.isFinite(bid) || bid <= 0) bad('Enter a valid bid or rate.');
  if (bid > 100000) bad('The bid is too large.');
  let budgetTotal, budgetDaily, creatorSlots = 0;
  if (pricing === 'fixed') {
    creatorSlots = Math.round(Number(b.creator_slots || 0));
    if (!Number.isInteger(creatorSlots) || creatorSlots < 1 || creatorSlots > 100) bad('Creator deals need between 1 and 100 creator slots.');
    budgetTotal = round2(bid * creatorSlots);
    budgetDaily = budgetTotal;
  } else {
    budgetTotal = Number(b.budget_total);
    budgetDaily = Number(b.budget_daily);
    if (!Number.isFinite(budgetTotal) || budgetTotal < 10) bad('Total budget must be at least $10.');
    if (!Number.isFinite(budgetDaily) || budgetDaily < 1) bad('Daily budget must be at least $1.');
    if (budgetDaily > budgetTotal) bad('Daily budget cannot be more than the total budget.');
    budgetTotal = round2(budgetTotal);
    budgetDaily = round2(budgetDaily);
  }
  if (budgetTotal < existingSpend - 0.01) bad(`Total budget cannot be lower than the amount already spent ($${round2(existingSpend)}).`);
  if (!validDate(b.start_date) || !validDate(b.end_date)) bad('Choose valid start and end dates.');
  if (b.end_date < b.start_date) bad('The end date must be on or after the start date.');
  if (headline.length < 3 || headline.length > 90) bad('Ad headline must be between 3 and 90 characters.');
  if (description.length < 10 || description.length > 300) bad('Ad description must be between 10 and 300 characters.');
  const cta = String(b.cta || 'Learn more').trim().slice(0, 30) || 'Learn more';
  const destination = String(b.destination_url || '').trim();
  if (!validUrl(destination)) bad('Enter a valid destination URL starting with http:// or https://.');
  const creativeUrl = String(b.creative_url || '').trim();
  if (creativeUrl && !validUrl(creativeUrl) && !creativeUrl.startsWith('/')) bad('Creative URL must be a full URL or start with /.');
  const creativeType = ['image', 'video', 'text'].includes(b.creative_type) ? b.creative_type : 'image';
  const category = String(b.category || 'General').trim().slice(0, 40) || 'General';

  const platforms = [...new Set((Array.isArray(b.target_platforms) ? b.target_platforms : []).filter((p) => PLATFORMS.includes(p)))];
  if (!platforms.length) bad('Choose at least one advertising platform.');
  if (pricing === 'fixed' && !platforms.some((p) => SOCIAL.includes(p))) bad('Creator deals need at least one social platform.');
  const countries = [...new Set((Array.isArray(b.target_countries) ? b.target_countries : []).map((c) => String(c).toUpperCase().trim()).filter(Boolean))];
  if (!countries.length) bad('Choose at least one target country.');
  const interests = [...new Set((Array.isArray(b.target_interests) ? b.target_interests : []).map((s) => String(s).trim()).filter(Boolean))].slice(0, 12);
  const languages = [...new Set((Array.isArray(b.target_languages) ? b.target_languages : []).map((s) => String(s).trim()).filter(Boolean))];
  if (!languages.length) languages.push('English');
  let ageMin = Math.round(Number(b.target_age_min ?? 18));
  let ageMax = Math.round(Number(b.target_age_max ?? 65));
  if (!Number.isFinite(ageMin) || !Number.isFinite(ageMax)) bad('Enter a valid age range.');
  ageMin = Math.max(18, Math.min(65, ageMin));
  ageMax = Math.max(18, Math.min(65, ageMax));
  if (ageMin > ageMax) bad('Minimum age cannot be higher than maximum age.');

  return {
    name, objective: b.objective, pricing_model: pricing, bid: round2(bid) || bid, budget_total: budgetTotal, budget_daily: budgetDaily,
    start_date: b.start_date, end_date: b.end_date, headline, description, cta, destination_url: destination,
    creative_url: creativeUrl || null, creative_type: creativeType, category,
    target_countries: JSON.stringify(countries), target_age_min: ageMin, target_age_max: ageMax,
    target_interests: JSON.stringify(interests), target_languages: JSON.stringify(languages),
    target_platforms: JSON.stringify(platforms), creator_slots: creatorSlots,
  };
}

// ---------- Overview ----------
router.get('/overview', asyncRoute(async (req, res) => {
  const campaigns = campaignRows(req.user.id);
  const impressions = campaigns.reduce((a, c) => a + c.impressions, 0);
  const clicks = campaigns.reduce((a, c) => a + c.clicks, 0);
  const conversions = campaigns.reduce((a, c) => a + c.conversions, 0);
  const installs = campaigns.reduce((a, c) => a + c.installs, 0);
  const views = campaigns.reduce((a, c) => a + c.views, 0);
  const totalSpend = round2(campaigns.reduce((a, c) => a + c.spend, 0));
  const totalBudget = round2(campaigns.reduce((a, c) => a + (['cancelled', 'rejected'].includes(c.status) ? 0 : c.budget_total), 0));
  const activeCampaigns = campaigns.filter((c) => c.status === 'active').length;
  const series = advertiserSeries(req.user.id, 14);
  const sum = (arr) => arr.reduce((a, s) => ({ spend: a.spend + s.spend, impressions: a.impressions + s.impressions, clicks: a.clicks + s.clicks, conversions: a.conversions + s.conversions }), { spend: 0, impressions: 0, clicks: 0, conversions: 0 });
  const last7 = sum(series.slice(7));
  const prev7 = sum(series.slice(0, 7));
  const spendByModel = all(`
    SELECT c.pricing_model AS name, ROUND(SUM(c.spend),2) AS value FROM campaigns c
    WHERE c.advertiser_id = ? AND c.spend > 0 GROUP BY c.pricing_model ORDER BY value DESC
  `, req.user.id);
  const invoices = all(`
    SELECT i.*, c.name AS campaign_name FROM invoices i LEFT JOIN campaigns c ON c.id = i.campaign_id
    WHERE i.advertiser_id = ? ORDER BY i.issued_at DESC, i.id DESC LIMIT 4
  `, req.user.id);
  const deals = get(`
    SELECT COALESCE(SUM(CASE WHEN s.status = 'applied' THEN 1 ELSE 0 END),0) AS applications,
      COALESCE(SUM(CASE WHEN s.status = 'submitted' THEN 1 ELSE 0 END),0) AS content_reviews
    FROM sponsorships s JOIN campaigns c ON c.id = s.campaign_id WHERE c.advertiser_id = ?
  `, req.user.id);

  res.json({
    profile: req.user.profile,
    kpis: {
      totalSpend, totalBudget, remaining: round2(Math.max(0, totalBudget - totalSpend - campaigns.filter((c) => ['cancelled', 'rejected'].includes(c.status)).reduce((a, c) => a + c.spend, 0))),
      activeCampaigns, totalCampaigns: campaigns.length, impressions, clicks, conversions, installs, views,
      ctr: impressions ? round2((clicks / impressions) * 100) : 0,
      cpc: clicks ? round2(totalSpend / clicks) : 0,
    },
    deltas: { spend: pctChange(last7.spend, prev7.spend), impressions: pctChange(last7.impressions, prev7.impressions), clicks: pctChange(last7.clicks, prev7.clicks), conversions: pctChange(last7.conversions, prev7.conversions) },
    series, spendByModel, invoices, campaigns, deals,
  });
}));

// ---------- Campaigns ----------
router.get('/campaigns', asyncRoute(async (req, res) => {
  const campaigns = campaignRows(req.user.id);
  res.json({ campaigns });
}));

router.get('/campaigns/:id', asyncRoute(async (req, res) => {
  const campaign = campaignRows(req.user.id, req.params.id)[0];
  if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });
  const series = [];
  for (let i = 29; i >= 0; i--) series.push({ date: dateStr(-i), impressions: 0, clicks: 0, views: 0, conversions: 0, spend: 0 });
  const byDate = Object.fromEntries(series.map((s) => [s.date, s]));
  for (const row of all('SELECT * FROM daily_stats WHERE campaign_id = ? AND date >= ?', campaign.id, dateStr(-29))) {
    const s = byDate[row.date];
    if (s) { s.impressions = row.impressions; s.clicks = row.clicks; s.views = row.views; s.conversions = row.conversions; s.spend = row.spend; }
  }
  res.json({ campaign, series });
}));

router.post('/campaigns', asyncRoute(async (req, res) => {
  const draft = !!req.body?.save_as_draft;
  const data = validateCampaign(req.body);
  const settings = getSettings();
  const now = nowISO();
  const autoActive = !draft && !settings.require_campaign_review;
  const status = draft ? 'draft' : autoActive ? 'active' : 'pending_review';
  const id = tx(() => {
    const result = run(`
      INSERT INTO campaigns (advertiser_id, name, objective, status, pricing_model, bid, budget_total, budget_daily, spend,
        start_date, end_date, headline, description, cta, destination_url, creative_url, creative_type, category,
        target_countries, target_age_min, target_age_max, target_interests, target_languages, target_platforms,
        creator_slots, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,0,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `, req.user.id, data.name, data.objective, status, data.pricing_model, data.bid, data.budget_total, data.budget_daily,
      data.start_date, data.end_date, data.headline, data.description, data.cta, data.destination_url, data.creative_url,
      data.creative_type, data.category, data.target_countries, data.target_age_min, data.target_age_max,
      data.target_interests, data.target_languages, data.target_platforms, data.creator_slots, now, now);
    const cid = Number(result.lastInsertRowid);
    if (!draft) createInvoice(req.user.id, cid, `${data.name} — ${data.pricing_model.toUpperCase()} campaign budget`, data.budget_total, autoActive);
    return cid;
  });
  res.status(201).json({ campaign: campaignRows(req.user.id, id)[0] });
}));

router.put('/campaigns/:id', asyncRoute(async (req, res) => {
  const existing = get('SELECT * FROM campaigns WHERE id = ? AND advertiser_id = ?', req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Campaign not found.' });
  if (['completed', 'cancelled'].includes(existing.status)) return res.status(400).json({ error: 'Completed or cancelled campaigns cannot be edited.' });
  const saveDraft = !!req.body?.save_as_draft;
  const data = validateCampaign(req.body, existing.spend);
  const settings = getSettings();
  const now = nowISO();
  let newStatus = existing.status;
  let autoActive = false;
  let resubmitting = false;

  if (saveDraft) {
    if (!['draft', 'pending_review', 'rejected'].includes(existing.status)) newStatus = existing.status;
    else newStatus = 'draft';
  } else if (existing.status === 'draft') {
    newStatus = settings.require_campaign_review ? 'pending_review' : 'active';
    autoActive = !settings.require_campaign_review;
  } else if (existing.status === 'rejected') {
    newStatus = settings.require_campaign_review ? 'pending_review' : 'active';
    autoActive = !settings.require_campaign_review;
    resubmitting = true;
  } else if (existing.status === 'pending_review') {
    newStatus = 'pending_review';
  }

  tx(() => {
    run(`
      UPDATE campaigns SET name=?, objective=?, status=?, pricing_model=?, bid=?, budget_total=?, budget_daily=?,
        start_date=?, end_date=?, headline=?, description=?, cta=?, destination_url=?, creative_url=?, creative_type=?,
        category=?, target_countries=?, target_age_min=?, target_age_max=?, target_interests=?, target_languages=?,
        target_platforms=?, creator_slots=?, rejection_reason=?, updated_at=? WHERE id=?
    `, data.name, data.objective, newStatus, data.pricing_model, data.bid, data.budget_total, data.budget_daily,
      data.start_date, data.end_date, data.headline, data.description, data.cta, data.destination_url, data.creative_url,
      data.creative_type, data.category, data.target_countries, data.target_age_min, data.target_age_max,
      data.target_interests, data.target_languages, data.target_platforms, data.creator_slots,
      resubmitting ? null : existing.rejection_reason, now, existing.id);

    const latest = get('SELECT * FROM invoices WHERE campaign_id = ? ORDER BY id DESC LIMIT 1', existing.id);
    const desc = `${data.name} — ${data.pricing_model.toUpperCase()} campaign budget`;
    if (newStatus === 'draft') {
      // No invoice for a draft. If it was pending with a due invoice, void it until submitted.
      if (latest && latest.status === 'due') run("UPDATE invoices SET status = 'void' WHERE id = ?", latest.id);
      return;
    }
    if (!latest || latest.status === 'void') {
      if (resubmitting && latest) run("UPDATE invoices SET status = 'void' WHERE id = ?", latest.id);
      createInvoice(req.user.id, existing.id, desc, data.budget_total, autoActive || newStatus === 'active' || newStatus === 'paused');
      return;
    }
    if (latest.status === 'due') {
      run('UPDATE invoices SET description = ?, amount = ?, total = ? WHERE id = ?', desc, data.budget_total, data.budget_total, latest.id);
    } else if (latest.status === 'paid' && data.budget_total > latest.total + 0.01) {
      const diff = round2(data.budget_total - latest.total);
      createInvoice(req.user.id, existing.id, `${data.name} — budget increase`, diff, true);
    }
  });
  res.json({ campaign: campaignRows(req.user.id, existing.id)[0] });
}));

router.post('/campaigns/:id/status', asyncRoute(async (req, res) => {
  const { status } = req.body || {};
  const campaign = get('SELECT * FROM campaigns WHERE id = ? AND advertiser_id = ?', req.params.id, req.user.id);
  if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });
  const settings = getSettings();
  const now = nowISO();
  if (status === 'paused') {
    if (campaign.status !== 'active') return res.status(400).json({ error: 'Only active campaigns can be paused.' });
    run("UPDATE campaigns SET status = 'paused', updated_at = ? WHERE id = ?", now, campaign.id);
  } else if (status === 'active') {
    if (campaign.status !== 'paused') return res.status(400).json({ error: 'Only paused campaigns can be resumed.' });
    if (dateStr(0) > campaign.end_date) return res.status(400).json({ error: 'This campaign has passed its end date. Edit the schedule before resuming.' });
    if (campaign.spend >= campaign.budget_total - 0.01) return res.status(400).json({ error: 'This campaign has used its full budget. Increase the budget before resuming.' });
    run("UPDATE campaigns SET status = 'active', updated_at = ? WHERE id = ?", now, campaign.id);
  } else if (status === 'cancelled') {
    if (['completed', 'cancelled', 'rejected'].includes(campaign.status)) return res.status(400).json({ error: 'This campaign cannot be cancelled.' });
    run("UPDATE campaigns SET status = 'cancelled', updated_at = ? WHERE id = ?", now, campaign.id);
    run("UPDATE invoices SET status = 'void' WHERE campaign_id = ? AND status = 'due'", campaign.id);
  } else if (status === 'submit') {
    if (!['draft', 'rejected'].includes(campaign.status)) return res.status(400).json({ error: 'Only drafts or rejected campaigns can be submitted for review.' });
    const auto = !settings.require_campaign_review;
    tx(() => {
      run('UPDATE campaigns SET status = ?, rejection_reason = NULL, updated_at = ? WHERE id = ?', auto ? 'active' : 'pending_review', now, campaign.id);
      const latest = get('SELECT * FROM invoices WHERE campaign_id = ? ORDER BY id DESC LIMIT 1', campaign.id);
      if (latest && latest.status === 'due') {
        run('UPDATE invoices SET status = ?, paid_at = ? WHERE id = ?', auto ? 'paid' : 'due', auto ? now : null, latest.id);
      } else {
        createInvoice(req.user.id, campaign.id, `${campaign.name} — ${String(campaign.pricing_model).toUpperCase()} campaign budget`, campaign.budget_total, auto);
      }
    });
  } else {
    return res.status(400).json({ error: 'Invalid campaign action.' });
  }
  res.json({ campaign: campaignRows(req.user.id, campaign.id)[0] });
}));

// ---------- Sponsorships / creator deals ----------
function advertiserDeals(advertiserId) {
  return all(`
    SELECT s.*, c.name AS campaign_name, c.headline AS campaign_headline, c.creative_url AS campaign_creative,
      c.bid AS campaign_bid, c.creator_slots, c.status AS campaign_status, c.end_date AS campaign_end_date,
      u.name AS creator_name, u.email AS creator_email, u.avatar_color AS creator_color, cp.niche AS creator_niche,
      sa.platform AS social_platform, sa.handle AS social_handle, sa.followers AS social_followers, sa.status AS social_status
    FROM sponsorships s JOIN campaigns c ON c.id = s.campaign_id
    JOIN users u ON u.id = s.creator_id LEFT JOIN creator_profiles cp ON cp.user_id = u.id
    LEFT JOIN social_accounts sa ON sa.id = s.social_account_id
    WHERE c.advertiser_id = ? AND c.pricing_model = 'fixed'
    ORDER BY CASE s.status WHEN 'submitted' THEN 0 WHEN 'applied' THEN 1 WHEN 'accepted' THEN 2 ELSE 3 END, s.updated_at DESC
  `, advertiserId);
}

router.get('/sponsorships', asyncRoute(async (req, res) => {
  const settings = getSettings();
  const campaigns = campaignRows(req.user.id).filter((c) => c.pricing_model === 'fixed');
  const deals = advertiserDeals(req.user.id);
  res.json({
    campaigns,
    deals,
    creator_share: settings.creator_share,
    summary: {
      applications: deals.filter((d) => d.status === 'applied').length,
      contentReviews: deals.filter((d) => d.status === 'submitted').length,
      active: deals.filter((d) => ['accepted', 'submitted'].includes(d.status)).length,
      approved: deals.filter((d) => d.status === 'approved').length,
    },
  });
}));

router.post('/sponsorships/:id', asyncRoute(async (req, res) => {
  const { action, note } = req.body || {};
  const deal = get(`
    SELECT s.*, c.advertiser_id, c.name AS campaign_name, c.creator_slots, c.budget_total, c.spend AS campaign_spend, c.status AS campaign_status
    FROM sponsorships s JOIN campaigns c ON c.id = s.campaign_id WHERE s.id = ?
  `, req.params.id);
  if (!deal || deal.advertiser_id !== req.user.id) return res.status(404).json({ error: 'Creator deal not found.' });
  const now = nowISO();
  const settings = getSettings();
  const cleanNote = note ? String(note).trim().slice(0, 500) : null;

  if (action === 'accept') {
    if (deal.status !== 'applied') return res.status(400).json({ error: 'Only new applications can be accepted.' });
    const taken = get("SELECT COUNT(*) AS c FROM sponsorships WHERE campaign_id = ? AND status NOT IN ('rejected') AND id != ?", deal.campaign_id, deal.id).c;
    if (taken >= deal.creator_slots) return res.status(400).json({ error: 'All creator slots for this campaign are filled.' });
    if (['completed', 'cancelled', 'rejected'].includes(deal.campaign_status)) return res.status(400).json({ error: 'This campaign is no longer accepting creators.' });
    run("UPDATE sponsorships SET status = 'accepted', review_note = ?, updated_at = ? WHERE id = ?", cleanNote, now, deal.id);
  } else if (action === 'reject') {
    if (!['applied', 'submitted', 'accepted'].includes(deal.status)) return res.status(400).json({ error: 'This deal cannot be rejected now.' });
    run("UPDATE sponsorships SET status = 'rejected', review_note = ?, reviewed_at = ?, updated_at = ? WHERE id = ?", cleanNote || 'Not selected for this campaign.', now, now, deal.id);
  } else if (action === 'request_changes') {
    if (deal.status !== 'submitted') return res.status(400).json({ error: 'Only submitted content can be sent back for changes.' });
    run("UPDATE sponsorships SET status = 'accepted', review_note = ?, submitted_at = NULL, updated_at = ? WHERE id = ?", cleanNote || 'Please refine the content and submit again.', now, deal.id);
  } else if (action === 'approve_content') {
    if (deal.status !== 'submitted') return res.status(400).json({ error: 'Only submitted content can be approved.' });
    if (deal.campaign_spend + deal.compensation > deal.budget_total + 0.01) return res.status(400).json({ error: 'The campaign budget cannot cover this creator payment. Increase the campaign budget first.' });
    const creatorNet = round2(deal.compensation * (settings.creator_share / 100));
    tx(() => {
      run("UPDATE sponsorships SET status = 'approved', review_note = ?, reviewed_at = ?, updated_at = ? WHERE id = ?", cleanNote, now, now, deal.id);
      run('UPDATE campaigns SET spend = spend + ?, updated_at = ? WHERE id = ?', deal.compensation, now, deal.campaign_id);
      creditEarning({
        userId: deal.creator_id, amount: creatorNet, campaignId: deal.campaign_id,
        description: `Sponsored content · ${deal.campaign_name}`, reference: `SPON-${deal.id}`, createdAt: now,
      });
      const approved = get("SELECT COUNT(*) AS c FROM sponsorships WHERE campaign_id = ? AND status = 'approved'", deal.campaign_id).c;
      if (approved >= deal.creator_slots) run("UPDATE campaigns SET status = 'completed', updated_at = ? WHERE id = ?", now, deal.campaign_id);
    });
  } else {
    return res.status(400).json({ error: 'Invalid deal action.' });
  }
  res.json({ deal: advertiserDeals(req.user.id).find((d) => d.id === deal.id) });
}));

// ---------- Analytics ----------
router.get('/analytics', asyncRoute(async (req, res) => {
  const campaigns = campaignRows(req.user.id);
  const series = advertiserSeries(req.user.id, 30);
  const spendByModel = all("SELECT pricing_model AS name, ROUND(SUM(spend),2) AS value FROM campaigns WHERE advertiser_id = ? AND spend > 0 GROUP BY pricing_model ORDER BY value DESC", req.user.id);
  const channelMap = {};
  const countryMap = {};
  for (const c of campaigns) {
    if (c.spend <= 0) continue;
    const plats = c.target_platforms.length ? c.target_platforms : ['website'];
    for (const p of plats) {
      const key = p === 'website' ? 'Websites' : p === 'mobile_app' ? 'Mobile apps' : p.charAt(0).toUpperCase() + p.slice(1);
      channelMap[key] = (channelMap[key] || 0) + c.spend / plats.length;
    }
    const countries = c.target_countries.length ? c.target_countries : ['Worldwide'];
    for (const co of countries) countryMap[co] = (countryMap[co] || 0) + c.spend / countries.length;
  }
  const spendByChannel = Object.entries(channelMap).map(([name, value]) => ({ name, value: round2(value) })).sort((a, b) => b.value - a.value);
  const spendByCountry = Object.entries(countryMap).map(([name, value]) => ({ name, value: round2(value) })).sort((a, b) => b.value - a.value).slice(0, 8);
  const objectiveMap = {};
  for (const c of campaigns) {
    if (!objectiveMap[c.objective]) objectiveMap[c.objective] = { objective: c.objective, campaigns: 0, spend: 0 };
    objectiveMap[c.objective].campaigns++;
    objectiveMap[c.objective].spend = round2(objectiveMap[c.objective].spend + c.spend);
  }
  const totals = {
    impressions: campaigns.reduce((a, c) => a + c.impressions, 0),
    clicks: campaigns.reduce((a, c) => a + c.clicks, 0),
    views: campaigns.reduce((a, c) => a + c.views, 0),
    conversions: campaigns.reduce((a, c) => a + c.conversions, 0),
    installs: campaigns.reduce((a, c) => a + c.installs, 0),
    spend: round2(campaigns.reduce((a, c) => a + c.spend, 0)),
  };
  totals.ctr = totals.impressions ? round2((totals.clicks / totals.impressions) * 100) : 0;
  totals.cvr = totals.clicks ? round2((totals.conversions / totals.clicks) * 100) : 0;
  res.json({ series, campaigns, spendByModel, spendByChannel, spendByCountry, objectives: Object.values(objectiveMap), totals });
}));

// ---------- Billing ----------
router.get('/billing', asyncRoute(async (req, res) => {
  const invoices = all(`
    SELECT i.*, c.name AS campaign_name FROM invoices i LEFT JOIN campaigns c ON c.id = i.campaign_id
    WHERE i.advertiser_id = ? ORDER BY i.issued_at DESC, i.id DESC
  `, req.user.id);
  const paid = round2(invoices.filter((i) => i.status === 'paid').reduce((a, i) => a + i.total, 0));
  const due = round2(invoices.filter((i) => i.status === 'due').reduce((a, i) => a + i.total, 0));
  const voided = round2(invoices.filter((i) => i.status === 'void').reduce((a, i) => a + i.total, 0));
  res.json({
    invoices,
    summary: { paid, due, voided, total: round2(paid + due) },
    profile: req.user.profile,
    payment_method: { brand: 'Visa', last4: '4242', expiry: '08/29', holder: req.user.profile?.company_name || req.user.name },
  });
}));

export default router;
