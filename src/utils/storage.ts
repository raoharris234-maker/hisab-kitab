import {
  Category,
  CurrencyCode,
  CurrencyConfig,
  Customer,
  CustomerSummary,
  TimeFilter,
  Transaction,
} from '../types/hisab';

const STORAGE_KEYS = {
  TRANSACTIONS: 'hisab_kitab_transactions_v1',
  CUSTOMERS: 'hisab_kitab_customers_v1',
  CURRENCY: 'hisab_kitab_currency_v1',
  INITIALIZED: 'hisab_kitab_initialized_v1',
} as const;

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  PKR: { code: 'PKR', symbol: 'Rs.', label: 'Pakistani Rupee (Rs.)', locale: 'en-PK' },
  INR: { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)', locale: 'en-IN' },
  USD: { code: 'USD', symbol: '$', label: 'US Dollar ($)', locale: 'en-US' },
  AED: { code: 'AED', symbol: 'AED', label: 'UAE Dirham (AED)', locale: 'en-AE' },
  GBP: { code: 'GBP', symbol: '£', label: 'British Pound (£)', locale: 'en-GB' },
};

export const CATEGORIES: Category[] = [
  'Food',
  'Bills',
  'Shop/Business',
  'Udhaar',
  'Travel',
  'Other',
];

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatAmount(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.PKR;
  const formatted = new Intl.NumberFormat(cfg.locale, {
    maximumFractionDigits: 2,
    minimumFractionDigits: amount % 1 !== 0 ? 2 : 0,
  }).format(Math.abs(amount));
  return `${cfg.symbol} ${formatted}`;
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '';
  const today = getTodayISO();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = `${yesterdayDate.getFullYear()}-${String(
    yesterdayDate.getMonth() + 1
  ).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;

  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';

  const [y, m, d] = dateStr.split('-').map(Number);
  const parsed = new Date(y, (m || 1) - 1, d || 1);
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function filterTransactionsByTime(
  transactions: Transaction[],
  filter: TimeFilter
): Transaction[] {
  if (filter === 'all') return transactions;

  const now = new Date();
  const todayStr = getTodayISO();

  if (filter === 'today') {
    return transactions.filter((t) => t.date === todayStr);
  }

  if (filter === 'week') {
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay(); // 0 = Sun
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1); // Monday start
    startOfWeek.setDate(diff);
    startOfWeek.setHours(0, 0, 0, 0);

    // Also include last 7 days if week just started on Monday? Standard "This Week" = Mon..Sun or last 7 days.
    // Using last 7 days inclusive ensures intuitive shopkeeper expectations even on Mondays.
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const cutoff = `${sevenDaysAgo.getFullYear()}-${String(
      sevenDaysAgo.getMonth() + 1
    ).padStart(2, '0')}-${String(sevenDaysAgo.getDate()).padStart(2, '0')}`;

    return transactions.filter((t) => t.date >= cutoff && t.date <= todayStr);
  }

  if (filter === 'month') {
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return transactions.filter((t) => t.date.startsWith(monthPrefix));
  }

  return transactions;
}

export function computeCustomerSummaries(
  customers: Customer[],
  transactions: Transaction[]
): CustomerSummary[] {
  return customers
    .map((customer) => {
      const custTxs = transactions.filter((t) => t.customerId === customer.id);
      let totalGave = 0;
      let totalGot = 0;
      let lastDate: string | null = null;

      for (const tx of custTxs) {
        if (tx.type === 'expense') {
          totalGave += tx.amount;
        } else {
          totalGot += tx.amount;
        }
        if (!lastDate || tx.date > lastDate) {
          lastDate = tx.date;
        }
      }

      return {
        ...customer,
        totalGave,
        totalGot,
        netBalance: totalGave - totalGot,
        transactionCount: custTxs.length,
        lastDate,
      };
    })
    .sort((a, b) => {
      // Sort active unsettled balances first, then recent activity
      const absDiff = Math.abs(b.netBalance) - Math.abs(a.netBalance);
      if (absDiff !== 0) return absDiff;
      return (b.lastDate || '').localeCompare(a.lastDate || '');
    });
}

export function loadFromStorage(): {
  transactions: Transaction[] | null;
  customers: Customer[] | null;
  currency: CurrencyCode;
  initialized: boolean;
} {
  try {
    const initialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED) === 'true';
    const rawTx = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    const rawCust = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
    const rawCurr = localStorage.getItem(STORAGE_KEYS.CURRENCY) as CurrencyCode | null;

    return {
      transactions: rawTx ? (JSON.parse(rawTx) as Transaction[]) : null,
      customers: rawCust ? (JSON.parse(rawCust) as Customer[]) : null,
      currency: rawCurr && CURRENCIES[rawCurr] ? rawCurr : 'PKR',
      initialized,
    };
  } catch {
    return {
      transactions: null,
      customers: null,
      currency: 'PKR',
      initialized: false,
    };
  }
}

export function saveTransactions(transactions: Transaction[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  } catch {
    // Ignore quota errors silently
  }
}

export function saveCustomers(customers: Customer[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  } catch {
    // Ignore quota errors silently
  }
}

export function saveCurrency(currency: CurrencyCode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CURRENCY, currency);
  } catch {
    // Ignore quota errors silently
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  customers: Customer[],
  currency: CurrencyCode
): void {
  const customerMap = new Map(customers.map((c) => [c.id, c.name]));
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date));

  const headers = [
    'Date',
    'Type',
    'Title / Person',
    'Category',
    `Amount (${CURRENCIES[currency].symbol})`,
    'Khata Account',
    'Note',
  ];

  const rows = sorted.map((t) => [
    t.date,
    t.type === 'income' ? 'Income (Aamdani)' : 'Expense (Kharcha)',
    t.title,
    t.category,
    t.type === 'income' ? t.amount : -t.amount,
    t.customerId ? customerMap.get(t.customerId) || '' : '',
    t.note || '',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `hisab-kitab-${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildWhatsAppSummaryText(
  transactions: Transaction[],
  customerSummaries: CustomerSummary[],
  currency: CurrencyCode,
  periodLabel: string
): string {
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const netBalance = totalIncome - totalExpense;

  const toReceive = customerSummaries
    .filter((c) => c.netBalance > 0)
    .reduce((sum, c) => sum + c.netBalance, 0);
  const toPay = customerSummaries
    .filter((c) => c.netBalance < 0)
    .reduce((sum, c) => sum + Math.abs(c.netBalance), 0);

  const lines: string[] = [
    `*Hisab Kitab Summary (${periodLabel})*`,
    `Generated: ${formatReadableDate(getTodayISO())}`,
    '',
    `Total Income (Aamdani): +${formatAmount(totalIncome, currency)}`,
    `Total Expense (Kharcha): -${formatAmount(totalExpense, currency)}`,
    `Net Balance: ${netBalance >= 0 ? '' : '-'}${formatAmount(netBalance, currency)}`,
  ];

  if (toReceive > 0 || toPay > 0) {
    lines.push('');
    lines.push('*Khata / Udhaar Position:*');
    lines.push(`To Receive (Lena Hai): ${formatAmount(toReceive, currency)}`);
    lines.push(`To Pay (Dena Hai): ${formatAmount(toPay, currency)}`);
  }

  const recent = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .slice(0, 6);

  if (recent.length > 0) {
    lines.push('');
    lines.push('*Recent Entries:*');
    for (const tx of recent) {
      const sign = tx.type === 'income' ? '+' : '-';
      lines.push(
        `• ${tx.title} (${tx.category}): ${sign}${formatAmount(tx.amount, currency)} · ${tx.date}`
      );
    }
  }

  return lines.join('\n');
}
