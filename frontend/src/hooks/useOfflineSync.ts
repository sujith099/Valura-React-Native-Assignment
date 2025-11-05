import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';
import { dequeueAll } from '@/utils/offlineQueue';
import { postJSON, deleteJSON } from '@/api/client';

export function useOfflineSync() {
  useEffect(() => {
    const sub = NetInfo.addEventListener(async (state) => {
      if (state.isConnected) {
        const ops = await dequeueAll();
        for (const op of ops) {
          try {
            if (op.type === 'add') await postJSON('/watchlist', { symbol: op.symbol });
            else await deleteJSON(`/watchlist/${op.symbol}`);
          } catch {}
        }
      }
    });
    return () => sub && sub();
  }, []);
}