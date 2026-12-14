import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { calculateBudgetUsage } from '../utils/calculations';
import { formatCurrency, getCurrentMonthIST } from '../utils/formatters';
import { DEFAULT_EXPENSE_CATEGORIES } from '../types/finance';

export function BudgetsPage() {
  const { budgets, transactions, categories, upsertBudget, deleteBudget } = useFinance();
  const { profile } = useAuth();
  const currency = profile?.currency ?? 'INR';

  const [month, setMonth] = useState(getCurrentMonthIST());
  const [selectedCategory, setSelectedCategory] = useState<string>('OVERALL');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const expenseCategories = useMemo(() => {
    const dbCats = categories.filter((c) => c.type === 'expense');
    return dbCats.length > 0
      ? dbCats.map((c) => ({ id: c.id, name: c.name }))
      : DEFAULT_EXPENSE_CATEGORIES.map((name) => ({ id: name, name }));
  }, [categories]);

  const usages = useMemo(
    () => calculateBudgetUsage(budgets, transactions, month),
    [budgets, transactions, month]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = Number(amount);
    if (!amount || Number.isNaN(parsed) || parsed <= 0) {
      setError('Please enter a valid positive budget amount.');
      return;
    }

    setSubmitting(true);
    try {
      const isOverall = selectedCategory === 'OVERALL';
      const cat = expenseCategories.find((c) => c.name === selectedCategory);
      const res = await upsertBudget(
        month,
        parsed,
        isOverall ? null : cat?.id ?? null,
        isOverall ? null : selectedCategory
      );
      if (res.error) setError(res.error);
      else setAmount('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Monthly Budgets</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Set overall and category-wise spending limits with 80% and 100% alerts.
          </p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        />
      </div>

      {/* Add/Update Budget Form */}
      <form
        onSubmit={handleSave}
        className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
      >
        <h2 className="text-sm font-semibold">Set Monthly Budget</h2>
        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="OVERALL">Overall Monthly Budget</option>
            {expenseCategories.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Budget amount"
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'Saving...' : 'Save Budget'}
          </button>
        </div>
      </form>

      {/* Budget List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {usages.length === 0 ? (
          <div className="md:col-span-2 p-10 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-400">
            No budgets set for {month}. Use the form above to create one.
          </div>
        ) : (
          usages.map(({ budget, spent, remaining, percentage, status }) => (
            <div
              key={budget.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-base">
                    {budget.category_name ?? 'Overall Monthly Budget'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatCurrency(spent, currency)} spent of {formatCurrency(budget.amount, currency)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteBudget(budget.id)}
                  aria-label="Delete budget"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    status === 'exceeded'
                      ? 'bg-rose-600'
                      : status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, percentage)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span
                  className={
                    remaining < 0
                      ? 'text-rose-600 dark:text-rose-400 font-medium'
                      : 'text-slate-600 dark:text-slate-300'
                  }
                >
                  {remaining >= 0
                    ? `${formatCurrency(remaining, currency)} remaining`
                    : `${formatCurrency(Math.abs(remaining), currency)} over budget`}
                </span>
                <span className="font-semibold">{percentage}%</span>
              </div>

              {status !== 'ok' && (
                <div
                  className={`flex items-center gap-2 p-2.5 rounded-xl text-xs font-medium ${
                    status === 'exceeded'
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                      : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {status === 'exceeded'
                    ? 'Budget exceeded (100%+)'
                    : 'Approaching budget limit (80%+)'}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
