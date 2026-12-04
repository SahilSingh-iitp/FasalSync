import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import { User } from '../models/User.js';
import { isSmtpConfigured, sendPasswordResetEmail } from '../services/email.service.js';

const genericMessage = 'If an account exists for that email, password reset instructions have been sent.';
const forgotSchema = z.object({ email: z.string().trim().email().max(255) });
const resetSchema = z.object({
  token: z.string().min(32).max(256),
  password: z.string().min(8).max(72).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
    message: 'Password must be no longer than 72 UTF-8 bytes',
  }),
});

export async function requestPasswordReset(req, res, next) {
  try {
    const { email } = forgotSchema.parse(req.body);
    if (env.nodeEnv === 'production' && !isSmtpConfigured()) {
      return res.status(503).json({ error: 'Password reset email is not configured. Please contact support.' });
    }

    const user = await User.findByEmail(email);
    if (!user) return res.status(202).json({ message: genericMessage });

    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await pool.query(
      `INSERT INTO password_reset_tokens(user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 minutes')
       ON CONFLICT (user_id) DO UPDATE
       SET token_hash = EXCLUDED.token_hash,
           expires_at = EXCLUDED.expires_at,
           used_at = NULL,
           created_at = NOW()`,
      [user.id, tokenHash],
    );

    const resetUrl = new URL('/reset-password', env.appUrl);
    resetUrl.searchParams.set('token', token);
    if (isSmtpConfigured()) {
      try {
        await sendPasswordResetEmail({ to: user.email, fullName: user.full_name, resetUrl: resetUrl.toString() });
      } catch (error) {
        console.error('[auth] password reset email delivery failed', { code: error?.code || 'unknown' });
      }
    }

    res.status(202).json({
      message: genericMessage,
      ...(env.nodeEnv !== 'production' && !isSmtpConfigured() ? { developmentResetUrl: resetUrl.toString() } : {}),
    });
  } catch (error) { next(error); }
}

export async function resetPassword(req, res, next) {
  const client = await pool.connect();
  try {
    const { token, password } = resetSchema.parse(req.body);
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const passwordHash = await bcrypt.hash(password, 12);
    await client.query('BEGIN');
    const tokenResult = await client.query(
      `SELECT user_id FROM password_reset_tokens
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash],
    );
    if (!tokenResult.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'This password reset link is invalid or expired. Request a new one.' });
    }
    const { user_id: userId } = tokenResult.rows[0];
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, userId]);
    await client.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1', [userId]);
    await client.query('COMMIT');
    res.json({ message: 'Password reset successfully. Sign in with your new password.' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
}
