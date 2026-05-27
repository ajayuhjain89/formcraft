import type { EmailMessage } from "./index";

/**
 * Inline transactional templates. Kept here so the service layer never has
 * to know the HTML/text shape — callers pass a name + recipient + the
 * relevant URL, the renderer returns the EmailMessage. Add new templates by
 * extending the union below; the typed dispatch keeps the call sites honest.
 */

interface VerifyEmailContext {
  fullName: string;
  verifyUrl: string;
}
interface PasswordResetContext {
  fullName: string;
  resetUrl: string;
}
interface OtpCodeContext {
  /** 6-digit OTP. Rendered prominently so users can read it from notifications. */
  code: string;
  /** Minutes until the code expires; surfaced so users know to act quickly. */
  expiresInMinutes: number;
}

export function renderVerifyEmail(to: string, ctx: VerifyEmailContext): EmailMessage {
  const subject = "Confirm your email — Formcraft";
  const text = `Hi ${ctx.fullName || "there"},

Welcome to Formcraft. Please confirm this email address so we can keep your account secure:

${ctx.verifyUrl}

The link expires in 24 hours. If you didn't sign up, you can safely ignore this message.

— Formcraft`;
  const html = `<p>Hi ${escapeHtml(ctx.fullName || "there")},</p>
<p>Welcome to Formcraft. Please confirm this email address so we can keep your account secure:</p>
<p><a href="${escapeHtml(ctx.verifyUrl)}">${escapeHtml(ctx.verifyUrl)}</a></p>
<p>The link expires in 24 hours. If you didn't sign up, you can safely ignore this message.</p>
<p>— Formcraft</p>`;
  return { to, subject, text, html };
}

export function renderOtpCodeEmail(to: string, ctx: OtpCodeContext): EmailMessage {
  const subject = `Your Formcraft sign-in code: ${ctx.code}`;
  const text = `Your Formcraft sign-in code is:

    ${ctx.code}

This code expires in ${ctx.expiresInMinutes} minutes. If you didn't try to sign in, you can ignore this email.

— Formcraft`;
  const html = `<p>Your Formcraft sign-in code is:</p>
<p style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 28px; letter-spacing: 0.18em; font-weight: 600;">${escapeHtml(ctx.code)}</p>
<p>This code expires in ${ctx.expiresInMinutes} minutes. If you didn't try to sign in, you can ignore this email.</p>
<p>— Formcraft</p>`;
  return { to, subject, text, html };
}

export function renderPasswordResetEmail(to: string, ctx: PasswordResetContext): EmailMessage {
  const subject = "Reset your Formcraft password";
  const text = `Hi ${ctx.fullName || "there"},

We received a request to reset your password. Click the link below to choose a new one:

${ctx.resetUrl}

The link expires in 1 hour. If you didn't request this, you can safely ignore this email — your password won't change.

— Formcraft`;
  const html = `<p>Hi ${escapeHtml(ctx.fullName || "there")},</p>
<p>We received a request to reset your password. Click the link below to choose a new one:</p>
<p><a href="${escapeHtml(ctx.resetUrl)}">${escapeHtml(ctx.resetUrl)}</a></p>
<p>The link expires in 1 hour. If you didn't request this, you can safely ignore this email — your password won't change.</p>
<p>— Formcraft</p>`;
  return { to, subject, text, html };
}

/** Minimal HTML escape — these emails never include arbitrary user-supplied markup. */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
