export const API_URL = 'http://localhost:4000';

const inflight = new Map<string, Promise<any>>();

export async function getJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const key = `${init?.method || 'GET'}:${path}`;
  if (inflight.has(key)) return inflight.get(key)!;
  const promise = fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  }).then(async (res) => {
    if (res.status === 304) {
      // client may use existing cache on 304
      throw Object.assign(new Error('Not Modified'), { status: 304 });
    }
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `HTTP ${res.status}`);
    }
    return res.json();
  }).finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, promise);
  return promise;
}

export async function postJSON<T>(path: string, body: unknown): Promise<T> {
  return getJSON<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export async function deleteJSON<T>(path: string): Promise<T> {
  return getJSON<T>(path, { method: 'DELETE' });
}

export type PriceTick = { symbol: string; price: number; version: number; lastUpdate: number };
export type OrderBook = { bids: { p: number; q: number }[]; asks: { p: number; q: number }[]; version: number };