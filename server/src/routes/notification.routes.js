import { Router } from 'express';
import { query } from '../config/db.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, event_type, aggregate_type, aggregate_id, title, message, read_at, created_at
       FROM user_notifications WHERE recipient_id = $1
       ORDER BY created_at DESC LIMIT 50`,
      [req.user.sub],
    );
    const unread = await query(
      'SELECT COUNT(*)::int AS count FROM user_notifications WHERE recipient_id = $1 AND read_at IS NULL',
      [req.user.sub],
    );
    res.json({ items: rows, unreadCount: unread.rows[0].count });
  } catch (error) { next(error); }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const result = await query(
      `UPDATE user_notifications SET read_at = COALESCE(read_at, NOW())
       WHERE id = $1 AND recipient_id = $2
       RETURNING id, read_at`,
      [req.params.id, req.user.sub],
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Notification not found' });
    res.json(result.rows[0]);
  } catch (error) { next(error); }
});

export default router;
