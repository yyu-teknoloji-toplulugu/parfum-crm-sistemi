
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: 'OWNER' | 'STAFF';
  lastLoginAt: string | null;
}

export interface AuthSession {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUser;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// Yalnızca bu üç endpoint access token gerektirmez.
const PUBLIC_AUTH_ENDPOINTS = new Set([
  '/api/auth/login',
  '/api/auth/refresh',
  '/api/auth/logout',
]);

// Access token yalnızca uygulama belleğinde tutulur.
let accessToken: string | null = null;
let refreshPromise: Promise<AuthSession | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}

async function refreshSession(): Promise<AuthSession | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/refresh`,
        {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
        },
      );

      if (!response.ok) {
        clearAccessToken();
        return null;
      }

      const session = (await response.json()) as AuthSession;

      setAccessToken(session.accessToken);

      return session;
    } catch {
      clearAccessToken();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface ApiRequestOptions extends RequestInit {
  params?: Record<string, string>;
  retryAuth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    params,
    headers,
    retryAuth = true,
    ...requestOptions
  } = options;

  const isPublicAuthEndpoint = PUBLIC_AUTH_ENDPOINTS.has(path);

  // Korumalı endpoint için token yoksa önce refresh dene.
  if (!isPublicAuthEndpoint && retryAuth && !accessToken) {
    const session = await refreshSession();

    if (!session) {
      throw new ApiError('Oturum açmanız gerekiyor.', 401);
    }
  }

  const url = new URL(`${API_BASE_URL}${path}`);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });
  }

  const requestHeaders = new Headers(headers);

  if (requestOptions.body && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  // /me dahil bütün korumalı endpointlere Bearer token gönder.
  if (accessToken && !isPublicAuthEndpoint) {
    requestHeaders.set('Authorization', `Bearer ${accessToken}`);
  }

  const response = await fetch(url.toString(), {
    ...requestOptions,
    credentials: 'include',
    cache: 'no-store',
    headers: requestHeaders,
  });

  // Access token geçersizse bir kez yenile ve isteği tekrarla.
  if (response.status === 401 && retryAuth && !isPublicAuthEndpoint) {
    const session = await refreshSession();

    if (session) {
      return apiRequest<T>(path, {
        ...options,
        retryAuth: false,
      });
    }

    clearAccessToken();

    throw new ApiError(
      'Oturumunuz sona erdi. Tekrar giriş yapın.',
      401,
    );
  }

  if (!response.ok) {
    const message =
      response.status === 401
        ? 'E-posta veya parola hatalı.'
        : response.status === 403
          ? 'Bu işlem için yetkiniz bulunmuyor.'
          : response.status === 429
            ? 'Çok fazla istek gönderildi. Lütfen daha sonra tekrar deneyin.'
            : 'İstek sırasında bir hata oluştu.';

    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const authApi = {
  async login(credentials: LoginCredentials): Promise<AuthSession> {
    const session = await apiRequest<AuthSession>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(credentials),
        retryAuth: false,
      },
    );

    setAccessToken(session.accessToken);

    return session;
  },

  async refresh(): Promise<AuthSession | null> {
    return refreshSession();
  },

  me: () => apiRequest<AuthUser>('/api/auth/me'),

  async logout(): Promise<void> {
    try {
      await apiRequest<void>('/api/auth/logout', {
        method: 'POST',
        retryAuth: false,
      });
    } finally {
      clearAccessToken();
    }
  },
};
