import { ofetch } from 'ofetch';

const CSRF_COOKIE = 'ob_csrf';

/**
 * The only session cookie that JavaScript can read. The API wants its value repeated in a header,
 * which a foreign site can't do. Its presence also tells us whether asking "who am I" makes sense.
 */
export function csrfToken(): string | null {
  const match = new RegExp(`(?:^|; )${CSRF_COOKIE}=([^;]*)`).exec(document.cookie);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export function mayHaveSession(): boolean {
  return csrfToken() !== null;
}

let renewal: Promise<boolean> | null = null;

/**
 * A dashboard sends several requests at once, and all of them fail when the access token expires.
 * They wait for the same renewal, because a refresh token may be used only once.
 */
export function renewSession(baseUrl: string): Promise<boolean> {
  renewal ??= requestRenewal(baseUrl).finally(() => {
    renewal = null;
  });
  return renewal;
}

async function requestRenewal(baseUrl: string): Promise<boolean> {
  const token = csrfToken();
  if (!token) return false;
  try {
    await ofetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      body: {},
      headers: { 'X-CSRF-Token': token },
      credentials: 'same-origin',
      retry: 0,
      timeout: 20_000,
    });
    return true;
  } catch {
    return false;
  }
}
