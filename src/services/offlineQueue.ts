import type { OfflineQueueItem, Transaction, Account, Category, Budget } from '../types/finance';

const QUEUE_KEY = 'mmm_offline_queue';
const CACHE_PREFIX = 'mmm_cache_';

export function getOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(queue: OfflineQueueItem[]): void {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export function enqueueOfflineAction(item: OfflineQueueItem): OfflineQueueItem[] {
  const queue = getOfflineQueue();
  // Prevent duplicate client_id entries
  const filtered = queue.filter((q) => q.client_id !== item.client_id || q.action !== item.action);
  const next = [...filtered, item];
  saveOfflineQueue(next);
  return next;
}

export function removeOfflineQueueItem(clientId: string): OfflineQueueItem[] {
  const queue = getOfflineQueue().filter((q) => q.client_id !== clientId);
  saveOfflineQueue(queue);
  return queue;
}

export function cacheData<T>(key: string, data: T): void {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export function getCachedData<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function clearUserCache(): void {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith(CACHE_PREFIX) || k === QUEUE_KEY);
  keys.forEach((k) => localStorage.removeItem(k));
}

export type CachedFinanceState = {
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  budgets: Budget[];
};
