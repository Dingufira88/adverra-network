import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = process.env.ADVERRA_DB || path.join(dataDir, 'adverra.db');
export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','advertiser','creator','publisher')),
  status TEXT NOT NULL DEFAULT 'pending',
  avatar_color TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS advertiser_profiles (
  user_id INTEGER PRIMARY KEY,
  company_name TEXT,
  website TEXT,
  industry TEXT,
  billing_email TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS creator_profiles (
  user_id INTEGER PRIMARY KEY,
  display_name TEXT,
  niche TEXT,
  bio TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS publisher_profiles (
  user_id INTEGER PRIMARY KEY,
  company_name TEXT,
  website TEXT,
  payout_method TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS social_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  platform TEXT NOT NULL,
  handle TEXT NOT NULL,
  url TEXT,
  followers INTEGER NOT NULL DEFAULT 0,
  engagement_rate REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  verification_code TEXT,
  rejection_reason TEXT,
  created_at TEXT NOT NULL,
  verified_at TEXT
);
CREATE TABLE IF NOT EXISTS properties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('website','mobile_app')),
  url TEXT,
  category TEXT,
  monthly_audience INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  verification_code TEXT,
  rejection_reason TEXT,
  created_at TEXT NOT NULL,
  verified_at TEXT
);
CREATE TABLE IF NOT EXISTS ad_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  placement TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'display',
  size TEXT NOT NULL DEFAULT 'responsive',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  advertiser_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  objective TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review',
  pricing_model TEXT NOT NULL,
  bid REAL NOT NULL DEFAULT 0,
  budget_total REAL NOT NULL DEFAULT 0,
  budget_daily REAL NOT NULL DEFAULT 0,
  spend REAL NOT NULL DEFAULT 0,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  headline TEXT NOT NULL,
  description TEXT NOT NULL,
  cta TEXT NOT NULL DEFAULT 'Learn more',
  destination_url TEXT NOT NULL,
  creative_url TEXT,
  creative_type TEXT NOT NULL DEFAULT 'image',
  category TEXT,
  target_countries TEXT NOT NULL DEFAULT '[]',
  target_age_min INTEGER NOT NULL DEFAULT 18,
  target_age_max INTEGER NOT NULL DEFAULT 65,
  target_interests TEXT NOT NULL DEFAULT '[]',
  target_languages TEXT NOT NULL DEFAULT '["English"]',
  target_platforms TEXT NOT NULL DEFAULT '[]',
  creator_slots INTEGER NOT NULL DEFAULT 0,
  rejection_reason TEXT,
  review_note TEXT,
  reviewed_by INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS daily_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  installs INTEGER NOT NULL DEFAULT 0,
  spend REAL NOT NULL DEFAULT 0,
  publisher_payout REAL NOT NULL DEFAULT 0,
  platform_fee REAL NOT NULL DEFAULT 0,
  UNIQUE(campaign_id, date)
);
CREATE TABLE IF NOT EXISTS property_daily_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  revenue REAL NOT NULL DEFAULT 0,
  UNIQUE(property_id, date)
);
CREATE TABLE IF NOT EXISTS ad_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER,
  slot_id INTEGER,
  property_id INTEGER,
  type TEXT NOT NULL,
  revenue REAL NOT NULL DEFAULT 0,
  publisher_earning REAL NOT NULL DEFAULT 0,
  platform_fee REAL NOT NULL DEFAULT 0,
  ip TEXT,
  user_agent TEXT,
  country TEXT,
  is_fraud INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sponsorships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  creator_id INTEGER NOT NULL,
  social_account_id INTEGER,
  status TEXT NOT NULL DEFAULT 'applied',
  pitch TEXT,
  content_url TEXT,
  compensation REAL NOT NULL DEFAULT 0,
  review_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  submitted_at TEXT,
  reviewed_at TEXT
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL DEFAULT 'earning',
  amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'cleared',
  campaign_id INTEGER,
  description TEXT,
  reference TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS payouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  method TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT,
  requested_at TEXT NOT NULL,
  processed_at TEXT
);
CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_no TEXT NOT NULL UNIQUE,
  advertiser_id INTEGER NOT NULL,
  campaign_id INTEGER,
  description TEXT,
  amount REAL NOT NULL,
  tax REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'due',
  issued_at TEXT NOT NULL,
  due_at TEXT NOT NULL,
  paid_at TEXT
);
CREATE TABLE IF NOT EXISTS fraud_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER,
  property_id INTEGER,
  type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium',
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  metadata TEXT,
  detected_at TEXT NOT NULL,
  resolved_at TEXT,
  resolution_note TEXT
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other',
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ticket_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL,
  sender_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

export function all(sql, ...params) {
  return db.prepare(sql).all(...params);
}
export function get(sql, ...params) {
  return db.prepare(sql).get(...params);
}
export function run(sql, ...params) {
  return db.prepare(sql).run(...params);
}
export function tx(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
