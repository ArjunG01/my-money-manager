import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isValid } from 'date-fns';
import type { CurrencyCode, DateFormatOption, Transaction } from '../types/finance';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Returns today's date in India Standard Time (Asia/Kolkata) as YYYY-MM-DD */
export function getTodayIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Returns current month in India Standard Time (Asia/Kolkata) as YYYY-MM */
export function getCurrentMonthIST(): string {
  return getTodayIST().slice(0, 7);
}

const CURRENCY_CONFIG: Record<CurrencyCode, { locale: string; currency: string; symbol: string }> = {
  INR: { locale: 'en-IN', currency: 'INR', symbol: '₹' },
  USD: { locale: 'en-US', currency: 'USD', symbol: '$' },
  EUR: { locale: 'de-DE', currency: 'EUR', symbol: '€' },
  GBP: { locale: 'en-GB', currency: 'GBP', symbol: '£' },
};

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const cfg = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.INR;
  const absVal = Math.abs(amount);
  const formatted = new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.currency,
    minimumFractionDigits: absVal % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(absVal);

  return amount < 0 ? `-${formatted}` : formatted;
}

export function formatDate(dateStr: string, dateFormat: DateFormatOption = 'DD/MM/YYYY'): string {
  if (!dateStr) return '';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;

  switch (dateFormat) {
    case 'MM/DD/YYYY':
      return format(parsed, 'MM/dd/yyyy');
    case 'YYYY-MM-DD':
      return format(parsed, 'yyyy-MM-dd');
    case 'DD/MM/YYYY':
    default:
      return format(parsed, 'dd/MM/yyyy');
  }
}

export function exportTransactionsToCSV(transactions: Transaction[], filename = 'transactions.csv'): void {
  const headers = ['Date', 'Type', 'Description', 'Category', 'Payment Method', 'Amount', 'Notes'];
  const escapeCSV = (val: string | number | null | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((t) => [
    escapeCSV(t.date),
    escapeCSV(t.type),
    escapeCSV(t.description),
    escapeCSV(t.category_name),
    escapeCSV(t.account_name),
    escapeCSV(t.amount),
    escapeCSV(t.notes ?? ''),
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
