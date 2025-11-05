import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getJSON } from '@/api/client';

export default function StockDetailScreen({ route }: any) {
  const { symbol } = route.params as { symbol: string };
  const qc = useQueryClient();

  // Prefetch related stocks when viewing details
  useEffect(() => {
    const related = ['AAPL', 'MSFT', 'GOOG'];
    qc.prefetchQuery({ queryKey: ['batch', related.join(',')], queryFn: () => getJSON(`/batch/stocks`, { method: 'POST', body: JSON.stringify({ symbols: related }) }) });
  }, [symbol]);

  // Stale-while-revalidate for price history
  const { data, isFetching, isStale } = useQuery<{ symbol: string; history: { t: number; p: number }[] }>({
    queryKey: ['history', symbol],
    queryFn: () => getJSON(`/history/${symbol}`),
    staleTime: 10_000,
    refetchInterval: isMarketOpen() ? 15_000 : 60_000,
  });

  // Conflict detection: compare latest history price with last SSE tick stored in cache
  const conflict = useMemo(() => {
    const lastHistory = data?.history?.[data.history.length - 1]?.p;
    const lastTick = qc.getQueryData<any>(['lastPrice', symbol])?.price as number | undefined;
    if (typeof lastHistory === 'number' && typeof lastTick === 'number') {
      return Math.abs(lastHistory - lastTick) > 0.01; // small threshold
    }
    return false;
  }, [data?.history, qc, symbol]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{symbol} History</Text>
      {isStale && <Text style={styles.stale}>Data may be stale</Text>}
      {isFetching && <Text>Refreshing...</Text>}
      {conflict && (
        <View style={styles.conflictRow}>
          <Text style={styles.conflict}>Conflict detected with live data</Text>
          <TouchableOpacity onPress={() => qc.invalidateQueries({ queryKey: ['history', symbol] })}>
            <Text style={styles.resolve}>Resolve (Refresh)</Text>
          </TouchableOpacity>
        </View>
      )}
      {data?.history?.slice(-20).map((h) => (
        <Text key={h.t}>{new Date(h.t).toLocaleTimeString()} - {h.p.toFixed(2)}</Text>
      ))}
    </View>
  );
}

function isMarketOpen() {
  const d = new Date();
  const day = d.getDay(); // 0 Sun .. 6 Sat
  if (day === 0 || day === 6) return false;
  const hour = d.getHours();
  return hour >= 9 && hour <= 16;
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, paddingTop: 40 },
  title: { fontSize: 20, fontWeight: '600', marginBottom: 12 },
  stale: { color: '#b08000', marginBottom: 8 },
  conflictRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  conflict: { color: '#cc3300' },
  resolve: { color: '#3366ff' },
});