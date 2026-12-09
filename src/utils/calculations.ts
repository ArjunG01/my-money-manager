import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval, subDays } from 'date-fns';
import type { Account, Budget, Transaction } from '../types/finance';

export interface FinancialSummary {
  totalIncome: number;
  totalExpenses: number;
  totalBalance: number;
  totalSavings: number;
  savingsRate: number;
}

export function calculateSummary(transactions: Transaction[]): FinancialSummary {
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const t of transactions) {
    if (t.type === 'income') {
      totalIncome += Number(t.amount);
    } else if (t.type === 'expense') {
      totalExpenses += Number(t.amount);
    }
    // Note: 'transfer' between accounts is intentionally excluded from income and expenses
  }

  const totalBalance = totalIncome - totalExpenses;
  const totalSavings = Math.max(0, totalBalance);
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 100) : 0;

  return {
    totalIncome,
    totalExpenses,
    totalBalance,
    totalSavings,
    savingsRate,
  };
}

export interface AccountSummary extends Account {
  incomeTotal: number;
  expenseTotal: number;
  currentBalance: number;
  transactionCount: number;
}

export function calculateAccountBalances(
  accounts: Account[],
  transactions: Transaction[]
): AccountSummary[] {
  return accounts.map((acc) => {
    let incomeTotal = 0;
    let expenseTotal = 0;
    let transferIn = 0;
    let transferOut = 0;
    let transactionCount = 0;

    for (const t of transactions) {
      const amt = Number(t.amount);
      if (t.account_id === acc.id || t.account_name === acc.name) {
        transactionCount++;
        if (t.type === 'income') incomeTotal += amt;
        else if (t.type === 'expense') expenseTotal += amt;
        else if (t.type === 'transfer') transferOut += amt;
      }
      if (t.type === 'transfer' && (t.to_account_id === acc.id || t.to_account_name === acc.name)) {
        transferIn += amt;
      }
    }

    const currentBalance =
      Number(acc.initial_balance || 0) + incomeTotal - expenseTotal + transferIn - transferOut;

    return {
      ...acc,
      incomeTotal,
      expenseTotal,
      currentBalance,
      transactionCount,
    };
  });
}

export interface BudgetUsage {
  budget: Budget;
  spent: number;
  remaining: number;
  percentage: number;
  status: 'ok' | 'warning' | 'exceeded';
}

export function calculateBudgetUsage(
  budgets: Budget[],
  transactions: Transaction[],
  month: string // 'YYYY-MM'
): BudgetUsage[] {
  const monthStart = startOfMonth(parseISO(`${month}-01`));
  const monthEnd = endOfMonth(monthStart);

  const monthExpenses = transactions.filter((t) => {
    if (t.type !== 'expense') return false;
    const d = parseISO(t.date);
    return isWithinInterval(d, { start: monthStart, end: monthEnd });
  });

  const totalMonthExpense = monthExpenses.reduce((sum, t) => sum + Number(t.amount), 0);

  return budgets
    .filter((b) => b.month === month)
    .map((budget) => {
      const spent = budget.category_id === null
        ? totalMonthExpense
        : monthExpenses
            .filter((t) => t.category_id === budget.category_id || t.category_name === budget.category_name)
            .reduce((sum, t) => sum + Number(t.amount), 0);

      const limit = Number(budget.amount);
      const remaining = limit - spent;
      const percentage = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const status: BudgetUsage['status'] =
        percentage >= 100 ? 'exceeded' : percentage >= 80 ? 'warning' : 'ok';

      return {
        budget,
        spent,
        remaining,
        percentage,
        status,
      };
    });
}

export function groupExpensesByCategory(transactions: Transaction[]): { name: string; value: number }[] {
  const map = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    map.set(t.category_name, (map.get(t.category_name) ?? 0) + Number(t.amount));
  }
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function groupMonthlyIncomeVsExpense(
  transactions: Transaction[]
): { month: string; income: number; expense: number; savings: number }[] {
  const map = new Map<string, { income: number; expense: number }>();

  for (const t of transactions) {
    if (t.type === 'transfer') continue;
    const monthKey = t.date.slice(0, 7); // YYYY-MM
    const entry = map.get(monthKey) ?? { income: 0, expense: 0 };
    if (t.type === 'income') entry.income += Number(t.amount);
    else if (t.type === 'expense') entry.expense += Number(t.amount);
    map.set(monthKey, entry);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({
      month: format(parseISO(`${month}-01`), 'MMM yy'),
      income: data.income,
      expense: data.expense,
      savings: data.income - data.expense,
    }));
}

export function groupDailyExpenses(
  transactions: Transaction[],
  days = 14
): { date: string; amount: number }[] {
  const today = new Date();
  const result: { date: string; amount: number }[] = [];
  const map = new Map<string, number>();

  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    map.set(t.date, (map.get(t.date) ?? 0) + Number(t.amount));
  }

  for (let i = days - 1; i >= 0; i--) {
    const d = subDays(today, i);
    const key = format(d, 'yyyy-MM-dd');
    result.push({
      date: format(d, 'dd MMM'),
      amount: map.get(key) ?? 0,
    });
  }

  return result;
}
