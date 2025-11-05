import { useEffect, useRef, useState, useCallback } from 'react';
import { API_URL, PriceTick } from '@/api/client';
import { inflate } from 'pako';

type ConnState = 'connecting' | 'connected' | 'disconnected' | 'error';

function decodeBase64Gzip<T>(b64: string): T {
  // base64 decode -> gzip inflate -> utf8 -> JSON
  // @ts-ignore
  const binary = atob(b64);
  const input = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) input[i] = binary.charCodeAt(i);
  const out = inflate(input);
  const text = new TextDecoder('utf-8').decode(out);
  return JSON.parse(text);
}

export function useStockSSE(symbols: string[]) {
  const [state, setState] = useState<ConnState>('connecting');
  const [ticks, setTicks] = useState<PriceTick[]>([]);
  const esRef = useRef<EventSource | null>(null);
  const backoffRef = useRef<number>(500);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    setState('connecting');
    const url = `${API_URL}/sse/prices?symbols=${encodeURIComponent(symbols.join(','))}`;
    const es = new EventSource(url);
    esRef.current = es;

    es.addEventListener('open', () => {
      setState('connected');
      backoffRef.current = 500;
    });

    es.addEventListener('prices', (evt) => {
      try {
        const payload = decodeBase64Gzip<{ type: string; data: PriceTick[] }>(evt.data);
        if (payload?.data) {
          setTicks((prev) => {
            // structural sharing: update only changed symbols
            const bySym = new Map(prev.map((p) => [p.symbol, p]));
            for (const t of payload.data) {
              const old = bySym.get(t.symbol);
              if (!old || old.version !== t.version || old.price !== t.price) {
                bySym.set(t.symbol, t);
              }
            }
            return Array.from(bySym.values());
          });
        }
      } catch (e) {
        console.warn('SSE prices parse error', e);
      }
    });

    es.addEventListener('error', () => {
      setState('error');
      es.close();
      // reconnect with exponential backoff
      const wait = Math.min(8000, backoffRef.current * 2);
      backoffRef.current = wait;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(connect, wait);
    });
  }, [symbols.join(',')]);

  useEffect(() => {
    connect();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      esRef.current?.close();
      esRef.current = null;
      setState('disconnected');
    };
  }, [connect]);

  return { state, ticks };
}