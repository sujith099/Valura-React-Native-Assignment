import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FlashList, ListRenderItem } from '@shopify/flash-list';
import { API_URL, OrderBook } from '@/api/client';
import { inflate } from 'pako';

type BookRow = { p: number; q: number };

function decodeBase64Gzip<T>(b64: string): T {
  // @ts-ignore
  const binary = atob(b64);
  const input = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) input[i] = binary.charCodeAt(i);
  const out = inflate(input);
  const text = new TextDecoder('utf-8').decode(out);
  return JSON.parse(text);
}

export default function OrderBookScreen({ route }: any) {
  const { symbol } = route.params as { symbol: string };
  const [book, setBook] = useState<OrderBook | null>(null);
  const esRef = useRef<EventSource | null>(null);
  const lastUpdateRef = useRef<number>(0);

  useEffect(() => {
    const es = new EventSource(`${API_URL}/sse/orderbook/${symbol}`);
    esRef.current = es;
    es.addEventListener('orderbook', (evt) => {
      const now = Date.now();
      // throttle: ignore updates faster than 100ms
      if (now - lastUpdateRef.current < 100) return;
      lastUpdateRef.current = now;
      try {
        const payload = decodeBase64Gzip<{ type: string; symbol: string; data: OrderBook }>(evt.data);
        setBook((prev) => {
          if (!prev || prev.version !== payload.data.version) return payload.data;
          return prev;
        });
      } catch {}
    });
    es.addEventListener('error', () => {
      es.close();
    });
    return () => es.close();
  }, [symbol]);

  const renderAsks: ListRenderItem<BookRow> = ({ item }) => (
    <View style={[styles.row, { backgroundColor: '#ffecec' }]}> 
      <Text style={styles.price}>{item.p.toFixed(2)}</Text>
      <Text style={styles.qty}>{item.q}</Text>
    </View>
  );
  const renderBids: ListRenderItem<BookRow> = ({ item }) => (
    <View style={[styles.row, { backgroundColor: '#ecffec' }]}> 
      <Text style={styles.price}>{item.p.toFixed(2)}</Text>
      <Text style={styles.qty}>{item.q}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{symbol} Order Book</Text>
      <View style={styles.columns}>
        <View style={styles.col}>
          <Text style={styles.header}>Asks</Text>
          <FlashList data={book?.asks ?? []} renderItem={renderAsks} estimatedItemSize={30} />
        </View>
        <View style={styles.col}>
          <Text style={styles.header}>Bids</Text>
          <FlashList data={book?.bids ?? []} renderItem={renderBids} estimatedItemSize={30} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 12, paddingTop: 40 },
  title: { fontSize: 20, fontWeight: '600', marginBottom: 8 },
  columns: { flexDirection: 'row', gap: 12, flex: 1 },
  col: { flex: 1 },
  header: { fontWeight: '600', marginBottom: 6 },
  row: { flexDirection: 'row', paddingVertical: 4, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: '#eee' },
  price: { width: 100 },
  qty: { width: 60 },
});