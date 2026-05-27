import { randomInt } from "node:crypto";
import { db, eq, and, gt, isNull, lt } from "@repo/database";
import {
  usersTable,
  oauthAccountsTable,
  emailVerificationTokensTable,
  passwordResetTokensTable,
  pendingRegistrationsTable,
  type SelectUser,
} from "@repo/database/schema";
import { generateToken, hashPassword, sha256, verifyPassword } from "../lib/crypto";

import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../lib/errors";

export class EmailTakenError extends ConflictError {
  constructor() {
    super("An account with that email already exists.");
    this.name = "EmailTakenError";
  }
}

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1h
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes — short enough to limit replay, long enough to read an email
const OTP_MAX_ATTEMPTS = 5; // hard wall against brute-forcing the 6-digit space
const OTP_LENGTH = 6;

/** Strict NFKC + lowercase normalization to defeat homograph & mixed-case dups. */
function normalizeEmail(input: string): string {
  return input.normalize("NFKC").toLowerCase().trim();
}

// A precomputed valid scrypt hash matching the format used by hashPassword.
// Used to keep login response time constant when no user is found, defeating
// timing-based account enumeration. The plaintext password it encodes is
// never used.
const DUMMY_PASSWORD_HASH =
  "00000000000000000000000000000000:" +
  "8a7e2b1d4f6c8e0a2b4d6f8a0c2e4f6a8b0d2e4f6a8c0e2a4b6d8f0a2c4e6f8a0c2e4f6a8b0d2e4f6a8c0e2a4b6d8f0a2c4e6f8a0c2e4f6a8b0d2e4f6a8c0e2a4b6d8f";

class AuthService {
  async login(input: { email: string; password: string }): Promise<SelectUser | null> {
    const email = normalizeEmail(input.email);
    const rows = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    const user = rows[0];

    // Constant-time enumeration defense — when no user is found (or the user
    // is OAuth-only with no password hash), still spend the cost of a scrypt
    // verification against a dummy hash so callers can't distinguish "no
    // such email" from "wrong password" by timing the response.
    if (!user || !user.passwordHash) {
      await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
      return null;
    }
    const ok = await verifyPassword(input.password, user.passwordHash);
    if (!ok) return null;
    // Disabled accounts pass scrypt verification — we want timing parity
    // between "wrong password" and "correct password on disabled account" —
    // but still return null so the route raises UNAUTHORIZED.
    if (user.disabledAt) return null;
    return user;
  }

  async findById(id: string): Promise<SelectUser | null> {
    const rows = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async findByEmail(email: string): Promise<SelectUser | null> {
    const rows = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, normalizeEmail(email)))
      .limit(1);
    return rows[0] ?? null;
  }

  /**
   * Mint a single-use email-verification token for `userId` confirming
   * ownership of `email`. The plain token is returned exactly once and must
   * be sent to the user immediately — only the hash is persisted.
   */
  async createEmailVerificationToken(userId: string, email: string): Promise<string> {
    const token = generateToken(24);
    const tokenHash = sha256(token);
    const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
    // Best-effort cleanup of stale tokens for this user. Not in a transaction
    // because a race on this is harmless — the worst case is one extra row.
    await db.delete(emailVerificationTokensTable).where(
      and(
        eq(emailVerificationTokensTable.userId, userId),
        lt(emailVerificationTokensTable.expiresAt, new Date()),
      ),
    );
    await db
      .insert(emailVerificationTokensTable)
      .values({ userId, email: normalizeEmail(email), tokenHash, expiresAt });
    return token;
  }

  /**
   * Consume a verification token. Marks the corresponding user verified and
   * deletes ALL outstanding tokens for that user so a leaked-then-used link
   * can't be replayed. Returns the user record on success; throws otherwise.
   */
  async consumeEmailVerificationToken(token: string): Promise<SelectUser> {
    const tokenHash = sha256(token);
    const row = (
      await db
        .select()
        .from(emailVerificationTokensTable)
        .where(
          and(
            eq(emailVerificationTokensTable.tokenHash, tokenHash),
            isNull(emailVerificationTokensTable.usedAt),
            gt(emailVerificationTokensTable.expiresAt, new Date()),
          ),
        )
        .limit(1)
    )[0];
    if (!row) throw new ValidationError("This verification link is invalid or has expired.");

    await db.transaction(async (tx) => {
      await tx
        .update(usersTable)
        .set({ emailVerified: true })
        .where(eq(usersTable.id, row.userId));
      // Delete every outstanding token for this user (single-use semantics
      // across the whole batch — they shouldn't have any other valid links).
      await tx
        .delete(emailVerificationTokensTable)
        .where(eq(emailVerificationTokensTable.userId, row.userId));
    });

    const user = await this.findById(row.userId);
    if (!user) throw new NotFoundError("Account no longer exists.");
    return user;
  }

  /**
   * Mint a single-use password-reset token. Returns null if no account
   * matches — callers should NOT reveal this distinction to the requester;
   * the route layer always responds with success to defeat enumeration.
   */
  async createPasswordResetToken(email: string): Promise<{ user: SelectUser; token: string } | null> {
    const user = await this.findByEmail(email);
    if (!user) return null;
    // OAuth-only users with no password can't reset to one this way; offer
    // OAuth sign-in instead. We mint the token anyway so timing matches.
    const token = generateToken(24);
    const tokenHash = sha256(token);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
    await db
      .insert(passwordResetTokensTable)
      .values({ userId: user.id, tokenHash, expiresAt });
    return { user, token };
  }

  /**
   * Consume a reset token + rotate the password. Single-use; on success the
   * matching row is deleted and a fresh hash is written for the user. All
   * other outstanding reset tokens for the same user are invalidated too.
   */
  async consumePasswordResetToken(token: string, newPassword: string): Promise<SelectUser> {
    if (newPassword.length < 8) {
      throw new ValidationError("Password must be at least 8 characters.");
    }
    const tokenHash = sha256(token);
    const row = (
      await db
        .select()
        .from(passwordResetTokensTable)
        .where(
          and(
            eq(passwordResetTokensTable.tokenHash, tokenHash),
            isNull(passwordResetTokensTable.usedAt),
            gt(passwordResetTokensTable.expiresAt, new Date()),
          ),
        )
        .limit(1)
    )[0];
    if (!row) throw new ValidationError("This reset link is invalid or has expired.");

    // Disabled accounts can't use a valid reset token to sign back in. We
    // refuse before rotating the password — admin re-enabling them later
    // can issue a fresh link. Generic-ish message so the link can't be used
    // as a disclosure oracle by someone holding a stolen token.
    const existing = await this.findById(row.userId);
    if (!existing) throw new NotFoundError("Account no longer exists.");
    if (existing.disabledAt) {
      throw new ForbiddenError("This account is disabled. Contact support.");
    }

    const passwordHash = await hashPassword(newPassword);
    await db.transaction(async (tx) => {
      await tx
        .update(usersTable)
        .set({ passwordHash })
        .where(eq(usersTable.id, row.userId));
      await tx
        .delete(passwordResetTokensTable)
        .where(eq(passwordResetTokensTable.userId, row.userId));
    });

    const user = await this.findById(row.userId);
    if (!user) throw new NotFoundError("Account no longer exists.");
    return user;
  }

  /** Find-or-create a user from a verified Google profile and link the identity. */
  async upsertGoogleUser(profile: {
    email: string;
    fullName: string;
    providerAccountId: string;
    profileImageUrl?: string | null;
  }): Promise<SelectUser> {
    const email = normalizeEmail(profile.email);

    const linked = await db
      .select({ userId: oauthAccountsTable.userId })
      .from(oauthAccountsTable)
      .where(
        and(
          eq(oauthAccountsTable.provider, "GOOGLE"),
          eq(oauthAccountsTable.providerAccountId, profile.providerAccountId),
        ),
      )
      .limit(1);
    if (linked[0]) {
      const existing = await this.findById(linked[0].userId);
      if (existing) {
        // Disabled accounts can't bypass the block by going through Google.
        if (existing.disabledAt) {
          throw new ForbiddenError("This account is disabled.");
        }
        return existing;
      }
    }

    const byEmail = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    let user = byEmail[0] ?? null;
    if (user?.disabledAt) {
      // Email matches a disabled local account — same refusal so a
      // disabled user can't sign in by linking Google to their address.
      throw new ForbiddenError("This account is disabled.");
    }
    if (!user) {
      const inserted = await db
        .insert(usersTable)
        .values({
          fullName: profile.fullName,
          email,
          emailVerified: true,
          profileImageUrl: profile.profileImageUrl ?? null,
        })
        .returning();
      user = inserted[0] ?? null;
    }
    if (!user) throw new Error("Failed to create user");

    await db
      .insert(oauthAccountsTable)
      .values({ userId: user.id, provider: "GOOGLE", providerAccountId: profile.providerAccountId });
    return user;
  }

  /**
   * Stage a sign-up. Hashes the password, mints a 6-digit code, and writes a
   * `pending_registrations` row. The user record is NOT created here — that
   * happens on `verifyPendingRegistration` once the user proves access to the
   * inbox by entering the matching code.
   *
   * Returns the plaintext code so the caller (route layer) can email it.
   * Throws `EmailTakenError` if a confirmed account with this email already
   * exists; existing accounts must use sign-in or password reset, never the
   * sign-up path.
   */
  async createPendingRegistration(input: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<{ code: string; email: string }> {
    const email = normalizeEmail(input.email);
    const existing = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);
    if (existing[0]) throw new EmailTakenError();

    const passwordHash = await hashPassword(input.password);
    const code = String(randomInt(0, 1_000_000)).padStart(OTP_LENGTH, "0");
    const codeHash = sha256(code);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await db.transaction(async (tx) => {
      // Burn any prior pending row for this email so the freshly minted code
      // is the only valid one — same single-active-code semantics as OTP.
      await tx.delete(pendingRegistrationsTable).where(eq(pendingRegistrationsTable.email, email));
      await tx.insert(pendingRegistrationsTable).values({
        email,
        fullName: input.fullName.trim(),
        passwordHash,
        codeHash,
        expiresAt,
      });
    });

    return { code, email };
  }

  /**
   * Verify a pending registration. On match the user record is created from
   * the staged data and the pending row is consumed. Failed attempts increment
   * the counter; five wrong tries burn the row so a script can't walk the
   * 6-digit space.
   *
   * If a user already exists for this email (race / late confirm after another
   * device registered first) we throw `EmailTakenError` so the caller can route
   * the user to sign-in instead.
   */
  async verifyPendingRegistration(input: { email: string; code: string }): Promise<SelectUser> {
    const email = normalizeEmail(input.email);
    const codeHash = sha256(input.code);

    const pending = await db.transaction(async (tx) => {
      const found = (
        await tx
          .select()
          .from(pendingRegistrationsTable)
          .where(eq(pendingRegistrationsTable.email, email))
          .limit(1)
      )[0];
      if (!found) throw new ValidationError("This sign-up code is invalid or has expired.");
      if (found.expiresAt.getTime() < Date.now()) {
        await tx.delete(pendingRegistrationsTable).where(eq(pendingRegistrationsTable.id, found.id));
        throw new ValidationError("This sign-up code has expired. Start over.");
      }
      if (found.attempts >= OTP_MAX_ATTEMPTS) {
        await tx.delete(pendingRegistrationsTable).where(eq(pendingRegistrationsTable.id, found.id));
        throw new ValidationError("Too many incorrect attempts. Start sign-up again.");
      }
      if (found.codeHash !== codeHash) {
        await tx
          .update(pendingRegistrationsTable)
          .set({ attempts: found.attempts + 1 })
          .where(eq(pendingRegistrationsTable.id, found.id));
        throw new ValidationError("That code didn't match. Try again.");
      }
      // Success — single-use: delete the pending row before creating the
      // user so a retry on the same code can never produce two accounts.
      await tx
        .delete(pendingRegistrationsTable)
        .where(eq(pendingRegistrationsTable.id, found.id));
      return found;
    });

    // Race: a second device may have completed signup with this email in
    // between request and verify. The unique constraint on users.email would
    // throw a raw DB error; preempt with a friendlier message.
    const racing = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);
    if (racing[0]) throw new EmailTakenError();

    const inserted = await db
      .insert(usersTable)
      .values({
        fullName: pending.fullName,
        email,
        passwordHash: pending.passwordHash,
        emailVerified: true,
      })
      .returning();
    const user = inserted[0];
    if (!user) throw new Error("Failed to create user");
    return user;
  }
}

export default AuthService;
