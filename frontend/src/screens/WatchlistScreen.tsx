import React, { useMemo, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, RefreshControl, FlatList } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { API_URL, getJSON, postJSON, deleteJSON, PriceTick } from '@/api/client';
import { useStockSSE } from '@/hooks/useStockSSE';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { usePortfolioPrefetch } from '@/hooks/usePortfolioPrefetch';
import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
import { enqueue } from '@/utils/offlineQueue';

type WatchlistResponse = { symbols: string[] };

export default function WatchlistScreen({ navigation }: any) {
  useOfflineSync();
  usePortfolioPrefetch();
  const net = useNetInfo();
  const queryClient = useQueryClient();
  const { data: wl, refetch, isFetching } = useQuery<WatchlistResponse>({
    queryKey: ['watchlist'],
    queryFn: () => getJSON('/watchlist'),
    staleTime: 10_000,
    cacheTime: 60_000,
  });

  const symbols = wl?.symbols ?? [];
  const { ticks, state } = useStockSSE(symbols);

  const merged = useMemo(() => {
    const bySym = new Map<string, PriceTick>();
    for (const t of ticks) bySym.set(t.symbol, t);
    return symbols.map((s) => bySym.get(s) || { symbol: s, price: NaN, version: 0, lastUpdate: 0 });
  }, [symbols.join(','), ticks]);

  const onRefresh = useCallback(() => {
    refetch();
    // Invalidate related cached queries
    queryClient.invalidateQueries({ queryKey: ['history'] });
  }, [refetch]);

  const optimisticAdd = async () => {
    const newSymbol = 'NVDA';
    // optimistic update
    queryClient.setQueryData(['watchlist'], (old: WatchlistResponse | undefined) => ({
      symbols: Array.from(new Set([...(old?.symbols ?? []), newSymbol])),
    }));
    const state = await NetInfo.fetch();
    if (!state.isConnected) {
      await enqueue({ id: Date.now().toString(), type: 'add', symbol: newSymbol });
      return; // rely on offline sync to replay later
    }
    try {
      await postJSON('/watchlist', { symbol: newSymbol });
      queryClient.invalidateQueries({ queryKey: ['watchlist'] });
    } catch {
      // rollback
      queryClient.invalidateQueries({ queryKey: ['watchlist'] });
    }
  };

  const optimisticRemove = async (symbol: string) => {
    queryClient.setQueryData(['watchlist'], (old: WatchlistResponse | undefined) => ({
      symbols: (old?.symbols ?? []).filter((s) => s !== symbol),
    }));
    const state = await NetInfo.fetch();
    if (!state.isConnected) {
      await enqueue({ id: Date.now().toString(), type: 'remove', symbol });
      return;
    }
    try {
      await deleteJSON(`/watchlist/${symbol}`);
      queryClient.invalidateQueries({ queryKey: ['watchlist'] });
    } catch {
      queryClient.invalidateQueries({ queryKey: ['watchlist'] });
    }
  };

  const renderItem = ({ item }: { item: PriceTick }) => (
    <WatchlistRow
      item={item}
      onPressDetail={() => navigation.navigate('StockDetail', { symbol: item.symbol })}
      onPressOrderBook={() => navigation.navigate('OrderBook', { symbol: item.symbol })}
      onRemove={() => optimisticRemove(item.symbol)}
    />
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Watchlist</Text>
        <Text style={styles.state}>SSE: {state} {net.isConnected === false ? '(offline)' : ''}</Text>
        <TouchableOpacity onPress={() => queryClient.clear()}><Text style={styles.link}>Clear Cache</Text></TouchableOpacity>
        <TouchableOpacity onPress={optimisticAdd}><Text style={styles.link}>Add NVDA</Text></TouchableOpacity>
      </View>
      <FlatList
        data={merged}
        keyExtractor={(i) => i.symbol}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={onRefresh} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 40 },
  header: { paddingHorizontal: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 20, fontWeight: '600' },
  state: { marginLeft: 'auto' },
  row: { flexDirection: 'row', padding: 12, borderBottomWidth: 1, borderColor: '#eee', alignItems: 'center' },
  symbol: { width: 70, fontWeight: '500' },
  price: { width: 80 },
  change: { width: 80 },
  link: { color: '#3366ff', marginLeft: 8 },
});

const WatchlistRow = React.memo(function WatchlistRow({ item, onPressDetail, onPressOrderBook, onRemove }: {
  item: PriceTick;
  onPressDetail: () => void;
  onPressOrderBook: () => void;
  onRemove: () => void;
}) {
  const queryClient = useQueryClient();
  const prev = queryClient.getQueryData<any>(['lastPrice', item.symbol]);
  const change = prev ? item.price - prev.price : 0;
  const pct = prev ? ((item.price - prev.price) / prev.price) * 100 : 0;
  const color = change >= 0 ? 'green' : 'red';
  queryClient.setQueryData(['lastPrice', item.symbol], item);
  return (
    <TouchableOpacity style={styles.row} onPress={onPressDetail}>
      <Text style={styles.symbol}>{item.symbol}</Text>
      <Text style={styles.price}>{isFinite(item.price) ? item.price.toFixed(2) : '—'}</Text>
      <Text style={[styles.change, { color }]}>{isFinite(pct) ? pct.toFixed(2) + '%' : ''}</Text>
      <TouchableOpacity onPress={onPressOrderBook}>
        <Text style={styles.link}>OrderBook</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onRemove}>
        <Text style={styles.link}>Remove</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
});