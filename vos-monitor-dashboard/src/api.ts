const JSON_API = `${window.location.protocol}//${window.location.host}/API/v1/Json.asmx`;

export function getAuthUrl(): string {
  const target = location.pathname + location.search;
  return '/auth/?url=' + encodeURIComponent(target);
}

export function getConnectionFromCookie(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)DMAConnection=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Low-level API call. Never redirects. Returns { data, noConnection }.
 */
async function apiCall<T = unknown>(method: string, body: Record<string, unknown>): Promise<{ data: T | null; noConnection: boolean }> {
  let r: Response;
  try {
    r = await fetch(`${JSON_API}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
    });
  } catch (e) {
    console.error(`[API] ${method} network error:`, e);
    return { data: null, noConnection: false };
  }

  if (r.status === 401 || r.status === 403) {
    console.warn(`[API] ${method} returned ${r.status}`);
    return { data: null, noConnection: true };
  }

  const contentType = r.headers.get('content-type') || '';
  if (!contentType.includes('application/json') && !contentType.includes('text/json')) {
    console.error(`[API] ${method} returned non-JSON (${r.status}):`, contentType);
    return { data: null, noConnection: false };
  }

  const json = await r.json();
  if (r.status === 500 && json?.ExceptionType?.includes('NoConnectionWebApiException')) {
    console.warn(`[API] ${method}: NoConnectionWebApiException — need to reconnect`);
    return { data: null, noConnection: true };
  }
  return { data: json.d as T, noConnection: false };
}

/**
 * Public API call with automatic re-auth on NoConnectionWebApiException.
 * If the connection is expired, redirects to the auth page once.
 */
export async function jsonPost<T = unknown>(method: string, body: Record<string, unknown>): Promise<T | null> {
  const result = await apiCall<T>(method, body);
  if (!result.noConnection) {
    return result.data;
  }

  // Connection expired — redirect to auth page to get a fresh connection
  // Only do this once per session to avoid loops
  if (!sessionStorage.getItem('dm_reauth_attempted')) {
    sessionStorage.setItem('dm_reauth_attempted', '1');
    console.log(`[API] Connection expired on ${method}. Redirecting to auth...`);
    const target = location.pathname + location.search;
    location.replace('/auth/?url=' + encodeURIComponent(target));
  }
  return null;
}

export async function bootstrapSession(): Promise<string | null> {
  // On DaaS, the auth page sets a DMAConnection cookie with a valid connection ID.
  // This connection expires after 5 minutes of inactivity.
  const cookieConnection = getConnectionFromCookie();
  if (cookieConnection) {
    console.log('[Auth] Found DMAConnection cookie:', cookieConnection);
    sessionStorage.setItem('dm_connection', cookieConnection);
    sessionStorage.removeItem('dm_reauth_attempted');
    return cookieConnection;
  }

  // No cookie found — user needs to authenticate
  console.error('[Auth] No DMAConnection cookie found. User needs to log in.');
  return null;
}

export function signOut(): void {
  sessionStorage.removeItem('dm_connection');
  const target = location.pathname + location.search;
  location.replace('/auth/logout?url=' + encodeURIComponent(target));
}
