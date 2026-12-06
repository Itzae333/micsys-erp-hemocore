import { useAuthStore } from '@/store/auth.store';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

function execFetch(method: Method, path: string, body?: unknown, token?: string) {
  return fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    credentials: 'include',
    ...(body && { body: JSON.stringify(body) }),
  });
}

export async function apiRequest<T>(
  method: Method,
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  const store = useAuthStore.getState();
  let resolvedToken = token ?? store.accessToken ?? undefined;

  let res = await execFetch(method, path, body, resolvedToken);

  // Auto-refresh: si el token expiró o no existe, intentar renovarlo con la cookie refresh_token
  if (res.status === 401 && !token) {
    const refreshRes = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });

    if (refreshRes.ok) {
      const { accessToken: newToken } = (await refreshRes.json()) as { accessToken: string };
      useAuthStore.getState().setAuth(newToken, useAuthStore.getState().user!);
      resolvedToken = newToken;
      res = await execFetch(method, path, body, resolvedToken);
    } else {
      // Refresh inválido o expirado → forzar logout
      useAuthStore.getState().clearAuth();
      if (typeof window !== 'undefined') {
        localStorage.removeItem('hemocore-auth');
        window.location.href = '/api/logout';
      }
      throw new Error('Sesión expirada. Por favor inicia sesión nuevamente.');
    }
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `Error ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function apiDownload(path: string, filename: string): Promise<void> {
  const store = useAuthStore.getState();
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${store.accessToken ?? ''}` },
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
