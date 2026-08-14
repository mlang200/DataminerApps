const JSON_API = `${window.location.protocol}//${window.location.host}/API/v1/Json.asmx`;

function redirectToAuth(): void {
  const target = location.pathname + location.search;
  location.replace('/auth/?url=' + encodeURIComponent(target));
}

export function getConnectionFromCookie(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)DMAConnection=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function jsonPost<T = unknown>(method: string, body: Record<string, unknown>): Promise<T | null> {
  const r = await fetch(`${JSON_API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  if (r.status === 401 || r.status === 403) {
    redirectToAuth();
    return null;
  }
  const json = await r.json();
  if (r.status === 500 && json?.ExceptionType?.includes('NoConnectionWebApiException')) {
    redirectToAuth();
    return null;
  }
  return json.d as T;
}

export async function bootstrapSession(): Promise<string | null> {
  const connection = getConnectionFromCookie();
  if (connection) {
    const ok = await jsonPost('IsConnectionAlive', { connection });
    if (ok !== null) {
      sessionStorage.removeItem('dm_auth_attempted');
      return connection;
    }
  }
  if (!sessionStorage.getItem('dm_auth_attempted')) {
    sessionStorage.setItem('dm_auth_attempted', '1');
    redirectToAuth();
  }
  return null;
}

export function signOut(): void {
  sessionStorage.removeItem('dm_auth_attempted');
  const target = location.pathname + location.search;
  location.replace('/auth/logout?url=' + encodeURIComponent(target));
}
