import { env } from "../env";
import { GetAuthenticationMethodOutputSchema } from "./model";

class UserService {
  /**
   * Advertise which third-party auth providers are configured. The actual
   * sign-in flow is initiated separately via `auth.startGoogleSignIn` so a
   * CSRF `state` nonce can be issued — this method intentionally does NOT
   * return an authorization URL.
   */
  public async getAuthenticationMethods(): Promise<
    ReadonlyArray<GetAuthenticationMethodOutputSchema>
  > {
    const supportedAuthenticationProviders: GetAuthenticationMethodOutputSchema[] = [];

    const isGoogleConfigured = !!(env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET);

    if (isGoogleConfigured) {
      supportedAuthenticationProviders.push({
        provider: "GOOGLE_OAUTH",
        displayName: "Google",
        displayText: "Sign in with Google",
      });
    }

    return supportedAuthenticationProviders;
  }
}

export default UserService;
