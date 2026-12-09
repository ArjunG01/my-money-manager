import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import type { Account, Budget, Category, Transaction } from '../types/finance';
import {
  cacheData,
  enqueueOfflineAction,
  getCachedData,
  getOfflineQueue,
  removeOfflineQueueItem,
} from '../services/offlineQueue';

interface FinanceContextValue {
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  budgets: Budget[];
  loading: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  refreshAll: () => Promise<void>;
  addTransaction: (
    tx: Omit<Transaction, 'id' | 'user_id' | 'created_at' | 'updated_at'>
  ) => Promise<{ error: string | null }>;
  updateTransaction: (
    id: string,
    updates: Partial<Transaction>
  ) => Promise<{ error: string | null }>;
  deleteTransaction: (id: string) => Promise<{ error: string | null }>;
  addAccount: (acc: Omit<Account, 'id' | 'user_id' | 'created_at'>) => Promise<{ error: string | null }>;
  deleteAccount: (id: string) => Promise<{ error: string | null }>;
  upsertBudget: (
    month: string,
    amount: number,
    categoryId: string | null,
    categoryName: string | null
  ) => Promise<{ error: string | null }>;
  deleteBudget: (id: string) => Promise<{ error: string | null }>;
  syncOfflineQueue: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    getCachedData<Transaction[]>('transactions', [])
  );
  const [categories, setCategories] = useState<Category[]>(() =>
    getCachedData<Category[]>('categories', [])
  );
  const [accounts, setAccounts] = useState<Account[]>(() =>
    getCachedData<Account[]>('accounts', [])
  );
  const [budgets, setBudgets] = useState<Budget[]>(() =>
    getCachedData<Budget[]>('budgets', [])
  );
  const [loading, setLoading] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => getOfflineQueue().length);

  const refreshAll = useCallback(async () => {
    if (!user || !navigator.onLine) return;
    setLoading(true);
    try {
      const [txRes, catRes, accRes, budRes] = await Promise.all([
        supabase
          .from('transactions')
          .select('*')
          .eq('user_id', user.id)
          .order('date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase.from('categories').select('*').eq('user_id', user.id).order('name'),
        supabase.from('accounts').select('*').eq('user_id', user.id).order('name'),
        supabase.from('budgets').select('*').eq('user_id', user.id),
      ]);

      if (txRes.data) {
        setTransactions(txRes.data as Transaction[]);
        cacheData('transactions', txRes.data);
      }
      if (catRes.data) {
        setCategories(catRes.data as Category[]);
        cacheData('categories', catRes.data);
      }
      if (accRes.data) {
        setAccounts(accRes.data as Account[]);
        cacheData('accounts', accRes.data);
      }
      if (budRes.data) {
        setBudgets(budRes.data as Budget[]);
        cacheData('budgets', budRes.data);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  const syncOfflineQueue = useCallback(async () => {
    if (!user || !navigator.onLine) return;
    const queue = getOfflineQueue();
    if (queue.length === 0) return;

    for (const item of queue) {
      if (item.action === 'create') {
        const { error } = await supabase.from('transactions').upsert(
          {
            ...item.payload,
            user_id: user.id,
            client_id: item.client_id,
          },
          { onConflict: 'user_id,client_id', ignoreDuplicates: true }
        );
        if (!error) {
          removeOfflineQueueItem(item.client_id);
        }
      } else if (item.action === 'delete' && item.payload.id) {
        const { error } = await supabase
          .from('transactions')
          .delete()
          .eq('id', item.payload.id)
          .eq('user_id', user.id);
        if (!error) {
          removeOfflineQueueItem(item.client_id);
        }
      }
    }

    setPendingSyncCount(getOfflineQueue().length);
    await refreshAll();
  }, [user, refreshAll]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncOfflineQueue]);

  useEffect(() => {
    if (user) {
      refreshAll();
    }
  }, [user, refreshAll]);

  const addTransaction = async (
    tx: Omit<Transaction, 'id' | 'user_id' | 'created_at' | 'updated_at'>
  ): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };

    const clientId = crypto.randomUUID();

    if (!navigator.onLine) {
      const offlineTx: Transaction = {
        ...tx,
        id: clientId,
        user_id: user.id,
        client_id: clientId,
        created_at: new Date().toISOString(),
        pending_sync: true,
      };
      const next = [offlineTx, ...transactions];
      setTransactions(next);
      cacheData('transactions', next);
      const q = enqueueOfflineAction({
        client_id: clientId,
        action: 'create',
        payload: { ...tx, client_id: clientId },
        created_at: new Date().toISOString(),
      });
      setPendingSyncCount(q.length);
      return { error: null };
    }

    const { data, error } = await supabase
      .from('transactions')
      .insert({ ...tx, user_id: user.id, client_id: clientId })
      .select()
      .single();

    if (error) return { error: error.message };
    if (data) {
      const next = [data as Transaction, ...transactions];
      setTransactions(next);
      cacheData('transactions', next);
    }
    return { error: null };
  };

  const updateTransaction = async (
    id: string,
    updates: Partial<Transaction>
  ): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };
    const { data, error } = await supabase
      .from('transactions')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) return { error: error.message };
    if (data) {
      const next = transactions.map((t) => (t.id === id ? (data as Transaction) : t));
      setTransactions(next);
      cacheData('transactions', next);
    }
    return { error: null };
  };

  const deleteTransaction = async (id: string): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };

    if (!navigator.onLine) {
      const next = transactions.filter((t) => t.id !== id);
      setTransactions(next);
      cacheData('transactions', next);
      const q = enqueueOfflineAction({
        client_id: id,
        action: 'delete',
        payload: { id },
        created_at: new Date().toISOString(),
      });
      setPendingSyncCount(q.length);
      return { error: null };
    }

    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) return { error: error.message };
    const next = transactions.filter((t) => t.id !== id);
    setTransactions(next);
    cacheData('transactions', next);
    return { error: null };
  };

  const addAccount = async (
    acc: Omit<Account, 'id' | 'user_id' | 'created_at'>
  ): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };
    const { data, error } = await supabase
      .from('accounts')
      .insert({ ...acc, user_id: user.id })
      .select()
      .single();

    if (error) return { error: error.message };
    if (data) {
      const next = [...accounts, data as Account];
      setAccounts(next);
      cacheData('accounts', next);
    }
    return { error: null };
  };

  const deleteAccount = async (id: string): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };
    const { error } = await supabase.from('accounts').delete().eq('id', id).eq('user_id', user.id);
    if (error) return { error: error.message };
    const next = accounts.filter((a) => a.id !== id);
    setAccounts(next);
    cacheData('accounts', next);
    return { error: null };
  };

  const upsertBudget = async (
    month: string,
    amount: number,
    categoryId: string | null,
    categoryName: string | null
  ): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };

    const existing = budgets.find(
      (b) => b.month === month && b.category_id === categoryId
    );

    if (existing) {
      const { data, error } = await supabase
        .from('budgets')
        .update({ amount, updated_at: new Date().toISOString() })
        .eq('id', existing.id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) return { error: error.message };
      if (data) {
        const next = budgets.map((b) => (b.id === existing.id ? (data as Budget) : b));
        setBudgets(next);
        cacheData('budgets', next);
      }
      return { error: null };
    }

    const { data, error } = await supabase
      .from('budgets')
      .insert({
        user_id: user.id,
        month,
        amount,
        category_id: categoryId,
        category_name: categoryName,
      })
      .select()
      .single();

    if (error) return { error: error.message };
    if (data) {
      const next = [...budgets, data as Budget];
      setBudgets(next);
      cacheData('budgets', next);
    }
    return { error: null };
  };

  const deleteBudget = async (id: string): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };
    const { error } = await supabase.from('budgets').delete().eq('id', id).eq('user_id', user.id);
    if (error) return { error: error.message };
    const next = budgets.filter((b) => b.id !== id);
    setBudgets(next);
    cacheData('budgets', next);
    return { error: null };
  };

  return (
    <FinanceContext.Provider
      value={{
        transactions,
        categories,
        accounts,
        budgets,
        loading,
        isOnline,
        pendingSyncCount,
        refreshAll,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addAccount,
        deleteAccount,
        upsertBudget,
        deleteBudget,
        syncOfflineQueue,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used within FinanceProvider');
  return ctx;
}
