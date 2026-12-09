export type TransactionType = 'income' | 'expense' | 'transfer';
export type CategoryType = 'income' | 'expense';
export type AccountType = 'cash' | 'bank' | 'upi' | 'debit_card' | 'credit_card' | 'other';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  currency: CurrencyCode;
  date_format: DateFormatOption;
  theme: ThemeMode;
  created_at?: string;
  updated_at?: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  is_default: boolean;
  created_at?: string;
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  initial_balance: number;
  is_default: boolean;
  created_at?: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  client_id?: string | null;
  type: TransactionType;
  amount: number;
  category_id: string | null;
  category_name: string;
  account_id: string | null;
  account_name: string;
  to_account_id?: string | null;
  to_account_name?: string | null;
  description: string;
  notes?: string | null;
  date: string; // YYYY-MM-DD
  created_at?: string;
  updated_at?: string;
  pending_sync?: boolean;
}

export interface Budget {
  id: string;
  user_id: string;
  month: string; // YYYY-MM
  category_id: string | null;
  category_name: string | null;
  amount: number;
  created_at?: string;
  updated_at?: string;
}

export interface OfflineQueueItem {
  client_id: string;
  action: 'create' | 'update' | 'delete';
  payload: Partial<Transaction> & { id?: string };
  created_at: string;
}

export const DEFAULT_INCOME_CATEGORIES = [
  'Salary',
  'Freelancing',
  'Business',
  'Interest',
  'Investment Returns',
  'Gift',
  'Other',
] as const;

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Food',
  'Shopping',
  'Transportation',
  'Rent',
  'Electricity',
  'Mobile Recharge',
  'Internet',
  'Education',
  'Medical',
  'Entertainment',
  'Travel',
  'Groceries',
  'Other',
] as const;

export const DEFAULT_PAYMENT_METHODS: { name: string; type: AccountType }[] = [
  { name: 'Cash', type: 'cash' },
  { name: 'Bank Account', type: 'bank' },
  { name: 'UPI', type: 'upi' },
  { name: 'Debit Card', type: 'debit_card' },
  { name: 'Credit Card', type: 'credit_card' },
];
