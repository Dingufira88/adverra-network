import jwt from 'jsonwebtoken';
import { get, all, run } from './db.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'adverra-local-demo-secret-change-in-production';
export const PORT = Number(process.env.PORT || process.env.ADVERRA_PORT || 4000);

// Origin of the API (embed snippets, click tracking, ad assets).
export function apiOrigin(req) {
  const configured = String(process.env.API_URL || '').replace(/\/+$/, '');
  return configured || `${req.protocol}://${req.get('host')}`;
}

// Origin of the web app (public site links and redirects).
export function appOrigin(req) {
  const configured = String(process.env.PUBLIC_URL || process.env.APP_URL || '').replace(/\/+$/, '');
  return configured || apiOrigin(req);
}

export function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}
export function round4(n) {
  return Math.round((Number(n) + Number.EPSILON) * 10000) / 10000;
}
export function round6(n) {
  return Math.round((Number(n) + Number.EPSILON) * 1000000) / 1000000;
}

export function dateStr(offsetDays = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}
export function nowISO() {
  return new Date().toISOString();
}
export function addDays(date, days) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function safeJson(value, fallback = []) {
  if (value == null) return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function getSettings() {
  const rows = all('SELECT key, value FROM settings');
  const raw = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    platform_name: raw.platform_name || 'Adverra',
    publisher_share: Number(raw.publisher_share ?? 70),
    creator_share: Number(raw.creator_share ?? 80),
    min_withdrawal: Number(raw.min_withdrawal ?? 50),
    payout_methods: safeJson(raw.payout_methods, ['bank_transfer', 'paypal', 'wise']),
    fraud_click_threshold: Number(raw.fraud_click_threshold ?? 5),
    fraud_ctr_threshold: Number(raw.fraud_ctr_threshold ?? 25),
    require_campaign_review: raw.require_campaign_review !== 'false',
    support_email: raw.support_email || 'support@adverra.io',
    payout_schedule: raw.payout_schedule || 'Net-15',
    raw,
  };
}

export function loadUser(id) {
  const user = get('SELECT id, name, email, role, status, avatar_color, created_at FROM users WHERE id = ?', id);
  if (!user) return null;
  let profile = null;
  if (user.role === 'advertiser') profile = get('SELECT * FROM advertiser_profiles WHERE user_id = ?', id);
  if (user.role === 'creator') profile = get('SELECT * FROM creator_profiles WHERE user_id = ?', id);
  if (user.role === 'publisher') profile = get('SELECT * FROM publisher_profiles WHERE user_id = ?', id);
  return { ...user, profile: profile || null };
}

export function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please sign in to continue.' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = loadUser(payload.id);
    if (!user) return res.status(401).json({ error: 'Your session is no longer valid.' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have access to this area.' });
    }
    next();
  };
}

export function requireActive(req, res, next) {
  if (req.user?.status !== 'active') {
    return res.status(403).json({
      error: 'Your account is still under review or is not active.',
      code: 'ACCOUNT_NOT_ACTIVE',
    });
  }
  next();
}

export function wallet(userId) {
  const earnedRow = get("SELECT COALESCE(SUM(amount), 0) AS v FROM transactions WHERE user_id = ? AND type IN ('earning','bonus','adjustment')", userId);
  const pendingRow = get("SELECT COALESCE(SUM(amount), 0) AS v FROM payouts WHERE user_id = ? AND status = 'pending'", userId);
  const paidRow = get("SELECT COALESCE(SUM(amount), 0) AS v FROM payouts WHERE user_id = ? AND status = 'paid'", userId);
  const totalEarned = round2(earnedRow.v);
  const pendingPayout = round2(pendingRow.v);
  const paidOut = round2(paidRow.v);
  return {
    totalEarned,
    pendingPayout,
    paidOut,
    available: round2(Math.max(0, totalEarned - pendingPayout - paidOut)),
  };
}

export function generateCode(prefix = 'ADR') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${out}`;
}

export function nextInvoiceNumber() {
  const year = new Date().getUTCFullYear();
  const row = get("SELECT COUNT(*) AS c FROM invoices WHERE invoice_no LIKE ?", `INV-${year}-%`);
  return `INV-${year}-${String((row?.c || 0) + 1).padStart(4, '0')}`;
}

export function addDailyStat(campaignId, date, fields = {}) {
  run(
    `INSERT INTO daily_stats (campaign_id, date, impressions, clicks, views, conversions, installs, spend, publisher_payout, platform_fee)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(campaign_id, date) DO UPDATE SET
       impressions = impressions + excluded.impressions,
       clicks = clicks + excluded.clicks,
       views = views + excluded.views,
       conversions = conversions + excluded.conversions,
       installs = installs + excluded.installs,
       spend = spend + excluded.spend,
       publisher_payout = publisher_payout + excluded.publisher_payout,
       platform_fee = platform_fee + excluded.platform_fee`,
    campaignId,
    date,
    fields.impressions || 0,
    fields.clicks || 0,
    fields.views || 0,
    fields.conversions || 0,
    fields.installs || 0,
    fields.spend || 0,
    fields.publisher_payout || 0,
    fields.platform_fee || 0
  );
}

export function addPropertyDailyStat(propertyId, date, fields = {}) {
  run(
    `INSERT INTO property_daily_stats (property_id, date, impressions, clicks, revenue)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(property_id, date) DO UPDATE SET
       impressions = impressions + excluded.impressions,
       clicks = clicks + excluded.clicks,
       revenue = revenue + excluded.revenue`,
    propertyId,
    date,
    fields.impressions || 0,
    fields.clicks || 0,
    fields.revenue || 0
  );
}

export function creditEarning({ userId, amount, campaignId = null, description, reference = null, createdAt = null, status = 'cleared' }) {
  const when = createdAt || nowISO();
  run(
    `INSERT INTO transactions (user_id, type, amount, status, campaign_id, description, reference, created_at)
     VALUES (?, 'earning', ?, ?, ?, ?, ?, ?)`,
    userId,
    round4(amount),
    status,
    campaignId,
    description,
    reference,
    when
  );
}

export function campaignWithStats(campaign) {
  if (!campaign) return null;
  return {
    ...campaign,
    target_countries: safeJson(campaign.target_countries, []),
    target_interests: safeJson(campaign.target_interests, []),
    target_languages: safeJson(campaign.target_languages, []),
    target_platforms: safeJson(campaign.target_platforms, []),
  };
}

export function asyncRoute(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
