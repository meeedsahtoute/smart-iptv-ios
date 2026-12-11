import { Capacitor, CapacitorHttp } from '@capacitor/core';

export interface HttpOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 20000;

function parseResponseData<T>(data: unknown): T {
  if (typeof data === 'string') {
    return JSON.parse(data) as T;
  }
  return data as T;
}

export async function httpGetJson<T>(url: string, options?: HttpOptions): Promise<T> {
  const headers = {
    Accept: 'application/json, text/plain, */*',
    ...options?.headers,
  };
  const timeout = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url,
      headers,
      connectTimeout: timeout,
      readTimeout: timeout,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status} while requesting ${url}`);
    }
    return parseResponseData<T>(res.data);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} (${res.statusText})`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function httpGetText(url: string, options?: HttpOptions): Promise<string> {
  const headers = {
    Accept: 'text/plain, application/x-mpegURL, application/vnd.apple.mpegurl, */*',
    ...options?.headers,
  };
  const timeout = options?.timeoutMs ?? 30000;

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url,
      headers,
      responseType: 'text',
      connectTimeout: timeout,
      readTimeout: timeout,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status} while downloading playlist`);
    }
    return typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} (${res.statusText})`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function httpPostJson<T>(
  url: string,
  body: Record<string, unknown>,
  options?: HttpOptions
): Promise<T> {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/plain, */*',
    ...options?.headers,
  };
  const timeout = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.post({
      url,
      headers,
      data: body,
      connectTimeout: timeout,
      readTimeout: timeout,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status}`);
    }
    return parseResponseData<T>(res.data);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} (${res.statusText})`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
