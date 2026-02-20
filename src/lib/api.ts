const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

type ApiOptions = RequestInit & { auth?: boolean };
type RetryOptions = {
  retries?: number;
  baseDelayMs?: number;
  shouldRetry?: (error: unknown) => boolean;
};

export class ApiError extends Error {
  status?: number;
  code: 'network' | 'http' | 'unknown';
  retryable: boolean;

  constructor(message: string, options?: { status?: number; code?: 'network' | 'http' | 'unknown'; retryable?: boolean }) {
    super(message);
    this.name = 'ApiError';
    this.status = options?.status;
    this.code = options?.code ?? 'unknown';
    this.retryable = options?.retryable ?? false;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isRetryableApiError(error: unknown) {
  return isApiError(error) ? error.retryable : false;
}

async function readErrorMessage(res: Response): Promise<string> {
  const raw = await res.text();
  if (!raw) return `Request failed: ${res.status}`;
  try {
    const parsed = JSON.parse(raw) as { message?: string };
    return parsed.message || raw;
  } catch {
    return raw;
  }
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetry<T>(operation: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const retries = options.retries ?? 1;
  const baseDelayMs = options.baseDelayMs ?? 500;
  const shouldRetry = options.shouldRetry ?? isRetryableApiError;

  let attempt = 0;
  let lastError: unknown;

  while (attempt <= retries) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === retries || !shouldRetry(error)) {
        break;
      }
      const delay = baseDelayMs * (attempt + 1);
      await sleep(delay);
      attempt += 1;
    }
  }

  throw lastError;
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (options.auth) {
    const token = sessionStorage.getItem('projectflow-token');
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown network error';
    throw new ApiError(`Cannot reach API at ${API_BASE}. ${message}`, {
      code: 'network',
      retryable: true,
    });
  }
  if (!res.ok) {
    throw new ApiError(await readErrorMessage(res), {
      status: res.status,
      code: 'http',
      retryable: res.status >= 500 || res.status === 408 || res.status === 429,
    });
  }
  if (res.status === 204) return {} as T;
  return res.json() as Promise<T>;
}

export async function apiUpload<T>(path: string, file: File): Promise<T> {
  const token = sessionStorage.getItem('projectflow-token');
  const form = new FormData();
  form.append('file', file);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown network error';
    throw new ApiError(`Cannot reach API at ${API_BASE}. ${message}`, {
      code: 'network',
      retryable: true,
    });
  }
  if (!res.ok) {
    throw new ApiError(await readErrorMessage(res), {
      status: res.status,
      code: 'http',
      retryable: res.status >= 500 || res.status === 408 || res.status === 429,
    });
  }
  return res.json() as Promise<T>;
}
