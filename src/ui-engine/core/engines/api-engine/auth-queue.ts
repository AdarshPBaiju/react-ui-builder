import type { ApiContextProvider } from './types';

/**
 * Single-flight 401 token refresh lock + mid-form session recovery replay queue.
 * Prevents concurrent dashboard calls from triggering N duplicate refresh calls.
 */
export class AuthRefreshQueue {
  private activeRefresh: Promise<string | null> | null = null;
  private activeReAuth: Promise<boolean> | null = null;

  constructor(private context: ApiContextProvider) {}

  async handleUnauthorized(): Promise<{ recovered: boolean; newToken?: string | null }> {
    if (this.context.refreshToken) {
      if (!this.activeRefresh) {
        this.activeRefresh = Promise.resolve()
          .then(() => this.context.refreshToken!())
          .finally(() => {
            this.activeRefresh = null;
          });
      }
      try {
        const token = await this.activeRefresh;
        if (token) {
          return { recovered: true, newToken: token };
        }
      } catch {
        // Fall through to interactive session re-auth
      }
    }

    if (this.context.onSessionExpired) {
      if (!this.activeReAuth) {
        this.activeReAuth = Promise.resolve()
          .then(() => this.context.onSessionExpired!())
          .finally(() => {
            this.activeReAuth = null;
          });
      }
      const ok = await this.activeReAuth;
      if (ok) {
        const token = (await this.context.getAccessToken?.()) ?? null;
        return { recovered: true, newToken: token };
      }
    }

    return { recovered: false };
  }
}
