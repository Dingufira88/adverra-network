import { Router } from 'express';
import { all, get, run } from '../db.js';
import {
  authMiddleware, requireRole, requireActive, getSettings, nowISO, dateStr, round2, wallet, generateCode, asyncRoute,
} from '../helpers.js';

const router = Router();
router.use(authMiddleware, requireRole('publisher'), requireActive);

const PLACEMENTS = ['header', 'sidebar', 'in-feed', 'article', 'home', 'rewarded', 'other'];
const FORMATS = ['display', 'native', 'video', 'interstitial'];
const SIZES = ['728x90', '300x250', '320x100', '640x360', 'responsive'];

function pctChange(curr, prev) {
  const c = Number(curr) || 0, p = Number(prev) || 0;
  if (p === 0) return c === 0 ? 0 : 100;
  return Math.round(((c - p) / p) * 1000) / 10;
}

function originFor(req) {
  const configured = process.env.PUBLIC_URL || process.env.APP_URL;
  if (configured) return configured.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

function slotsFor(propertyId) {
  return all(`
    SELECT s.*,
      (SELECT COUNT(*) FROM ad_events e WHERE e.slot_id = s.id AND e.type = 'impression' AND e.is_fraud = 0) AS live_impressions,
      (SELECT COUNT(*) FROM ad_events e WHERE e.slot_id = s.id AND e.type = 'click' AND e.is_fraud = 0) AS live_clicks
    FROM ad_slots s WHERE s.property_id = ? AND s.active = 1 ORDER BY s.id ASC
  `, propertyId);
}

function propertiesWithStats(userId) {
  return all('SELECT * FROM properties WHERE user_id = ? ORDER BY created_at DESC', userId).map((p) => {
    const stats = get('SELECT COALESCE(SUM(impressions),0) AS impressions, COALESCE(SUM(clicks),0) AS clicks, COALESCE(SUM(revenue),0) AS revenue FROM property_daily_stats WHERE property_id = ?', p.id);
    const slots = slotsFor(p.id);
    return {
      ...p, slots, slot_count: slots.length, impressions: stats.impressions, clicks: stats.clicks, revenue: round2(stats.revenue),
      ctr: stats.impressions ? round2((stats.clicks / stats.impressions) * 100) : 0,
      ecpm: stats.impressions ? round2((stats.revenue / stats.impressions) * 1000) : 0,
    };
  });
}

function publisherSeries(userId, days = 30) {
  const series = [];
  for (let i = days - 1; i >= 0; i--) series.push({ date: dateStr(-i), impressions: 0, clicks: 0, revenue: 0 });
  const byDate = Object.fromEntries(series.map((s) => [s.date, s]));
  for (const row of all(`
    SELECT d.date, SUM(d.impressions) AS impressions, SUM(d.clicks) AS clicks, SUM(d.revenue) AS revenue
    FROM property_daily_stats d JOIN properties p ON p.id = d.property_id
    WHERE p.user_id = ? AND d.date >= ? GROUP BY d.date
  `, userId, dateStr(-(days - 1)))) {
    const s = byDate[row.date];
    if (s) { s.impressions += row.impressions; s.clicks += row.clicks; s.revenue += row.revenue; }
  }
  for (const s of series) s.revenue = round2(s.revenue);
  return series;
}

// ---------- Overview ----------
router.get('/overview', asyncRoute(async (req, res) => {
  const properties = propertiesWithStats(req.user.id);
  const w = wallet(req.user.id);
  const series = publisherSeries(req.user.id, 30);
  const sum = (arr) => arr.reduce((a, s) => ({ impressions: a.impressions + s.impressions, clicks: a.clicks + s.clicks, revenue: a.revenue + s.revenue }), { impressions: 0, clicks: 0, revenue: 0 });
  const last7 = sum(series.slice(23));
  const prev7 = sum(series.slice(16, 23));
  const totals = sum(series);
  const transactions = all('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 6', req.user.id);
  const verified = properties.filter((p) => p.status === 'verified');
  res.json({
    profile: req.user.profile,
    wallet: w,
    kpis: {
      totalEarnings: w.totalEarned, available: w.available, pendingPayout: w.pendingPayout, paidOut: w.paidOut,
      impressions: totals.impressions, clicks: totals.clicks,
      ctr: totals.impressions ? round2((totals.clicks / totals.impressions) * 100) : 0,
      avgEcpm: totals.impressions ? round2((totals.revenue / totals.impressions) * 1000) : 0,
      verifiedProperties: verified.length, totalProperties: properties.length, activeSlots: properties.reduce((a, p) => a + (p.status === 'verified' ? p.slot_count : 0), 0),
    },
    deltas: { revenue: pctChange(last7.revenue, prev7.revenue), impressions: pctChange(last7.impressions, prev7.impressions), clicks: pctChange(last7.clicks, prev7.clicks) },
    series, properties, transactions,
  });
}));

// ---------- Properties ----------
router.get('/properties', asyncRoute(async (req, res) => {
  res.json({ properties: propertiesWithStats(req.user.id), embedBase: originFor(req) });
}));

router.post('/properties', asyncRoute(async (req, res) => {
  const { name, type, url, category, monthly_audience } = req.body || {};
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2 || cleanName.length > 80) return res.status(400).json({ error: 'Property name must be between 2 and 80 characters.' });
  if (!['website', 'mobile_app'].includes(type)) return res.status(400).json({ error: 'Choose website or mobile app.' });
  const cleanUrl = String(url || '').trim();
  try {
    const u = new URL(cleanUrl);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
  } catch { return res.status(400).json({ error: 'Enter a valid URL starting with https://.' }); }
  const audience = Math.max(0, Math.round(Number(monthly_audience) || 0));
  const existing = get('SELECT id FROM properties WHERE user_id = ? AND lower(url) = lower(?)', req.user.id, cleanUrl);
  if (existing) return res.status(409).json({ error: 'You already registered this property.' });
  const count = get('SELECT COUNT(*) AS c FROM properties WHERE user_id = ?', req.user.id).c;
  if (count >= 20) return res.status(400).json({ error: 'You have reached the limit of 20 properties.' });
  const created = run(
    "INSERT INTO properties (user_id, name, type, url, category, monthly_audience, status, verification_code, created_at) VALUES (?,?,?,?,?,?,'pending',?,?)",
    req.user.id, cleanName, type, cleanUrl, String(category || 'General').trim().slice(0, 40), audience, generateCode('ADR'), nowISO()
  );
  res.status(201).json({ property: get('SELECT * FROM properties WHERE id = ?', created.lastInsertRowid) });
}));

router.get('/properties/:id', asyncRoute(async (req, res) => {
  const property = get('SELECT * FROM properties WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!property) return res.status(404).json({ error: 'Property not found.' });
  const stats = get('SELECT COALESCE(SUM(impressions),0) AS impressions, COALESCE(SUM(clicks),0) AS clicks, COALESCE(SUM(revenue),0) AS revenue FROM property_daily_stats WHERE property_id = ?', property.id);
  const slots = slotsFor(property.id);
  res.json({
    property: {
      ...property, ...stats, revenue: round2(stats.revenue),
      ctr: stats.impressions ? round2((stats.clicks / stats.impressions) * 100) : 0,
      ecpm: stats.impressions ? round2((stats.revenue / stats.impressions) * 1000) : 0,
    },
    slots, embedBase: originFor(req),
  });
}));

router.post('/properties/:id/verify', asyncRoute(async (req, res) => {
  const property = get('SELECT * FROM properties WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!property) return res.status(404).json({ error: 'Property not found.' });
  if (property.status === 'verified') return res.json({ property, message: 'This property is already verified.' });
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!code || code !== String(property.verification_code).toUpperCase()) {
    return res.status(400).json({ error: 'The verification code does not match. Check the code and try again.' });
  }
  run("UPDATE properties SET status = 'verified', verified_at = ?, rejection_reason = NULL WHERE id = ?", nowISO(), property.id);
  res.json({ property: get('SELECT * FROM properties WHERE id = ?', property.id), message: 'Ownership verified. You can now create ad placements.' });
}));

router.post('/properties/:id/slots', asyncRoute(async (req, res) => {
  const property = get('SELECT * FROM properties WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!property) return res.status(404).json({ error: 'Property not found.' });
  if (property.status !== 'verified') return res.status(400).json({ error: 'Verify ownership before creating ad placements.' });
  const { name, placement, format = 'display', size = 'responsive' } = req.body || {};
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2 || cleanName.length > 60) return res.status(400).json({ error: 'Placement name must be between 2 and 60 characters.' });
  if (!PLACEMENTS.includes(placement)) return res.status(400).json({ error: 'Choose a valid placement.' });
  if (!FORMATS.includes(format)) return res.status(400).json({ error: 'Choose a valid ad format.' });
  if (!SIZES.includes(size)) return res.status(400).json({ error: 'Choose a valid ad size.' });
  const count = get('SELECT COUNT(*) AS c FROM ad_slots WHERE property_id = ? AND active = 1', property.id).c;
  if (count >= 8) return res.status(400).json({ error: 'A property can have up to 8 active placements.' });
  const duplicate = get('SELECT id FROM ad_slots WHERE property_id = ? AND lower(name) = lower(?) AND active = 1', property.id, cleanName);
  if (duplicate) return res.status(409).json({ error: 'A placement with this name already exists on this property.' });
  const created = run(
    'INSERT INTO ad_slots (property_id, name, placement, format, size, active, created_at) VALUES (?,?,?,?,?,1,?)',
    property.id, cleanName, placement, format, size, nowISO()
  );
  res.status(201).json({ slot: slotsFor(property.id).find((s) => s.id === Number(created.lastInsertRowid)) });
}));

router.delete('/slots/:id', asyncRoute(async (req, res) => {
  const slot = get('SELECT s.*, p.user_id FROM ad_slots s JOIN properties p ON p.id = s.property_id WHERE s.id = ?', req.params.id);
  if (!slot || slot.user_id !== req.user.id) return res.status(404).json({ error: 'Placement not found.' });
  run('DELETE FROM ad_slots WHERE id = ?', slot.id);
  res.json({ ok: true });
}));

// ---------- Earnings & payouts ----------
function earningsPayload(userId) {
  const settings = getSettings();
  return {
    wallet: wallet(userId),
    transactions: all('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100', userId),
    payouts: all('SELECT * FROM payouts WHERE user_id = ? ORDER BY requested_at DESC, id DESC', userId),
    series: publisherSeries(userId, 30),
    min_withdrawal: settings.min_withdrawal, payout_methods: settings.payout_methods, payout_schedule: settings.payout_schedule,
    publisher_share: settings.publisher_share,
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
