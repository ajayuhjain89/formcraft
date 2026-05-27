import { z } from "zod";

/**
 * Advertises which third-party auth providers this server has configured.
 * Frontends should NOT use any URL returned here to initiate the flow —
 * call `auth.startGoogleSignIn` (or its equivalent for other providers)
 * instead so a CSRF `state` nonce is generated and bound to the browser.
 */
export const getAuthenticationMethodOutputSchema = z.object({
  provider: z.enum(["GOOGLE_OAUTH"]),
  displayName: z.string().optional(),
  displayText: z.string().optional(),
});
export type GetAuthenticationMethodOutputSchema = z.infer<
  typeof getAuthenticationMethodOutputSchema
>;
