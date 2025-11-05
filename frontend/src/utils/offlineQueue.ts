import AsyncStorage from '@react-native-async-storage/async-storage';

type Mutation = { id: string; type: 'add' | 'remove'; symbol: string };
const KEY = 'offline_mutations_v1';

export async function enqueue(m: Mutation) {
  const raw = await AsyncStorage.getItem(KEY);
  const list: Mutation[] = raw ? JSON.parse(raw) : [];
  list.push(m);
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
}

export async function dequeueAll(): Promise<Mutation[]> {
  const raw = await AsyncStorage.getItem(KEY);
  const list: Mutation[] = raw ? JSON.parse(raw) : [];
  await AsyncStorage.removeItem(KEY);
  return list;
}