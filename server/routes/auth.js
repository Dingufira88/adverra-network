import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { get, run } from '../db.js';
import { signToken, loadUser, authMiddleware, nowISO, asyncRoute } from '../helpers.js';

const router = Router();

router.post('/register', asyncRoute(async (req, res) => {
  const { name, email, password, role, company, website, niche } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required.' });
  if (!['advertiser', 'creator', 'publisher'].includes(role)) return res.status(400).json({ error: 'Please choose a valid account type.' });
  if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (!/^\S+@\S+\.\S+$/.test(String(email))) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (get('SELECT id FROM users WHERE lower(email) = lower(?)', email)) return res.status(409).json({ error: 'An account with this email already exists.' });

  const colors = { advertiser: '#4F46E5', creator: '#EC4899', publisher: '#0EA5E9' };
  const now = nowISO();
  const created = run(
    'INSERT INTO users (name, email, password_hash, role, status, avatar_color, created_at) VALUES (?,?,?,?,?,?,?)',
    String(name).trim(), String(email).trim().toLowerCase(), bcrypt.hashSync(String(password), 10), role, 'pending', colors[role], now
  );
  const uid = Number(created.lastInsertRowid);
  if (role === 'advertiser') {
    run('INSERT INTO advertiser_profiles (user_id, company_name, website, industry, billing_email, status, created_at) VALUES (?,?,?,?,?,?,?)',
      uid, company || String(name).trim(), website || '', req.body.industry || '', String(email).trim().toLowerCase(), 'pending', now);
  } else if (role === 'creator') {
    run('INSERT INTO creator_profiles (user_id, display_name, niche, bio, status, created_at) VALUES (?,?,?,?,?,?)',
      uid, String(name).trim(), niche || 'Lifestyle', req.body.bio || '', 'pending', now);
  } else {
    run('INSERT INTO publisher_profiles (user_id, company_name, website, payout_method, status, created_at) VALUES (?,?,?,?,?,?)',
      uid, company || String(name).trim(), website || '', 'bank_transfer', 'pending', now);
  }
  const user = loadUser(uid);
  res.status(201).json({ token: signToken(user), user, message: 'Account created. Your application is now under review.' });
}));

router.post('/login', asyncRoute(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const row = get('SELECT * FROM users WHERE lower(email) = lower(?)', String(email).trim());
  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  if (row.status === 'suspended') {
    return res.status(403).json({ error: 'This account has been suspended. Contact support@adverra.io for help.' });
  }
  if (row.status === 'rejected') {
    return res.status(403).json({ error: 'This account application was not approved. Contact support@adverra.io for help.' });
  }
  const user = loadUser(row.id);
  res.json({ token: signToken(user), user });
}));

router.get('/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

export default router;
