import React, { useMemo, useState } from 'react';
import { Wallet, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { calculateAccountBalances } from '../utils/calculations';
import { formatCurrency } from '../utils/formatters';
import type { AccountType } from '../types/finance';

export function AccountsPage() {
  const { accounts, transactions, addAccount, deleteAccount } = useFinance();
  const { profile } = useAuth();
  const currency = profile?.currency ?? 'INR';

  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [initialBalance, setInitialBalance] = useState('0');
  const [submitting, setSubmitting] = useState(false);

  const accountSummaries = useMemo(
    () => calculateAccountBalances(accounts, transactions),
    [accounts, transactions]
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await addAccount({
        name: name.trim(),
        type,
        initial_balance: Number(initialBalance) || 0,
        is_default: false,
      });
      setName('');
      setInitialBalance('0');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Accounts & Payment Methods</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track balances and transaction totals across Cash, Bank, UPI, and Cards. Transfers do not affect income or expenses.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Account name (e.g. HDFC Savings)"
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as AccountType)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
        >
          <option value="bank">Bank Account</option>
          <option value="upi">UPI</option>
          <option value="cash">Cash</option>
          <option value="debit_card">Debit Card</option>
          <option value="credit_card">Credit Card</option>
          <option value="other">Other</option>
        </select>
        <input
          type="number"
          step="0.01"
          value={initialBalance}
          onChange={(e) => setInitialBalance(e.target.value)}
          placeholder="Opening balance"
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
        />
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Method
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {accountSummaries.map((acc) => (
          <div
            key={acc.id}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">{acc.name}</h3>
                  <p className="text-xs text-slate-500 capitalize">{acc.type.replace('_', ' ')}</p>
                </div>
              </div>
              {!acc.is_default && (
                <button
                  type="button"
                  onClick={() => deleteAccount(acc.id)}
                  aria-label="Delete account"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <p className="text-xl font-bold">{formatCurrency(acc.currentBalance, currency)}</p>

            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-emerald-600 dark:text-emerald-400">
                +{formatCurrency(acc.incomeTotal, currency)}
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                -{formatCurrency(acc.expenseTotal, currency)}
              </span>
              <span className="text-slate-500">{acc.transactionCount} txns</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
