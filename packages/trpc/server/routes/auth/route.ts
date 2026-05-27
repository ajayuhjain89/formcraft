import { randomBytes, timingSafeEqual } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { logger } from "@repo/logger";
import { env as servicesEnv } from "@repo/services/env";
import { z } from "../../schema";
import { authService, emailService, sessionService, userService } from "../../services";
import {
  registerInputSchema,
  loginInputSchema,
  sessionUserSchema,
  toSessionUser,
} from "@repo/services/auth/model";
import { getAuthenticationMethodOutputSchema } from "@repo/services/user/model";
import {
  googleOAuth2Client,
  googleClientId,
  isGoogleOAuthConfigured,
} from "@repo/services/clients/google-oauth";
import {
  renderVerifyEmail,
  renderPasswordResetEmail,
  renderOtpCodeEmail,
} from "@repo/services/email/templates";
import { publicProcedure, protectedProcedure, router, rateLimit } from "../../trpc";
import { generatePath } from "../../utils/path-generator";

/**
 * Constant-time string equality. Returns false on length mismatch (which
 * itself is fine to reveal — it's the contents we need to compare safely).
 */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** Resolve the public app origin used to build user-visible links in emails. */
function publicAppUrl(): string {
  return servicesEnv.PUBLIC_APP_URL ?? "http://localhost:3000";
}

const TAGS = ["Authentication"];
const getPath = generatePath("/authentication");

export const authRouter = router({
  /**
   * Stage a sign-up. Validates the form, stores a `pending_registrations` row
   * with the password hash + OTP code hash, and emails the user a 6-digit
   * code. The actual `users` row is created on `verifyRegistration` after the
   * user proves access to the inbox by entering the matching code.
   */
  requestRegistration: publicProcedure
    .use(rateLimit({ name: "register_request", limit: 10, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/register/request"), tags: TAGS } })
    .input(registerInputSchema)
    .output(z.object({ sent: z.boolean(), email: z.string() }))
    .mutation(async ({ input }) => {
      const { code, email } = await authService.createPendingRegistration(input);
      try {
        await emailService.send(
          renderOtpCodeEmail(email, { code, expiresInMinutes: 10 }),
        );
      } catch (err) {
        logger.warn("register_otp_send_failed", {
          email,
          err_message: err instanceof Error ? err.message : String(err),
        });
      }
      return { sent: true, email };
    }),

  /**
   * Complete a sign-up by verifying the emailed code. Creates the user record
   * from the staged data and starts a session. The user's email is marked
   * verified by definition — they just proved access to it.
   */
  verifyRegistration: publicProcedure
    .use(rateLimit({ name: "register_verify", limit: 10, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/register/verify"), tags: TAGS } })
    .input(
      z.object({
        email: z.email(),
        code: z.string().length(6, "Codes are 6 digits.").regex(/^\d{6}$/),
      }),
    )
    .output(sessionUserSchema)
    .mutation(async ({ input, ctx }) => {
      const user = await authService.verifyPendingRegistration(input);
      const session = await sessionService.create(user.id, {
        userAgent: ctx.userAgent,
        ipHash: ctx.ipHash,
      });
      ctx.setSession(session.token, session.expiresAt);
      return toSessionUser(user);
    }),

  login: publicProcedure
    .use(rateLimit({ name: "login", limit: 10, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/login"), tags: TAGS } })
    .input(loginInputSchema)
    .output(sessionUserSchema)
    .mutation(async ({ input, ctx }) => {
      const user = await authService.login(input);
      if (!user) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password." });
      }
      const session = await sessionService.create(user.id, {
        userAgent: ctx.userAgent,
        ipHash: ctx.ipHash,
      });
      ctx.setSession(session.token, session.expiresAt);
      return toSessionUser(user);
    }),

  /**
   * Re-issue a verification email for the signed-in user. Rate-limited so
   * an attacker can't spam someone's inbox. No-op when the user is already
   * verified.
   */
  requestEmailVerification: protectedProcedure
    .use(rateLimit({ name: "verify_request", limit: 3, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/verify-email/request"), tags: TAGS } })
    // No input. `.input(z.undefined())` was rejected by zod when the tRPC v11
    // client sends `{}` as the body of a no-arg mutation; the safe encoding is
    // to declare no input schema at all.
    .input(z.object({}).optional())
    .output(z.object({ sent: z.boolean() }))
    .mutation(async ({ ctx }) => {
      const fresh = await authService.findById(ctx.user.id);
      if (!fresh) throw new TRPCError({ code: "NOT_FOUND", message: "Account not found." });
      if (fresh.emailVerified) return { sent: false };
      const token = await authService.createEmailVerificationToken(fresh.id, fresh.email);
      const verifyUrl = `${publicAppUrl()}/verify-email/${encodeURIComponent(token)}`;
      await emailService.send(
        renderVerifyEmail(fresh.email, { fullName: fresh.fullName, verifyUrl }),
      );
      return { sent: true };
    }),

  /**
   * Consume a verification token. Public — the link is the credential.
   * Rate-limited per IP so brute-forcing the (very large) token space is
   * still useless even if a regex of length-based exhaustion were tried.
   */
  verifyEmail: publicProcedure
    .use(rateLimit({ name: "verify_consume", limit: 20, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/verify-email/consume"), tags: TAGS } })
    .input(z.object({ token: z.string().min(1) }))
    .output(sessionUserSchema)
    .mutation(async ({ input }) => {
      const user = await authService.consumeEmailVerificationToken(input.token);
      return toSessionUser(user);
    }),

  /**
   * Begin a password reset. Always responds with `{ sent: true }` regardless
   * of whether the email is registered — enumeration defense. Rate-limited
   * per IP; per-email throttling would also help but requires a store hook.
   */
  requestPasswordReset: publicProcedure
    .use(rateLimit({ name: "pwreset_request", limit: 5, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/password-reset/request"), tags: TAGS } })
    .input(z.object({ email: z.email() }))
    .output(z.object({ sent: z.boolean() }))
    .mutation(async ({ input }) => {
      const result = await authService.createPasswordResetToken(input.email);
      if (result) {
        const resetUrl = `${publicAppUrl()}/reset-password/${encodeURIComponent(result.token)}`;
        try {
          await emailService.send(
            renderPasswordResetEmail(result.user.email, {
              fullName: result.user.fullName,
              resetUrl,
            }),
          );
        } catch (err) {
          logger.warn("reset_email_send_failed", {
            user_id: result.user.id,
            err_message: err instanceof Error ? err.message : String(err),
          });
        }
      }
      return { sent: true };
    }),

  /**
   * Complete a password reset with a valid token. On success the user is
   * signed in so they can resume work immediately; all of their prior
   * sessions are revoked first so a thief who already had a cookie loses
   * access at the same moment the password changes.
   */
  resetPassword: publicProcedure
    .use(rateLimit({ name: "pwreset_consume", limit: 20, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/password-reset/consume"), tags: TAGS } })
    .input(z.object({ token: z.string().min(1), password: z.string().min(8) }))
    .output(sessionUserSchema)
    .mutation(async ({ input, ctx }) => {
      const user = await authService.consumePasswordResetToken(input.token, input.password);
      await sessionService.revokeAllForUser(user.id);
      const session = await sessionService.create(user.id, {
        userAgent: ctx.userAgent,
        ipHash: ctx.ipHash,
      });
      ctx.setSession(session.token, session.expiresAt);
      return toSessionUser(user);
    }),

  logout: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/logout"), tags: TAGS } })
    .input(z.object({}).optional())
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx }) => {
      if (ctx.sessionToken) await sessionService.revoke(ctx.sessionToken);
      ctx.clearSession();
      return { success: true };
    }),

  /**
   * List every active session for the signed-in user. The Settings page
   * renders this as a "Active devices" panel; the `current` flag lets the UI
   * disable the destructive action on the active row.
   */
  listSessions: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/sessions"), tags: TAGS, protect: true } })
    .input(z.undefined())
    .output(
      z.array(
        z.object({
          id: z.uuid(),
          userAgent: z.string().nullable(),
          ipHash: z.string().nullable(),
          createdAt: z.string(),
          lastUsedAt: z.string(),
          expiresAt: z.string(),
          current: z.boolean(),
        }),
      ),
    )
    .query(async ({ ctx }) => {
      const rows = await sessionService.listForUser(ctx.user.id, ctx.sessionToken);
      return rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        lastUsedAt: r.lastUsedAt.toISOString(),
        expiresAt: r.expiresAt.toISOString(),
      }));
    }),

  /**
   * Revoke a specific session by id (any device). The WHERE clause is the
   * authorization — a caller can only revoke sessions belonging to their
   * own user record.
   */
  revokeSession: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/sessions/revoke"), tags: TAGS, protect: true } })
    .input(z.object({ sessionId: z.uuid() }))
    .output(z.object({ revoked: z.boolean() }))
    .mutation(({ input, ctx }) => sessionService.revokeById(ctx.user.id, input.sessionId)),

  /**
   * Sign out everywhere except the caller's own session. Useful when a user
   * suspects their account is compromised; keeps the current device alive so
   * they can change their password next without bouncing through login.
   */
  revokeOtherSessions: protectedProcedure
    .meta({
      openapi: { method: "POST", path: getPath("/sessions/revoke-others"), tags: TAGS, protect: true },
    })
    .input(z.object({}).optional())
    .output(z.object({ revoked: z.number() }))
    .mutation(({ ctx }) => {
      if (!ctx.sessionToken) {
        return { revoked: 0 };
      }
      return sessionService.revokeAllForUserExcept(ctx.user.id, ctx.sessionToken);
    }),

  me: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath("/me"), tags: TAGS } })
    .input(z.undefined())
    .output(sessionUserSchema.nullable())
    .query(({ ctx }) => ctx.user),

  getSupportedAuthenticationProviders: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath("/supported-providers"), tags: TAGS } })
    .input(z.undefined())
    .output(z.readonly(z.array(getAuthenticationMethodOutputSchema)))
    .query(async () => {
      return userService.getAuthenticationMethods();
    }),

  /**
   * Begin a Google OAuth flow. Generates a cryptographically-random state,
   * stores it in a short-lived httpOnly cookie, and returns the authorization
   * URL with `state` embedded. The frontend must redirect the user to this
   * URL — direct calls to `googleCallback` without a prior `startGoogleSignIn`
   * cookie will fail.
   */
  startGoogleSignIn: publicProcedure
    .meta({ openapi: { method: "POST", path: getPath("/google/start"), tags: TAGS } })
    .input(z.object({}).optional())
    .output(z.object({ authUrl: z.string() }))
    .mutation(({ ctx }) => {
      if (!isGoogleOAuthConfigured) {
        throw new TRPCError({
          code: "NOT_IMPLEMENTED",
          message: "Google sign-in is not configured on this server.",
        });
      }
      const state = randomBytes(24).toString("base64url");
      ctx.setOauthState(state);
      const authUrl = googleOAuth2Client.generateAuthUrl({
        access_type: "offline",
        prompt: "consent",
        scope: ["openid", "email", "profile"],
        state,
      });
      return { authUrl };
    }),

  googleCallback: publicProcedure
    .use(rateLimit({ name: "google_callback", limit: 30, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/google/callback"), tags: TAGS } })
    .input(z.object({ code: z.string().min(1), state: z.string().min(1) }))
    .output(sessionUserSchema)
    .mutation(async ({ input, ctx }) => {
      if (!isGoogleOAuthConfigured) {
        throw new TRPCError({
          code: "NOT_IMPLEMENTED",
          message: "Google sign-in is not configured on this server.",
        });
      }
      // CSRF defense — the `state` returned by Google MUST equal the value we
      // stored on the cookie when the user clicked "Sign in with Google".
      // Without this check, an attacker can replay a captured auth code into
      // a victim's browser and link/use accounts. The cookie is single-use:
      // we clear it before doing any work, success or failure.
      const stored = ctx.oauthState;
      ctx.clearOauthState();
      if (!stored || !safeEqual(stored, input.state)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "OAuth state mismatch. Restart the sign-in flow.",
        });
      }

      const { tokens } = await googleOAuth2Client.getToken(input.code);
      if (!tokens.id_token) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Google sign-in failed." });
      }
      const ticket = await googleOAuth2Client.verifyIdToken({
        idToken: tokens.id_token,
        audience: googleClientId,
      });
      const payload = ticket.getPayload();
      if (!payload?.email) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Google account has no email." });
      }
      const user = await authService.upsertGoogleUser({
        email: payload.email,
        fullName: payload.name ?? payload.email,
        providerAccountId: payload.sub,
        profileImageUrl: payload.picture ?? null,
      });
      const session = await sessionService.create(user.id, {
        userAgent: ctx.userAgent,
        ipHash: ctx.ipHash,
      });
      ctx.setSession(session.token, session.expiresAt);
      return toSessionUser(user);
    }),
});
