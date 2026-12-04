import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export function isSmtpConfigured() {
  return Boolean(env.smtpHost && env.smtpFrom);
}

export async function sendPasswordResetEmail({ to, fullName, resetUrl }) {
  if (!isSmtpConfigured()) throw new Error('SMTP is not configured for password reset email delivery');
  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    ...(env.smtpUser ? { auth: { user: env.smtpUser, pass: env.smtpPassword } } : {}),
  });
  await transporter.sendMail({
    from: env.smtpFrom,
    to,
    subject: 'Reset your FasalSync password',
    text: `Hello ${fullName || 'there'},\n\nUse this secure link to reset your FasalSync password. It expires in 30 minutes.\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
  });
}
