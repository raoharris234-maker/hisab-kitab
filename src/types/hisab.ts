export type TransactionType = 'income' | 'expense';

export type Category =
  | 'Food'
  | 'Bills'
  | 'Shop/Business'
  | 'Udhaar'
  | 'Travel'
  | 'Other';

export type TimeFilter = 'all' | 'today' | 'week' | 'month';

export type TabId = 'home' | 'khata' | 'reports';

export type CurrencyCode = 'PKR' | 'INR' | 'USD' | 'AED' | 'GBP';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  locale: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  category: Category;
  date: string; // YYYY-MM-DD
  note?: string;
  customerId?: string;
  createdAt: number;
  isSample?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  note?: string;
  createdAt: number;
  isSample?: boolean;
}

export interface CustomerSummary extends Customer {
  totalGave: number; // Expense / Udhaar given to customer
  totalGot: number; // Income / Payment received from customer
  netBalance: number; // > 0 means customer owes you (Lena Hai), < 0 means you owe customer (Dena Hai)
  transactionCount: number;
  lastDate: string | null;
}
