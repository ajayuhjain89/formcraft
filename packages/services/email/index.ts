import { logger } from "@repo/logger";
import { env } from "../env";

export interface EmailMessage {
  to: string;
  subject: string;
  /** Plain-text body. Always required — HTML clients can render the text part. */
  text: string;
  /** Optional HTML body. Providers that don't support multipart fall back to text. */
  html?: string;
}

/**
 * Transport abstraction so the rest of the codebase never knows which
 * provider is in play. Adding Postmark / SES / etc. is a matter of writing a
 * new class and updating `selectEmailProvider`.
 */
export interface EmailProvider {
  send(msg: EmailMessage): Promise<{ id?: string }>;
}

/**
 * Dev / no-provider fallback. Logs the email at `info` so verification and
 * reset links are easy to copy out of the dev terminal. NOT for production —
 * the warning at boot makes that explicit.
 */
class ConsoleEmailProvider implements EmailProvider {
  async send(msg: EmailMessage): Promise<{ id?: string }> {
    logger.info("email.outbound", {
      to: msg.to,
      subject: msg.subject,
      // Text body is logged so click-through links in dev mails are visible.
      // Don't log this in prod — switch providers.
      text: msg.text,
    });
    return { id: undefined };
  }
}

/**
 * Resend.com transport. Lazy-loads the SDK so the dep is optional — only
 * required when RESEND_API_KEY is set. If the SDK isn't installed but the
 * key is set, we throw a helpful error at first send rather than at boot.
 */
class ResendEmailProvider implements EmailProvider {
  private clientPromise: Promise<{
    emails: { send: (input: Record<string, unknown>) => Promise<{ data?: { id?: string } | null }> };
  }> | null = null;

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  private async client() {
    if (this.clientPromise) return this.clientPromise;
    this.clientPromise = (async () => {
      let ResendCtor: unknown;
      try {
        const moduleName = "resend";
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const mod: any = await import(/* webpackIgnore: true */ moduleName);
        ResendCtor = mod.Resend ?? mod.default ?? mod;
      } catch {
        throw new Error(
          "RESEND_API_KEY is set but the `resend` package is not installed. " +
            "Install it in the services workspace to enable transactional email.",
        );
      }
      const Ctor = ResendCtor as new (key: string) => {
        emails: {
          send: (input: Record<string, unknown>) => Promise<{ data?: { id?: string } | null }>;
        };
      };
      return new Ctor(this.apiKey);
    })();
    return this.clientPromise;
  }

  async send(msg: EmailMessage): Promise<{ id?: string }> {
    const c = await this.client();
    const result = await c.emails.send({
      from: this.from,
      to: msg.to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
    return { id: result.data?.id ?? undefined };
  }
}

function selectEmailProvider(): EmailProvider {
  if (env.RESEND_API_KEY) {
    return new ResendEmailProvider(env.RESEND_API_KEY, env.EMAIL_FROM ?? "Formcraft <hello@formcraft.dev>");
  }
  // Prod-like deployments without a provider are a configuration mistake.
  const nodeEnv = String(process.env.NODE_ENV ?? "");
  if (nodeEnv === "prod" || nodeEnv === "production") {
    // eslint-disable-next-line no-console
    console.warn(
      "[email] No email provider configured. Transactional mail will be logged to stdout only.",
    );
  }
  return new ConsoleEmailProvider();
}

export const emailProvider = selectEmailProvider();

class EmailService {
  /**
   * Send a transactional message. Throws on transport errors so callers can
   * surface a "please try again" UX. Caller is responsible for templating —
   * pre-rendered subject/text/html arrive here ready to send.
   */
  async send(msg: EmailMessage): Promise<{ id?: string }> {
    return emailProvider.send(msg);
  }
}

export default EmailService;
