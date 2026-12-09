import { describe, it, expect } from 'vitest';
import {
  calculateSummary,
  calculateBudgetUsage,
  calculateAccountBalances,
  groupExpensesByCategory,
  groupMonthlyIncomeVsExpense,
} from '../utils/calculations';
import { formatCurrency } from '../utils/formatters';
import type { Account, Budget, Transaction } from '../types/finance';

const makeTx = (overrides: Partial<Transaction>): Transaction => ({
  id: 'tx-1',
  user_id: 'user-1',
  type: 'expense',
  amount: 1000,
  category_id: 'cat-1',
  category_name: 'Food',
  account_id: 'acc-1',
  account_name: 'UPI',
  description: 'Test',
  date: '2026-12-05',
  ...overrides,
});

describe('Financial Calculations', () => {
  it('calculates available balance as ₹4,000 after ₹5,000 income and ₹1,000 expense', () => {
    const txs: Transaction[] = [
      makeTx({ id: '1', type: 'income', amount: 5000, category_name: 'Salary' }),
      makeTx({ id: '2', type: 'expense', amount: 1000, category_name: 'Food' }),
    ];
    const summary = calculateSummary(txs);
    expect(summary.totalIncome).toBe(5000);
    expect(summary.totalExpenses).toBe(1000);
    expect(summary.totalBalance).toBe(4000);
    expect(summary.totalSavings).toBe(4000);
    expect(summary.savingsRate).toBe(80);
  });

  it('updates balance when an expense is edited or deleted', () => {
    const initial: Transaction[] = [
      makeTx({ id: '1', type: 'income', amount: 5000 }),
      makeTx({ id: '2', type: 'expense', amount: 1000 }),
    ];
    // Edit expense from 1000 to 1500
    const edited = initial.map((t) => (t.id === '2' ? { ...t, amount: 1500 } : t));
    expect(calculateSummary(edited).totalBalance).toBe(3500);

    // Delete expense
    const deleted = edited.filter((t) => t.id !== '2');
    expect(calculateSummary(deleted).totalBalance).toBe(5000);
  });

  it('excludes transfers from income and expenses but updates account balances', () => {
    const accounts: Account[] = [
      { id: 'a1', user_id: 'u1', name: 'Bank Account', type: 'bank', initial_balance: 10000, is_default: true },
      { id: 'a2', user_id: 'u1', name: 'UPI', type: 'upi', initial_balance: 0, is_default: true },
    ];
    const txs: Transaction[] = [
      makeTx({
        id: 't1',
        type: 'transfer',
        amount: 2000,
        account_id: 'a1',
        account_name: 'Bank Account',
        to_account_id: 'a2',
        to_account_name: 'UPI',
      }),
    ];

    const summary = calculateSummary(txs);
    expect(summary.totalIncome).toBe(0);
    expect(summary.totalExpenses).toBe(0);

    const balances = calculateAccountBalances(accounts, txs);
    expect(balances.find((b) => b.id === 'a1')?.currentBalance).toBe(8000);
    expect(balances.find((b) => b.id === 'a2')?.currentBalance).toBe(2000);
  });

  it('calculates budget usage and 80% / 100% alert statuses', () => {
    const budgets: Budget[] = [
      { id: 'b1', user_id: 'u1', month: '2026-12', category_id: null, category_name: null, amount: 10000 },
      { id: 'b2', user_id: 'u1', month: '2026-12', category_id: 'c1', category_name: 'Food', amount: 2000 },
    ];
    const txs: Transaction[] = [
      makeTx({ id: '1', type: 'expense', amount: 1700, category_id: 'c1', category_name: 'Food', date: '2026-12-02' }),
      makeTx({ id: '2', type: 'expense', amount: 8500, category_id: 'c2', category_name: 'Rent', date: '2026-12-03' }),
    ];

    const usage = calculateBudgetUsage(budgets, txs, '2026-12');
    const overall = usage.find((u) => u.budget.id === 'b1')!;
    const food = usage.find((u) => u.budget.id === 'b2')!;

    expect(overall.spent).toBe(10200);
    expect(overall.status).toBe('exceeded');
    expect(food.spent).toBe(1700);
    expect(food.percentage).toBe(85);
    expect(food.status).toBe('warning');
  });

  it('groups expenses by category and monthly income vs expense', () => {
    const txs: Transaction[] = [
      makeTx({ id: '1', type: 'income', amount: 5000, date: '2026-12-01' }),
      makeTx({ id: '2', type: 'expense', amount: 600, category_name: 'Food', date: '2026-12-02' }),
      makeTx({ id: '3', type: 'expense', amount: 400, category_name: 'Food', date: '2026-12-03' }),
    ];

    const byCat = groupExpensesByCategory(txs);
    expect(byCat).toEqual([{ name: 'Food', value: 1000 }]);

    const monthly = groupMonthlyIncomeVsExpense(txs);
    expect(monthly[0]).toMatchObject({ income: 5000, expense: 1000, savings: 4000 });
  });

  it('formats Indian currency with lakhs/crores grouping', () => {
    expect(formatCurrency(100000, 'INR')).toBe('₹1,00,000');
  });
});
