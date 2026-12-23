import { Router } from 'express';
import { all, get, run } from '../db.js';
import { authMiddleware, requireActive, nowISO, asyncRoute } from '../helpers.js';

const router = Router();
router.use(authMiddleware, requireActive);

function ownTicket(id, userId) {
  return get('SELECT * FROM tickets WHERE id = ? AND user_id = ?', id, userId);
}

router.get('/tickets', asyncRoute(async (req, res) => {
  const tickets = all(
    `SELECT t.*, (SELECT COUNT(*) FROM ticket_messages m WHERE m.ticket_id = t.id) AS message_count
     FROM tickets t WHERE t.user_id = ? ORDER BY t.updated_at DESC`, req.user.id
  );
  res.json({ tickets });
}));

router.post('/tickets', asyncRoute(async (req, res) => {
  const { subject, category = 'other', priority = 'medium', message } = req.body || {};
  if (!subject || !message) return res.status(400).json({ error: 'Subject and message are required.' });
  const now = nowISO();
  const created = run(
    'INSERT INTO tickets (user_id, subject, category, priority, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?)',
    req.user.id, String(subject).trim(), category, priority, 'open', now, now
  );
  const id = Number(created.lastInsertRowid);
  run('INSERT INTO ticket_messages (ticket_id, sender_id, body, created_at) VALUES (?,?,?,?)', id, req.user.id, String(message).trim(), now);
  res.status(201).json({ ticket: get('SELECT * FROM tickets WHERE id = ?', id) });
}));

router.get('/tickets/:id', asyncRoute(async (req, res) => {
  const ticket = ownTicket(req.params.id, req.user.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  const messages = all(
    `SELECT m.*, u.name AS sender_name, u.role AS sender_role FROM ticket_messages m
     JOIN users u ON u.id = m.sender_id WHERE m.ticket_id = ? ORDER BY m.id ASC`, ticket.id
  );
  res.json({ ticket, messages });
}));

router.post('/tickets/:id/messages', asyncRoute(async (req, res) => {
  const ticket = ownTicket(req.params.id, req.user.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  const body = String(req.body?.message || '').trim();
  if (!body) return res.status(400).json({ error: 'Please write a message.' });
  const now = nowISO();
  run('INSERT INTO ticket_messages (ticket_id, sender_id, body, created_at) VALUES (?,?,?,?)', ticket.id, req.user.id, body, now);
  const status = ticket.status === 'resolved' ? 'open' : ticket.status;
  run('UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?', status, now, ticket.id);
  const messages = all(
    `SELECT m.*, u.name AS sender_name, u.role AS sender_role FROM ticket_messages m
     JOIN users u ON u.id = m.sender_id WHERE m.ticket_id = ? ORDER BY m.id ASC`, ticket.id
  );
  res.status(201).json({ ticket: get('SELECT * FROM tickets WHERE id = ?', ticket.id), messages });
}));

export default router;
