import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { get } from './db.js';
import { seedDatabase } from './seed.js';
import { PORT } from './helpers.js';
import authRouter from './routes/auth.js';
import publicRouter from './routes/public.js';
import adminRouter from './routes/admin.js';
import advertiserRouter from './routes/advertiser.js';
import creatorRouter from './routes/creator.js';
import publisherRouter from './routes/publisher.js';
import supportRouter from './routes/support.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

if (get('SELECT COUNT(*) AS c FROM users').c === 0) {
  seedDatabase();
  console.log('Seeded the demo network database.');
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Local creative assets are shared by the API (embed iframes) and the web app.
app.use('/creatives', express.static(path.join(root, 'client', 'public', 'creatives'), { maxAge: '1h' }));

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'adverra-api', time: new Date().toISOString() }));
app.use('/api/auth', authRouter);
app.use('/api', publicRouter);
app.use('/api/admin', adminRouter);
app.use('/api/advertiser', advertiserRouter);
app.use('/api/creator', creatorRouter);
app.use('/api/publisher', publisherRouter);
app.use('/api/support', supportRouter);

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));

// Serve the built web app in production when client/dist exists.
const dist = path.join(root, 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.status ? err.message : 'Something went wrong on our side. Please try again.' });
});

// Cloud hosts set PORT and need the server on all interfaces; local dev stays on loopback.
const HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
app.listen(PORT, HOST, () => {
  console.log(`Adverra API is running at http://${HOST}:${PORT}`);
});
