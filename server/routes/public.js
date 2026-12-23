import { Router } from 'express';
import { all, get, run } from '../db.js';
import {
  getSettings, dateStr, nowISO, addDailyStat, addPropertyDailyStat, creditEarning, round2, round4, round6, safeJson, asyncRoute,
} from '../helpers.js';

const router = Router();

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function publicOrigin(req) {
  const configured = process.env.PUBLIC_URL || process.env.APP_URL;
  if (configured) return configured.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}
function absoluteAsset(url, origin) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
}
function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.ip || '127.0.0.1').split(',')[0].trim();
}
function validHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

// ---------- Public network stats ----------
router.get('/public/stats', asyncRoute(async (req, res) => {
  const settings = getSettings();
  const activeCampaigns = get("SELECT COUNT(*) AS c FROM campaigns WHERE status = 'active'").c;
  const verifiedProperties = get("SELECT COUNT(*) AS c FROM properties WHERE status = 'verified'").c;
  const creators = get("SELECT COUNT(*) AS c FROM users WHERE role = 'creator' AND status = 'active'").c;
  const brands = get("SELECT COUNT(*) AS c FROM users WHERE role = 'advertiser' AND status = 'active'").c;
  const publishers = get("SELECT COUNT(*) AS c FROM users WHERE role = 'publisher' AND status = 'active'").c;
  const stats = get('SELECT COALESCE(SUM(impressions),0) AS impressions, COALESCE(SUM(clicks),0) AS clicks, COALESCE(SUM(views),0) AS views FROM daily_stats');
  const liveEvents = get("SELECT COALESCE(SUM(CASE WHEN type='impression' THEN 1 ELSE 0 END),0) AS impressions, COALESCE(SUM(CASE WHEN type='click' THEN 1 ELSE 0 END),0) AS clicks FROM ad_events WHERE is_fraud = 0");
  const partnerEarnings = get("SELECT COALESCE(SUM(t.amount),0) AS v FROM transactions t JOIN users u ON u.id = t.user_id WHERE u.role IN ('creator','publisher')").v;
  const countries = new Set();
  for (const row of all("SELECT target_countries FROM campaigns WHERE status IN ('active','completed')")) {
    for (const c of safeJson(row.target_countries, [])) countries.add(c);
  }
  const impressions = stats.impressions + liveEvents.impressions;
  const clicks = stats.clicks + liveEvents.clicks;
  res.json({
    platform: settings.platform_name,
    stats: {
      activeCampaigns,
      verifiedProperties,
      creators,
      brands,
      publishers,
      impressions,
      clicks,
      views: stats.views,
      countries: countries.size || 1,
      partnerEarnings: round2(partnerEarnings),
      avgCtr: impressions ? round2((clicks / impressions) * 100) : 0,
      publisherShare: settings.publisher_share,
      creatorShare: settings.creator_share,
    },
  });
}));

// ---------- Campaign selection ----------
function eligibleCampaigns(property, country, today) {
  const rows = all(
    `SELECT c.* FROM campaigns c JOIN users u ON u.id = c.advertiser_id
     WHERE c.status = 'active' AND u.status = 'active' AND c.pricing_model != 'fixed'
       AND c.start_date <= ? AND c.end_date >= ?`,
    today, today
  );
  return rows.filter((c) => {
    if (c.spend >= c.budget_total - 0.0001) return false;
    const daily = get('SELECT COALESCE(SUM(spend),0) AS s FROM daily_stats WHERE campaign_id = ? AND date = ?', c.id, today).s;
    if (daily >= c.budget_daily - 0.0001) return false;
    const platforms = safeJson(c.target_platforms, []);
    if (platforms.length && !platforms.includes(property.type)) return false;
    const countries = safeJson(c.target_countries, []);
    if (countries.length && country && !countries.map((x) => x.toUpperCase()).includes(country.toUpperCase())) return false;
    return true;
  });
}

function pickCampaign(property, country, today) {
  const eligible = eligibleCampaigns(property, country, today);
  if (!eligible.length) return null;
  const category = String(property.category || '').toLowerCase();
  const interestMatches = eligible.filter((c) => safeJson(c.target_interests, []).some((i) => String(i).toLowerCase() === category));
  const pool = interestMatches.length ? interestMatches : eligible;
  return pool[Math.floor(Math.random() * pool.length)];
}

// ---------- Event tracking & billing ----------
function createAlertOnce({ campaignId, propertyId, type, severity, title, description, metadata, minutes = 10 }) {
  const cutoff = new Date(Date.now() - minutes * 60 * 1000).toISOString();
  const existing = get(
    "SELECT id FROM fraud_alerts WHERE campaign_id = ? AND type = ? AND status IN ('open','investigating') AND detected_at >= ?",
    campaignId, type, cutoff
  );
  if (existing) return;
  run(
    'INSERT INTO fraud_alerts (campaign_id, property_id, type, severity, title, description, status, metadata, detected_at) VALUES (?,?,?,?,?,?,?,?,?)',
    campaignId, propertyId, type, severity, title, description, 'open', JSON.stringify(metadata || {}), nowISO()
  );
}

function trackEvent({ campaign, slot, property, type, req, country }) {
  const settings = getSettings();
  const now = nowISO();
  const today = dateStr(0);
  const ip = clientIp(req);
  const ua = String(req.headers['user-agent'] || '').slice(0, 300);
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const thirtySecAgo = new Date(Date.now() - 30 * 1000).toISOString();

  let isFraud = false;
  if (type === 'click') {
    const duplicate = get(
      "SELECT COUNT(*) AS c FROM ad_events WHERE campaign_id = ? AND ip = ? AND type = 'click' AND created_at >= ?",
      campaign.id, ip, thirtySecAgo
    ).c;
    const recentFromIp = get(
      "SELECT COUNT(*) AS c FROM ad_events WHERE campaign_id = ? AND ip = ? AND type = 'click' AND created_at >= ?",
      campaign.id, ip, fiveMinAgo
    ).c;
    if (duplicate >= 1) isFraud = true;
    if (recentFromIp + 1 >= settings.fraud_click_threshold) {
      isFraud = true;
      if (recentFromIp + 1 === settings.fraud_click_threshold) {
        createAlertOnce({
          campaignId: campaign.id, propertyId: property?.id, type: 'click_spam', severity: 'high',
          title: 'Click velocity threshold reached',
          description: `${recentFromIp + 1} clicks from the same IP (${ip}) on ${campaign.name} within 5 minutes. Further clicks are blocked from billing.`,
          metadata: { ip, clicks: recentFromIp + 1, window: '5m', campaign: campaign.name },
        });
      }
    }
    if (!isFraud) {
      const recentClicks = get(
        "SELECT COUNT(*) AS c FROM ad_events WHERE campaign_id = ? AND type = 'click' AND is_fraud = 0 AND created_at >= ?", campaign.id, fiveMinAgo
      ).c + 1;
      const recentImpr = get(
        "SELECT COUNT(*) AS c FROM ad_events WHERE campaign_id = ? AND type = 'impression' AND created_at >= ?", campaign.id, fiveMinAgo
      ).c;
      if (recentClicks >= 12 && recentImpr > 0) {
        const ctr = (recentClicks / Math.max(1, recentImpr)) * 100;
        if (ctr > settings.fraud_ctr_threshold) {
          createAlertOnce({
            campaignId: campaign.id, propertyId: property?.id, type: 'engagement_anomaly', severity: 'medium',
            title: 'Unusual click-to-impression ratio',
            description: `${campaign.name} reached a ${round2(ctr)}% CTR over the last 5 minutes (network limit ${settings.fraud_ctr_threshold}%). Manual review is recommended.`,
            metadata: { ctr: `${round2(ctr)}%`, clicks: recentClicks, impressions: recentImpr },
          });
        }
      }
    }
  }

  let revenue = 0;
  if (!isFraud) {
    if (type === 'impression' && campaign.pricing_model === 'CPM') revenue = campaign.bid / 1000;
    if (type === 'click' && campaign.pricing_model === 'CPC') revenue = campaign.bid;
    if ((type === 'install' || type === 'conversion') && campaign.pricing_model === 'CPA') revenue = campaign.bid;

    if (revenue > 0) {
      const fresh = get('SELECT spend, budget_total, budget_daily FROM campaigns WHERE id = ?', campaign.id);
      const dailySpend = get('SELECT COALESCE(SUM(spend),0) AS s FROM daily_stats WHERE campaign_id = ? AND date = ?', campaign.id, today).s;
      if (fresh.spend + revenue > fresh.budget_total + 0.0001 || dailySpend + revenue > fresh.budget_daily + 0.0001) revenue = 0;
    }
  }

  const gross = round6(revenue);
  const publisherEarning = type === 'impression' ? round6(gross * (settings.publisher_share / 100)) : round4(gross * (settings.publisher_share / 100));
  const platformFee = round6(gross - publisherEarning);

  run(
    `INSERT INTO ad_events (campaign_id, slot_id, property_id, type, revenue, publisher_earning, platform_fee, ip, user_agent, country, is_fraud, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    campaign.id, slot?.id || null, property?.id || null, type, gross, publisherEarning, platformFee, ip, ua, country || null, isFraud ? 1 : 0, now
  );

  if (isFraud) return { fraud: true, revenue: 0, publisherEarning: 0 };

  // Campaign stats
  const fields = { impressions: 0, clicks: 0, views: 0, conversions: 0, installs: 0, spend: gross, publisher_payout: publisherEarning, platform_fee: platformFee };
  if (type === 'impression') fields.impressions = 1;
  if (type === 'click') fields.clicks = 1;
  if (type === 'conversion') fields.conversions = 1;
  if (type === 'install') { fields.installs = 1; fields.conversions = 1; }
  addDailyStat(campaign.id, today, fields);
  if (gross > 0) run('UPDATE campaigns SET spend = spend + ? WHERE id = ?', gross, campaign.id);

  // Publisher stats and earnings
  if (property) {
    const pfields = { impressions: 0, clicks: 0, revenue: round2(publisherEarning) };
    if (type === 'impression') pfields.impressions = 1;
    if (type === 'click') pfields.clicks = 1;
    if (type === 'install' || type === 'conversion') pfields.clicks = 1;
    addPropertyDailyStat(property.id, today, pfields);
    if (publisherEarning > 0) {
      creditEarning({
        userId: property.user_id, amount: publisherEarning, campaignId: campaign.id,
        description: `Ad revenue share · ${campaign.name}`, reference: `EVT-${Date.now()}`, createdAt: now,
      });
    }
  }
  return { fraud: false, revenue: gross, publisherEarning };
}

// ---------- Embeddable ad ----------
function embedHtml({ campaign, slot, property, origin, country }) {
  const base = `${origin}/api/ads/embed/${slot.id}`;
  if (!campaign) {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
      *{box-sizing:border-box}html,body{margin:0;height:100%;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;background:transparent}
      .house{height:100%;min-height:80px;display:flex;align-items:center;gap:14px;padding:14px 18px;border-radius:16px;background:linear-gradient(120deg,#12142b,#2a1d6e 60%,#5b4bf5);color:#fff;text-decoration:none;overflow:hidden;position:relative}
      .house:before{content:"";position:absolute;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.12);right:-40px;top:-70px}
      .mark{width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,#8b7bff,#4f46e5);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;flex:0 0 auto}
      .t{font-weight:700;font-size:15px;line-height:1.2}.s{font-size:12px;opacity:.75;margin-top:3px}
    </style></head><body><a class="house" href="${origin}/" target="_blank" rel="noopener"><div class="mark">A</div><div><div class="t">Your brand could be here.</div><div class="s">Premium placements on ${esc(property.name)} · Powered by Adverra</div></div></a></body></html>`;
  }
  const img = absoluteAsset(campaign.creative_url, origin);
  const click = `${base}/click?c=${campaign.id}&country=${encodeURIComponent(country || '')}`;
  const isVideo = slot.format === 'video' || campaign.creative_type === 'video';
  const media = img
    ? `<div class="media"><img src="${esc(img)}" alt="${esc(campaign.headline)}" loading="lazy">${isVideo ? '<div class="play"><span>▶</span></div>' : ''}</div>`
    : '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
    *{box-sizing:border-box}html,body{margin:0;height:100%;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;background:transparent}
    a{text-decoration:none;color:inherit}
    .ad{position:relative;display:flex;height:100%;min-height:78px;width:100%;border-radius:16px;overflow:hidden;background:#0f1222;color:#fff;box-shadow:0 6px 24px rgba(15,18,34,.16)}
    .media{position:relative;flex:0 0 36%;min-width:90px;max-width:300px;background:#1c1f3a;overflow:hidden}
    .media img{width:100%;height:100%;object-fit:cover;display:block}
    .content{flex:1;min-width:0;padding:clamp(9px,2.4vw,18px);display:flex;flex-direction:column;justify-content:center;gap:5px;position:relative;z-index:2}
    .sponsored{display:inline-flex;align-items:center;gap:5px;font-size:9.5px;letter-spacing:.11em;text-transform:uppercase;color:rgba(255,255,255,.62);font-weight:700}
    .sponsored i{width:11px;height:11px;border-radius:3px;background:linear-gradient(135deg,#9b8cff,#5b4bf5);display:inline-block}
    .headline{font-weight:750;font-size:clamp(13px,2vw,20px);line-height:1.2;margin:0;letter-spacing:-.02em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .desc{font-size:clamp(10.5px,1.35vw,13px);line-height:1.4;color:rgba(255,255,255,.7);margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .cta{align-self:flex-start;margin-top:4px;display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:99px;background:linear-gradient(135deg,#7c6bff,#5b4bf5);font-size:clamp(10.5px,1.3vw,12.5px);font-weight:700;color:#fff;white-space:nowrap;box-shadow:0 4px 14px rgba(91,75,245,.4)}
    .ad:hover .cta{filter:brightness(1.1)}
    .play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(8,9,22,.18)}
    .play span{width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.92);color:#111326;display:flex;align-items:center;justify-content:center;font-size:14px;padding-left:2px;box-shadow:0 6px 20px rgba(0,0,0,.25)}
    .ad.video{display:block}.ad.video .media{position:absolute;inset:0;max-width:none;width:100%;height:100%}
    .ad.video:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,9,22,.05) 25%,rgba(8,9,22,.92) 100%);z-index:1}
    .ad.video .content{position:absolute;left:0;right:0;bottom:0;padding-top:38px}
    @media (max-height:132px){.desc{display:none}.cta{margin-top:2px;padding:5px 11px}.content{gap:3px}.sponsored{font-size:8.5px}}
    @media (max-width:330px){.media{flex-basis:30%;min-width:64px}.desc{-webkit-line-clamp:2}}
  </style></head><body>
    <a class="ad ${isVideo ? 'video' : ''}" href="${esc(click)}" target="_blank" rel="noopener sponsored">
      ${media}
      <div class="content">
        <span class="sponsored"><i></i>Sponsored</span>
        <h3 class="headline">${esc(campaign.headline)}</h3>
        <p class="desc">${esc(campaign.description)}</p>
        <span class="cta">${esc(campaign.cta || 'Learn more')} →</span>
      </div>
    </a>
  </body></html>`;
}

router.get('/ads/embed/:slotId', asyncRoute(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.set('Content-Type', 'text/html; charset=utf-8');
  const slot = get('SELECT * FROM ad_slots WHERE id = ? AND active = 1', req.params.slotId);
  if (!slot) return res.status(404).send('<!doctype html><html><body style="font-family:sans-serif;color:#64748b;display:grid;place-items:center;height:100vh;margin:0">Placement not found.</body></html>');
  const property = get('SELECT * FROM properties WHERE id = ?', slot.property_id);
  if (!property) return res.status(404).send('Placement not found.');
  const owner = get('SELECT status FROM users WHERE id = ?', property.user_id);
  const country = String(req.query.country || 'US').toUpperCase().slice(0, 2);
  const origin = publicOrigin(req);

  if (property.status !== 'verified' || owner?.status !== 'active') {
    return res.send(embedHtml({ campaign: null, slot, property, origin, country }));
  }

  // Mobile app placements can be previewed as web placements in the dashboard.
  const today = dateStr(0);
  let campaign = pickCampaign(property, country, today);
  if (!campaign && req.query.fallback === 'web') {
    campaign = pickCampaign({ ...property, type: 'website' }, country, today);
  }
  if (campaign) trackEvent({ campaign, slot, property, type: 'impression', req, country });
  res.send(embedHtml({ campaign, slot, property, origin, country }));
}));

router.get('/ads/embed/:slotId/click', asyncRoute(async (req, res) => {
  const slot = get('SELECT * FROM ad_slots WHERE id = ?', req.params.slotId);
  const campaign = get('SELECT * FROM campaigns WHERE id = ?', req.query.c);
  if (!slot || !campaign) return res.redirect(302, publicOrigin(req) + '/');
  const property = get('SELECT * FROM properties WHERE id = ?', slot.property_id);
  let destination = campaign.destination_url;
  if (!validHttpUrl(destination)) destination = publicOrigin(req) + '/';
  if (property && property.status === 'verified' && campaign.status === 'active') {
    const country = String(req.query.country || 'US').toUpperCase().slice(0, 2);
    trackEvent({ campaign, slot, property, type: 'click', req, country });
  }
  res.redirect(302, destination);
}));

// Server-to-server conversion / install postback for CPA campaigns.
router.post('/ads/convert', asyncRoute(async (req, res) => {
  const { campaign_id, slot_id, country = 'US' } = req.body || {};
  const campaign = get("SELECT * FROM campaigns WHERE id = ? AND status = 'active'", campaign_id);
  if (!campaign) return res.status(404).json({ error: 'Active campaign not found.' });
  if (campaign.pricing_model !== 'CPA') return res.status(400).json({ error: 'Campaign is not billed on CPA.' });
  const slot = get('SELECT * FROM ad_slots WHERE id = ?', slot_id);
  if (!slot) return res.status(400).json({ error: 'Valid slot_id is required.' });
  const property = get('SELECT * FROM properties WHERE id = ?', slot.property_id);
  if (!property) return res.status(400).json({ error: 'Placement has no property.' });
  const result = trackEvent({ campaign, slot, property, type: campaign.objective === 'app_installs' ? 'install' : 'conversion', req, country: String(country).toUpperCase().slice(0, 2) });
  res.json({ recorded: true, ...result });
}));

export default router;
