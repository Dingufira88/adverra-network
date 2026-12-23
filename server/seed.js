import bcrypt from 'bcryptjs';
import { db, run, get, all, tx } from './db.js';
import { dateStr, addDays, round2, round4 } from './helpers.js';

const TABLES = [
  'ticket_messages', 'tickets', 'fraud_alerts', 'invoices', 'payouts', 'transactions',
  'sponsorships', 'ad_events', 'property_daily_stats', 'daily_stats', 'campaigns',
  'ad_slots', 'properties', 'social_accounts', 'creator_profiles', 'publisher_profiles',
  'advertiser_profiles', 'users', 'settings',
];

function ts(daysAgo, hour = 10) {
  return `${dateStr(-daysAgo)}T${String(hour).padStart(2, '0')}:00:00.000Z`;
}

export function seedDatabase() {
  const passwordHash = bcrypt.hashSync('demo1234', 10);

  tx(() => {
    for (const t of TABLES) run(`DELETE FROM ${t}`);
    try { run("DELETE FROM sqlite_sequence"); } catch { /* no sequence yet */ }

    run("INSERT INTO settings (key, value) VALUES ('publisher_share','70'),('creator_share','80'),('min_withdrawal','50'),('payout_methods','[\"bank_transfer\",\"paypal\",\"wise\",\"crypto\"]'),('fraud_click_threshold','5'),('fraud_ctr_threshold','25'),('require_campaign_review','true'),('support_email','support@adverra.io'),('payout_schedule','Net-15'),('platform_name','Adverra')");

    // ---------- Users ----------
    const users = [
      [1, 'Ava Sterling', 'admin@adverra.io', 'admin', 'active', '#6C5CE7', 180],
      [2, 'Ada Okafor', 'ada@novaflow.io', 'advertiser', 'active', '#4F46E5', 60],
      [3, 'Maya Chen', 'maya@creators.io', 'creator', 'active', '#EC4899', 55],
      [4, 'Liam Novak', 'liam@publishers.io', 'publisher', 'active', '#0EA5E9', 50],
      [5, 'Sofia Reyes', 'sofia@lumo.beauty', 'advertiser', 'active', '#F97316', 45],
      [6, 'Elena Rossi', 'elena@creators.io', 'creator', 'active', '#14B8A6', 40],
      [7, 'Noah Williams', 'noah@orbittravel.co', 'advertiser', 'active', '#2563EB', 35],
      [8, 'Marcus Lee', 'marcus@driftgear.co', 'advertiser', 'pending', '#64748B', 2],
      [9, 'Grace Kim', 'grace@indieweb.co', 'publisher', 'pending', '#8B5CF6', 1],
      [10, 'Nia Patel', 'nia@creators.io', 'creator', 'pending', '#F43F5E', 1],
    ];
    for (const [id, name, email, role, status, color, ago] of users) {
      run('INSERT INTO users (id, name, email, password_hash, role, status, avatar_color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id, name, email, passwordHash, role, status, color, ts(ago));
    }

    // ---------- Profiles ----------
    run("INSERT INTO advertiser_profiles (user_id, company_name, website, industry, billing_email, status, created_at) VALUES (2,'NovaFlow','https://novaflow.io','Productivity SaaS','billing@novaflow.io','approved',?)", ts(60));
    run("INSERT INTO advertiser_profiles (user_id, company_name, website, industry, billing_email, status, created_at) VALUES (5,'Lumo Beauty','https://lumobeauty.com','Beauty & Skincare','billing@lumobeauty.com','approved',?)", ts(45));
    run("INSERT INTO advertiser_profiles (user_id, company_name, website, industry, billing_email, status, created_at) VALUES (7,'Orbit Travel','https://orbittravel.co','Travel','billing@orbittravel.co','approved',?)", ts(35));
    run("INSERT INTO advertiser_profiles (user_id, company_name, website, industry, billing_email, status, created_at) VALUES (8,'Drift Gear','https://driftgear.co','Outdoor & E-commerce','marcus@driftgear.co','pending',?)", ts(2));

    run("INSERT INTO creator_profiles (user_id, display_name, niche, bio, status, created_at) VALUES (3,'Maya Chen','Tech & Lifestyle','I help busy people build calmer, smarter routines through honest product stories.', 'approved', ?)", ts(55));
    run("INSERT INTO creator_profiles (user_id, display_name, niche, bio, status, created_at) VALUES (6,'Elena Rossi','Fitness & Wellness','Movement, skincare and everyday wellness — shared with a community that shows up.', 'approved', ?)", ts(40));
    run("INSERT INTO creator_profiles (user_id, display_name, niche, bio, status, created_at) VALUES (10,'Nia Patel','Food & Travel','Street food maps and slow travel stories from around the world.', 'pending', ?)", ts(1));

    run("INSERT INTO publisher_profiles (user_id, company_name, website, payout_method, status, created_at) VALUES (4,'Northstar Media','https://northstarmedia.co','bank_transfer','approved',?)", ts(50));
    run("INSERT INTO publisher_profiles (user_id, company_name, website, payout_method, status, created_at) VALUES (9,'IndieWeb Collective','https://indieweb.co','paypal','pending',?)", ts(1));

    // ---------- Social accounts ----------
    const socials = [
      [1, 3, 'instagram', '@mayacreates', 'https://instagram.com/mayacreates', 128000, 4.8, 'verified', 'ADR-IG21', 50],
      [2, 3, 'youtube', '@MayaChen', 'https://youtube.com/@mayachen', 86000, 6.2, 'verified', 'ADR-YT84', 48],
      [3, 3, 'tiktok', '@mayacreates', 'https://tiktok.com/@mayacreates', 54000, 7.4, 'pending', 'ADR-TT39', 2],
      [4, 6, 'instagram', '@elenamoves', 'https://instagram.com/elenamoves', 76000, 5.1, 'verified', 'ADR-IG57', 38],
      [5, 6, 'tiktok', '@elenamoves', 'https://tiktok.com/@elenamoves', 112000, 8.3, 'verified', 'ADR-TT18', 36],
      [6, 10, 'instagram', '@niaeats', 'https://instagram.com/niaeats', 38000, 4.2, 'pending', 'ADR-IG66', 1],
      [7, 10, 'youtube', '@NiaPatel', 'https://youtube.com/@niapatel', 21000, 5.8, 'pending', 'ADR-YT73', 1],
    ];
    for (const [id, uid, platform, handle, url, followers, engagement, status, code, ago] of socials) {
      run('INSERT INTO social_accounts (id, user_id, platform, handle, url, followers, engagement_rate, status, verification_code, created_at, verified_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        id, uid, platform, handle, url, followers, engagement, status, code, ts(ago), status === 'verified' ? ts(ago - 0.2) : null);
    }

    // ---------- Properties & slots ----------
    run("INSERT INTO properties (id, user_id, name, type, url, category, monthly_audience, status, verification_code, created_at, verified_at) VALUES (1,4,'The Daily Byte','website','https://thedailybyte.co','Technology',420000,'verified','ADR-7F3K',?,?)", ts(50), ts(49));
    run("INSERT INTO properties (id, user_id, name, type, url, category, monthly_audience, status, verification_code, created_at, verified_at) VALUES (2,4,'Pulse Finance','mobile_app','https://pulsefinance.app','Finance',180000,'verified','ADR-4H8P',?,?)", ts(44), ts(43));
    run("INSERT INTO properties (id, user_id, name, type, url, category, monthly_audience, status, verification_code, created_at) VALUES (3,4,'Weekend Wanderer','website','https://weekendwanderer.co','Travel',96000,'pending','ADR-9Q2M',?)", ts(1));
    run("INSERT INTO properties (id, user_id, name, type, url, category, monthly_audience, status, verification_code, created_at) VALUES (4,9,'IndieWeb Collective','website','https://indieweb.co','Design',54000,'pending','ADR-3T6V',?)", ts(1));

    const slots = [
      [1, 1, 'Header Leaderboard', 'header', 'display', '728x90'],
      [2, 1, 'Sidebar Rectangle', 'sidebar', 'display', '300x250'],
      [3, 1, 'In-Feed Native', 'in-feed', 'native', 'responsive'],
      [4, 2, 'Home Banner', 'home', 'display', '320x100'],
      [5, 2, 'Rewarded Video', 'rewarded', 'video', '640x360'],
    ];
    for (const [id, pid, name, placement, format, size] of slots) {
      run('INSERT INTO ad_slots (id, property_id, name, placement, format, size, created_at) VALUES (?,?,?,?,?,?,?)', id, pid, name, placement, format, size, ts(40));
    }

    // ---------- Campaigns ----------
    const insertCampaign = (c) => {
      run(
        `INSERT INTO campaigns (id, advertiser_id, name, objective, status, pricing_model, bid, budget_total, budget_daily, spend,
          start_date, end_date, headline, description, cta, destination_url, creative_url, creative_type, category,
          target_countries, target_age_min, target_age_max, target_interests, target_languages, target_platforms,
          creator_slots, rejection_reason, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        c.id, c.advertiser_id, c.name, c.objective, c.status, c.pricing_model, c.bid, c.budget_total, c.budget_daily, c.spend || 0,
        dateStr(c.start), dateStr(c.end), c.headline, c.description, c.cta, c.destination_url, c.creative_url, c.creative_type, c.category,
        JSON.stringify(c.countries), c.ageMin, c.ageMax, JSON.stringify(c.interests), JSON.stringify(c.languages), JSON.stringify(c.platforms),
        c.creator_slots || 0, null, ts(c.createdAgo), ts(c.createdAgo)
      );
    };

    const campaigns = [
      { id: 1, advertiser_id: 2, name: 'NovaFlow Spring Launch', objective: 'conversions', status: 'active', pricing_model: 'CPC', bid: 0.85, budget_total: 12000, budget_daily: 600, start: -20, end: 10, headline: 'Your day, beautifully organized.', description: 'NovaFlow brings tasks, notes and goals into one calm workspace. Start free today.', cta: 'Start free', destination_url: 'https://example.com/novaflow', creative_url: '/creatives/novaflow.svg', creative_type: 'image', category: 'Technology', countries: ['US', 'CA', 'GB', 'AU', 'DE'], ageMin: 22, ageMax: 45, interests: ['Technology', 'Productivity', 'Business', 'Finance'], languages: ['English'], platforms: ['website', 'mobile_app', 'instagram', 'youtube'], createdAgo: 22 },
      { id: 2, advertiser_id: 2, name: 'NovaFlow Retargeting — Cart Abandoners', objective: 'conversions', status: 'paused', pricing_model: 'CPC', bid: 0.70, budget_total: 4000, budget_daily: 300, start: -15, end: 15, headline: 'Still thinking it over?', description: 'Get 20% off NovaFlow Pro for your first year. Your workspace is waiting.', cta: 'Claim 20% off', destination_url: 'https://example.com/novaflow-offer', creative_url: '/creatives/novaflow-retarget.svg', creative_type: 'image', category: 'Technology', countries: ['US', 'CA', 'GB'], ageMin: 25, ageMax: 54, interests: ['Technology', 'Productivity', 'Shopping'], languages: ['English'], platforms: ['website', 'facebook', 'instagram'], createdAgo: 17 },
      { id: 3, advertiser_id: 2, name: 'NovaFlow Q4 Brand Push', objective: 'brand_awareness', status: 'pending_review', pricing_model: 'CPM', bid: 4.20, budget_total: 6000, budget_daily: 400, start: 2, end: 32, headline: 'Calm is the new productive.', description: 'Meet the workspace that helps busy teams do their best work — without the noise.', cta: 'See NovaFlow', destination_url: 'https://example.com/novaflow', creative_url: '/creatives/novaflow-brand.svg', creative_type: 'image', category: 'Technology', countries: ['US', 'GB', 'CA', 'AU', 'SG'], ageMin: 21, ageMax: 55, interests: ['Technology', 'Business', 'Productivity'], languages: ['English'], platforms: ['website', 'youtube', 'instagram'], createdAgo: 1 },
      { id: 4, advertiser_id: 2, name: 'NovaFlow Creator Spotlight', objective: 'brand_awareness', status: 'active', pricing_model: 'fixed', bid: 600, budget_total: 2400, budget_daily: 600, spend: 600, start: -14, end: 16, headline: 'Show us your calmest workflow.', description: "We're partnering with productivity creators to showcase how NovaFlow turns busy days into calm, focused ones.", cta: 'Apply now', destination_url: 'https://example.com/novaflow/creators', creative_url: '/creatives/novaflow-collab.svg', creative_type: 'image', category: 'Technology', countries: ['US', 'CA', 'GB'], ageMin: 18, ageMax: 44, interests: ['Technology', 'Productivity', 'Lifestyle'], languages: ['English'], platforms: ['instagram', 'youtube', 'tiktok'], creator_slots: 4, createdAgo: 15 },
      { id: 5, advertiser_id: 5, name: 'Lumo Glow Serum — Video Views', objective: 'views', status: 'active', pricing_model: 'CPM', bid: 6.50, budget_total: 8000, budget_daily: 400, start: -14, end: 16, headline: 'Glow, bottled.', description: 'A vitamin-rich serum that wakes up tired skin in 14 days. See why 40,000 people made it their daily ritual.', cta: 'Shop the serum', destination_url: 'https://example.com/lumo/glow', creative_url: '/creatives/lumo.svg', creative_type: 'video', category: 'Beauty', countries: ['US', 'GB', 'CA', 'AU', 'FR'], ageMin: 20, ageMax: 49, interests: ['Beauty', 'Lifestyle', 'Shopping', 'Technology'], languages: ['English', 'French'], platforms: ['website', 'instagram', 'youtube', 'tiktok'], createdAgo: 16 },
      { id: 6, advertiser_id: 5, name: 'Lumo Creator Glow Ritual', objective: 'brand_awareness', status: 'active', pricing_model: 'fixed', bid: 450, budget_total: 2250, budget_daily: 450, spend: 450, start: -18, end: 12, headline: 'Your glow ritual, your way.', description: "Share your morning skincare ritual with your audience. We're looking for authentic, bright, 30–60s stories.", cta: 'Apply now', destination_url: 'https://example.com/lumo/creators', creative_url: '/creatives/lumo-collab.svg', creative_type: 'image', category: 'Beauty', countries: ['US', 'CA', 'GB', 'AU'], ageMin: 18, ageMax: 40, interests: ['Beauty', 'Lifestyle', 'Wellness'], languages: ['English'], platforms: ['instagram', 'tiktok', 'youtube'], creator_slots: 5, createdAgo: 19 },
      { id: 7, advertiser_id: 7, name: 'Orbit Summer Escapes', objective: 'brand_awareness', status: 'active', pricing_model: 'fixed', bid: 350, budget_total: 2100, budget_daily: 350, spend: 0, start: -6, end: 24, headline: 'Sell the feeling of summer.', description: "We're looking for creators who can turn a destination into a story. Share your favorite escape and earn per approved post.", cta: 'Apply now', destination_url: 'https://example.com/orbit/summer', creative_url: '/creatives/orbit.svg', creative_type: 'image', category: 'Travel', countries: ['US', 'CA', 'GB', 'AU'], ageMin: 21, ageMax: 45, interests: ['Travel', 'Lifestyle', 'Photography', 'Beauty', 'Technology'], languages: ['English'], platforms: ['instagram', 'youtube', 'tiktok'], creator_slots: 6, createdAgo: 7 },
      { id: 8, advertiser_id: 5, name: 'Lumo Summer Ambassador', objective: 'brand_awareness', status: 'active', pricing_model: 'fixed', bid: 350, budget_total: 1400, budget_daily: 350, spend: 0, start: -3, end: 27, headline: 'A summer of glow starts here.', description: 'Join the Lumo ambassador team. Create one hero post and one story set featuring your summer skin essentials.', cta: 'Apply now', destination_url: 'https://example.com/lumo/ambassador', creative_url: '/creatives/lumo-summer.svg', creative_type: 'image', category: 'Beauty', countries: ['US', 'CA'], ageMin: 18, ageMax: 35, interests: ['Beauty', 'Lifestyle', 'Fashion'], languages: ['English'], platforms: ['instagram', 'tiktok', 'youtube'], creator_slots: 4, createdAgo: 4 },
      { id: 9, advertiser_id: 7, name: 'Orbit App Installs — Island Deals', objective: 'app_installs', status: 'active', pricing_model: 'CPA', bid: 3.50, budget_total: 5000, budget_daily: 250, start: -15, end: 15, headline: 'Paradise is one tap away.', description: 'Find curated island escapes and member-only hotel rates in the Orbit app. Download free and start exploring.', cta: 'Get the app', destination_url: 'https://example.com/orbit/app', creative_url: '/creatives/orbit-app.svg', creative_type: 'image', category: 'Travel', countries: ['US', 'GB', 'CA', 'AU'], ageMin: 22, ageMax: 50, interests: ['Travel', 'Lifestyle', 'Finance', 'Technology'], languages: ['English'], platforms: ['mobile_app', 'website', 'instagram', 'facebook'], createdAgo: 17 },
      { id: 10, advertiser_id: 5, name: 'Lumo Spring Refresh — Creators', objective: 'brand_awareness', status: 'completed', pricing_model: 'fixed', bid: 450, budget_total: 900, budget_daily: 450, spend: 900, start: -34, end: -20, headline: 'Refresh your spring routine.', description: 'A past creator collaboration celebrating fresh, simple skincare routines.', cta: 'View campaign', destination_url: 'https://example.com/lumo/spring', creative_url: '/creatives/lumo-spring.svg', creative_type: 'image', category: 'Beauty', countries: ['US', 'CA'], ageMin: 18, ageMax: 40, interests: ['Beauty', 'Lifestyle'], languages: ['English'], platforms: ['instagram', 'tiktok'], creator_slots: 2, createdAgo: 35 },
      { id: 11, advertiser_id: 7, name: 'Orbit City Guides', objective: 'brand_awareness', status: 'active', pricing_model: 'fixed', bid: 350, budget_total: 1750, budget_daily: 350, spend: 0, start: -5, end: 25, headline: 'Turn your city into a short escape.', description: "Create a mini city guide for your audience. We'll pay per approved guide post.", cta: 'View deal', destination_url: 'https://example.com/orbit/city', creative_url: '/creatives/orbit-city.svg', creative_type: 'image', category: 'Travel', countries: ['US', 'CA', 'GB'], ageMin: 21, ageMax: 45, interests: ['Travel', 'Lifestyle'], languages: ['English'], platforms: ['instagram', 'youtube', 'tiktok'], creator_slots: 5, createdAgo: 6 },
    ];
    campaigns.forEach(insertCampaign);

    // ---------- Campaign daily stats (non-fixed campaigns) ----------
    const genStats = (campaignId, seedNum, opts) => {
      const { startOffset, days, impressions, clicks, views = 0, convRate = 0.2, cpc = 0, cpm = 0, cpa = 0, installs = 0 } = opts;
      for (let i = 0; i < days; i++) {
        const factor = 0.86 + 0.26 * (((i * 7 + seedNum * 13) % 17) / 16) + (i / Math.max(1, days - 1)) * 0.1;
        const date = dateStr(startOffset + i);
        const impr = Math.round(impressions * factor);
        const clk = Math.round(clicks * factor);
        const vw = Math.round(views * factor);
        const conv = cpa ? Math.round(installs * factor) : Math.round(clk * convRate);
        const inst = cpa ? conv : 0;
        const spend = round2(cpc ? clk * cpc : cpa ? conv * cpa : (impr / 1000) * cpm);
        const payout = round2(spend * 0.7);
        run(
          `INSERT INTO daily_stats (campaign_id, date, impressions, clicks, views, conversions, installs, spend, publisher_payout, platform_fee)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          campaignId, date, impr, clk, vw, conv, inst, spend, payout, round2(spend - payout)
        );
      }
      const total = get('SELECT COALESCE(SUM(spend),0) AS spend FROM daily_stats WHERE campaign_id = ?', campaignId).spend;
      run('UPDATE campaigns SET spend = ? WHERE id = ?', round2(total), campaignId);
    };
    genStats(1, 1, { startOffset: -20, days: 20, impressions: 11500, clicks: 270, convRate: 0.30, cpc: 0.85 });
    genStats(2, 2, { startOffset: -15, days: 10, impressions: 9500, clicks: 200, convRate: 0.22, cpc: 0.70 });
    genStats(5, 3, { startOffset: -14, days: 14, impressions: 32000, clicks: 560, views: 12800, convRate: 0.20, cpm: 6.50 });
    genStats(9, 4, { startOffset: -15, days: 15, impressions: 21000, clicks: 540, installs: 30, cpa: 3.50 });

    // ---------- Publisher property stats + earnings ledger ----------
    const genPropertyStats = (propertyId, seedNum, opts) => {
      const { impressions, clicks, revenue } = opts;
      for (let i = 0; i < 30; i++) {
        const factor = 0.84 + 0.30 * (((i * 11 + seedNum * 5) % 19) / 18) + (i / 29) * 0.1;
        const date = dateStr(-29 + i);
        const impr = Math.round(impressions * factor);
        const clk = Math.round(clicks * factor);
        const rev = round2(revenue * factor);
        run('INSERT INTO property_daily_stats (property_id, date, impressions, clicks, revenue) VALUES (?,?,?,?,?)', propertyId, date, impr, clk, rev);
      }
    };
    genPropertyStats(1, 1, { impressions: 18500, clicks: 390, revenue: 46 });
    genPropertyStats(2, 2, { impressions: 7400, clicks: 170, revenue: 19 });

    // Publisher revenue share = 70% of all non-fixed delivery spend, split across the two verified properties.
    const targetPublisherRevenue = get('SELECT COALESCE(SUM(publisher_payout),0) AS v FROM daily_stats').v;
    const rawPropertyRevenue = get('SELECT COALESCE(SUM(revenue),0) AS v FROM property_daily_stats').v;
    const scale = rawPropertyRevenue > 0 ? targetPublisherRevenue / rawPropertyRevenue : 1;
    for (const row of all('SELECT id, property_id, date, revenue FROM property_daily_stats')) {
      const rev = round2(row.revenue * scale);
      run('UPDATE property_daily_stats SET revenue = ? WHERE id = ?', rev, row.id);
      const dayIndex = Number(row.date.slice(-2));
      run(
        "INSERT INTO transactions (user_id, type, amount, status, campaign_id, description, reference, created_at) VALUES (4,'earning',?,'cleared',?,?,?,?)",
        rev, row.property_id === 1 ? (dayIndex % 2 ? 1 : 5) : (dayIndex % 2 ? 9 : 1),
        `Ad revenue share · ${row.property_id === 1 ? 'The Daily Byte' : 'Pulse Finance'}`,
        `NET-${row.date}-${row.property_id}`, `${row.date}T12:00:00.000Z`
      );
    }

    // ---------- Sponsorships ----------
    const insertDeal = (id, campaignId, creatorId, socialId, status, pitch, contentUrl, comp, createdAgo, submittedAgo, reviewedAgo, note = null) => {
      run(
        `INSERT INTO sponsorships (id, campaign_id, creator_id, social_account_id, status, pitch, content_url, compensation, review_note, created_at, updated_at, submitted_at, reviewed_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, campaignId, creatorId, socialId, status, pitch, contentUrl, comp, note,
        ts(createdAgo), ts(reviewedAgo ?? submittedAgo ?? createdAgo), submittedAgo != null ? ts(submittedAgo) : null, reviewedAgo != null ? ts(reviewedAgo) : null
      );
    };
    insertDeal(1, 4, 3, 1, 'approved', 'I would love to show how NovaFlow keeps my filming and editing weeks calm.', 'https://instagram.com/p/novaflow-calm-routine', 600, 11, 9, 8);
    insertDeal(2, 4, 6, 4, 'applied', 'My audience of 76k is always asking how I plan workouts and brand work. NovaFlow is the perfect fit.', null, 600, 2, null, null);
    insertDeal(3, 6, 3, 1, 'submitted', 'A bright morning ritual story that fits the Lumo brand.', 'https://instagram.com/p/lumo-glow-ritual', 450, 6, 1, 4);
    insertDeal(4, 6, 6, 5, 'approved', 'Three-step glow routine for busy mornings.', 'https://tiktok.com/@elenamoves/video/glow-ritual', 450, 12, 7, 5);
    insertDeal(5, 10, 3, 1, 'approved', 'Spring reset routine.', 'https://instagram.com/p/lumo-spring-reset', 450, 30, 26, 24);
    insertDeal(6, 10, 6, 4, 'approved', 'Five-minute spring skincare.', 'https://instagram.com/p/elena-lumo-spring', 450, 29, 25, 23);
    insertDeal(7, 11, 3, 1, 'accepted', 'I can turn my weekend in Lisbon into a compact city guide reel.', null, 350, 2, null, 1);

    // Creator earnings (net of platform share: 80%)
    run("INSERT INTO transactions (user_id, type, amount, status, campaign_id, description, reference, created_at) VALUES (3,'earning',480,'cleared',4,'Sponsored content · NovaFlow Creator Spotlight','SPON-1',?)", ts(8));
    run("INSERT INTO transactions (user_id, type, amount, status, campaign_id, description, reference, created_at) VALUES (3,'earning',360,'cleared',10,'Sponsored content · Lumo Spring Refresh — Creators','SPON-5',?)", ts(24));
    run("INSERT INTO transactions (user_id, type, amount, status, campaign_id, description, reference, created_at) VALUES (6,'earning',360,'cleared',6,'Sponsored content · Lumo Creator Glow Ritual','SPON-4',?)", ts(5));
    run("INSERT INTO transactions (user_id, type, amount, status, campaign_id, description, reference, created_at) VALUES (6,'earning',360,'cleared',10,'Sponsored content · Lumo Spring Refresh — Creators','SPON-6',?)", ts(23));

    // ---------- Payouts ----------
    run("INSERT INTO payouts (id, user_id, amount, method, details, status, requested_at, processed_at) VALUES (1,4,3200,'paypal','liam@publishers.io','paid',?,?)", ts(15), ts(14));
    run("INSERT INTO payouts (id, user_id, amount, method, details, status, requested_at) VALUES (2,4,1350,'bank_transfer','First National Bank •••• 4821','pending',?)", ts(2));
    run("INSERT INTO payouts (id, user_id, amount, method, details, status, requested_at, processed_at) VALUES (3,3,300,'paypal','maya@creators.io','paid',?,?)", ts(20), ts(18));
    run("INSERT INTO payouts (id, user_id, amount, method, details, status, requested_at) VALUES (4,3,200,'bank_transfer','City Credit Union •••• 7730','pending',?)", ts(2));
    run("INSERT INTO payouts (id, user_id, amount, method, details, status, requested_at) VALUES (5,6,250,'wise','elena@creators.io','pending',?)", ts(1));

    // ---------- Invoices ----------
    const year = new Date().getUTCFullYear();
    const camp = all('SELECT * FROM campaigns ORDER BY id');
    let invNum = 0;
    for (const c of camp) {
      invNum++;
      const paid = c.status !== 'pending_review';
      const created = c.created_at.slice(0, 10);
      run(
        'INSERT INTO invoices (invoice_no, advertiser_id, campaign_id, description, amount, tax, total, status, issued_at, due_at, paid_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        `INV-${year}-${String(invNum).padStart(4, '0')}`, c.advertiser_id, c.id,
        `${c.name} — ${String(c.pricing_model).toUpperCase()} campaign budget`,
        c.budget_total, 0, c.budget_total, paid ? 'paid' : 'due', created, addDays(created, 7), paid ? `${created}T11:30:00.000Z` : null
      );
    }

    // ---------- Fraud alerts ----------
    run(
      `INSERT INTO fraud_alerts (campaign_id, property_id, type, severity, title, description, status, metadata, detected_at)
       VALUES (9, 2, 'bot_traffic', 'high', 'Bot-like install pattern detected', '18 installs arrived in 31 seconds from 3 device IDs on Pulse Finance — Rewarded Video.', 'open', ?, ?)`,
      JSON.stringify({ installs: 18, window: '31s', ips: ['203.0.113.24', '203.0.113.51', '198.51.100.7'] }), ts(1, 14)
    );
    run(
      `INSERT INTO fraud_alerts (campaign_id, property_id, type, severity, title, description, status, metadata, detected_at)
       VALUES (5, 1, 'engagement_anomaly', 'medium', 'Abnormal CTR on sidebar placement', 'The Daily Byte — Sidebar Rectangle recorded a 31.4% CTR over 2 hours, compared with a 2.1% network average.', 'open', ?, ?)`,
      JSON.stringify({ ctr: '31.4%', avg_ctr: '2.1%', placement: 'Sidebar Rectangle' }), ts(2, 9)
    );
    run(
      `INSERT INTO fraud_alerts (campaign_id, property_id, type, severity, title, description, status, metadata, detected_at)
       VALUES (1, 1, 'click_spam', 'high', 'Click velocity spike from 3 IPs', '47 clicks on NovaFlow Spring Launch came from three IP addresses in under two minutes.', 'investigating', ?, ?)`,
      JSON.stringify({ clicks: 47, ips: 3, window: '118s' }), ts(3, 16)
    );
    run(
      `INSERT INTO fraud_alerts (campaign_id, property_id, type, severity, title, description, status, metadata, detected_at, resolved_at, resolution_note)
       VALUES (1, 2, 'impression_fraud', 'low', 'Duplicate impression fingerprint', 'Repeated device fingerprint detected across 26 impressions. Traffic was filtered automatically.', 'resolved', ?, ?, ?, ?)`,
      JSON.stringify({ impressions: 26, fingerprints: 1 }), ts(8, 11), ts(7, 10), 'Filtered by the fraud engine. No payout was released for the affected impressions.'
    );

    // ---------- Support tickets ----------
    run("INSERT INTO tickets (id, user_id, subject, category, priority, status, created_at, updated_at) VALUES (1,4,'Payout not showing in my bank account','payment','high','open',?,?)", ts(2, 9), ts(1, 15));
    run("INSERT INTO ticket_messages (ticket_id, sender_id, body, created_at) VALUES (1,4,'My payout of $3,200 was marked as paid 12 days ago, but I do not see it in my bank account yet. Could you check the transfer reference?',?)", ts(2, 9));
    run("INSERT INTO ticket_messages (ticket_id, sender_id, body, created_at) VALUES (1,1,'Thanks Liam — we are checking the transfer reference with our payment partner. We will update you within one business day.',?)", ts(1, 15));

    run("INSERT INTO tickets (id, user_id, subject, category, priority, status, created_at, updated_at) VALUES (2,3,'Instagram verification still pending','account','medium','in_progress',?,?)", ts(3, 12), ts(2, 11));
    run("INSERT INTO ticket_messages (ticket_id, sender_id, body, created_at) VALUES (2,3,'I connected my TikTok account two days ago and it is still pending. Is anything else needed from me?',?)", ts(3, 12));
    run("INSERT INTO ticket_messages (ticket_id, sender_id, body, created_at) VALUES (2,1,'We are reviewing the account now. You will see the verified badge shortly — no extra documents are needed.',?)", ts(2, 11));

    run("INSERT INTO tickets (id, user_id, subject, category, priority, status, created_at, updated_at) VALUES (3,2,'How do I pause a campaign temporarily?','campaign','low','resolved',?,?)", ts(6, 10), ts(5, 14));
    run("INSERT INTO ticket_messages (ticket_id, sender_id, body, created_at) VALUES (3,2,'I need to pause my retargeting campaign for a few days. Will I lose my settings?',?)", ts(6, 10));
    run("INSERT INTO ticket_messages (ticket_id, sender_id, body, created_at) VALUES (3,1,'Open Campaigns, choose the campaign, then select Pause. Your settings stay saved and you can resume at any time.',?)", ts(5, 14));
  });
}

const isDirect = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/seed.js');
if (isDirect) {
  seedDatabase();
  console.log('Seeded Adverra database with demo data.');
}
