import { pool } from '../config/db.js';

export async function enqueueNotification(client, notification) {
  const {
    eventKey, recipientId, eventType, aggregateType, aggregateId,
    title, message, payload = {},
  } = notification;
  await client.query(
    `INSERT INTO notification_outbox
       (event_key, recipient_id, event_type, aggregate_type, aggregate_id, title, message, payload)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (event_key) DO NOTHING`,
    [eventKey, recipientId, eventType, aggregateType, aggregateId, title, message, payload],
  );
}

export async function processNotificationOutbox(batchSize = 25) {
  const client = await pool.connect();
  let claimedIds = [];
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT * FROM notification_outbox
       WHERE status = 'pending' AND available_at <= NOW()
       ORDER BY created_at, id
       FOR UPDATE SKIP LOCKED
       LIMIT $1`,
      [batchSize],
    );
    claimedIds = rows.map((row) => row.id);

    for (const row of rows) {
      await client.query(
        `INSERT INTO user_notifications
           (outbox_id, recipient_id, event_type, aggregate_type, aggregate_id, title, message)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (outbox_id) DO NOTHING`,
        [row.id, row.recipient_id, row.event_type, row.aggregate_type, row.aggregate_id, row.title, row.message],
      );
      await client.query(
        `UPDATE notification_outbox
         SET status = 'delivered', delivered_at = NOW(), attempts = attempts + 1
         WHERE id = $1`,
        [row.id],
      );
    }
    await client.query('COMMIT');
    return rows.length;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (claimedIds.length) {
      await pool.query(
        `UPDATE notification_outbox
         SET attempts = attempts + 1, available_at = NOW() + INTERVAL '10 seconds'
         WHERE id = ANY($1::uuid[]) AND status = 'pending'`,
        [claimedIds],
      ).catch(() => {});
    }
    throw error;
  } finally {
    client.release();
  }
}

export function startNotificationWorker() {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await processNotificationOutbox();
    } catch (error) {
      console.error('[notifications] outbox processing failed', { code: error?.code || 'unknown' });
    } finally {
      running = false;
    }
  }, 1500);
  timer.unref();
  return () => clearInterval(timer);
}
