import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Car,
  FileSpreadsheet,
  Pencil,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import {
  Category,
  CurrencyCode,
  CustomerSummary,
  TabId,
  TimeFilter,
  Transaction,
} from '../types/hisab';
import {
  CATEGORIES,
  filterTransactionsByTime,
  formatAmount,
  formatReadableDate,
} from '../utils/storage';

interface HomeDashboardProps {
  transactions: Transaction[];
  customerSummaries: CustomerSummary[];
  currency: CurrencyCode;
  timeFilter: TimeFilter;
  hasSampleData: boolean;
  onTimeFilterChange: (filter: TimeFilter) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onClearSampleData: () => void;
  onQuickAdd: (type: 'income' | 'expense') => void;
  onNavigateTab: (tab: TabId) => void;
}

const TIME_TABS: { id: TimeFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
];

function getCategoryIcon(category: Category) {
  switch (category) {
    case 'Food':
      return Utensils;
    case 'Bills':
      return Receipt;
    case 'Shop/Business':
      return ShoppingBag;
    case 'Udhaar':
      return Users;
    case 'Travel':
      return Car;
    default:
      return Wallet;
  }
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  transactions,
  customerSummaries,
  currency,
  timeFilter,
  hasSampleData,
  onTimeFilterChange,
  onEditTransaction,
  onDeleteTransaction,
  onClearSampleData,
  onQuickAdd,
  onNavigateTab,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'All'>('All');

  const timeFilteredTransactions = useMemo(
    () => filterTransactionsByTime(transactions, timeFilter),
    [transactions, timeFilter]
  );

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of timeFilteredTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return {
      income,
      expense,
      balance: income - expense,
    };
  }, [timeFilteredTransactions]);

  const visibleTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...timeFilteredTransactions]
      .filter((tx) => {
        if (categoryFilter !== 'All' && tx.category !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          tx.title.toLowerCase().includes(q) ||
          (tx.note && tx.note.toLowerCase().includes(q)) ||
          tx.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [timeFilteredTransactions, searchQuery, categoryFilter]);

  const udhaarOverview = useMemo(() => {
    const toReceive = customerSummaries
      .filter((c) => c.netBalance > 0)
      .reduce((sum, c) => sum + c.netBalance, 0);
    const toPay = customerSummaries
      .filter((c) => c.netBalance < 0)
      .reduce((sum, c) => sum + Math.abs(c.netBalance), 0);
    return {
      toReceive,
      toPay,
      topCustomers: customerSummaries.filter((c) => c.netBalance !== 0).slice(0, 4),
    };
  }, [customerSummaries]);

  return (
    <div className="space-y-6">
      {/* Sample data clear prompt */}
      {hasSampleData && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 px-4 py-3">
          <div className="text-sm text-emerald-950">
            <span className="font-semibold">Sample entries loaded</span>
            <span className="text-emerald-800">
              {' '}
              — test filters, search, or Khata balances, then clear when ready.
            </span>
          </div>
          <button
            type="button"
            onClick={onClearSampleData}
            className="min-h-[40px] self-start sm:self-auto px-3.5 py-2 rounded-xl bg-white border border-emerald-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/60 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            Clear Sample Data
          </button>
        </div>
      )}

      {/* Main 2-column Desktop Workspace / Single-column Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Main Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Quick Time Filter Tabs */}
          <div
            className="grid grid-cols-4 gap-1 p-1 bg-slate-200/70 rounded-2xl"
            role="tablist"
            aria-label="Filter summary by timeframe"
          >
            {TIME_TABS.map((tab) => {
              const active = timeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onTimeFilterChange(tab.id)}
                  className={`min-h-[42px] px-2 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap truncate ${
                    active
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Summary Cards */}
          <section aria-label="Financial summary" className="space-y-3">
            {/* Total Balance Card */}
            <div className="rounded-3xl bg-emerald-700 text-white p-5 sm:p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs sm:text-sm font-medium text-emerald-100">
                    Total Balance ({TIME_TABS.find((t) => t.id === timeFilter)?.label})
                  </p>
                  <p className="mt-1.5 font-mono text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums">
                    {summary.balance < 0 ? '-' : ''}
                    {formatAmount(summary.balance, currency)}
                  </p>
                </div>
                <div className="hidden sm:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onQuickAdd('income')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                  >
                    + Income
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAdd('expense')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                  >
                    - Expense
                  </button>
                </div>
              </div>
              <p className="mt-3 text-xs text-emerald-100/90 tabular-nums">
                {timeFilteredTransactions.length}{' '}
                {timeFilteredTransactions.length === 1 ? 'record' : 'records'} in this view
              </p>
            </div>

            {/* Income & Expense Split */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-medium text-slate-600">
                    Income (Aamdani)
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <ArrowDownLeft className="w-4 h-4" />
                  </span>
                </div>
                <p className="mt-2 font-mono text-lg sm:text-2xl font-semibold text-emerald-700 tabular-nums truncate">
                  +{formatAmount(summary.income, currency)}
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-medium text-slate-600">
                    Expense (Kharcha)
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
                <p className="mt-2 font-mono text-lg sm:text-2xl font-semibold text-rose-700 tabular-nums truncate">
                  -{formatAmount(summary.expense, currency)}
                </p>
              </div>
            </div>
          </section>

          {/* Transaction History & Search */}
          <section aria-label="Transaction history" className="rounded-3xl bg-white border border-slate-200/90 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Transaction History
                </h2>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {visibleTransactions.length} shown
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1 flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by name, note, or category..."
                    aria-label="Search transactions"
                    className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as Category | 'All')}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm font-medium text-slate-700 focus:bg-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="All">All Categories</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {visibleTransactions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  No matching entries found
                </p>
                <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
                  {searchQuery || categoryFilter !== 'All'
                    ? 'Try clearing your search or selecting All timeframes.'
                    : 'Tap the + button to record your first income or expense.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visibleTransactions.map((tx) => {
                  const Icon = getCategoryIcon(tx.category);
                  const isIncome = tx.type === 'income';
                  return (
                    <li
                      key={tx.id}
                      className="px-4 sm:px-5 py-3.5 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isIncome
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {tx.title}
                            </p>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 truncate">
                            <span>{tx.category}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{formatReadableDate(tx.date)}</span>
                            {tx.note && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-slate-600">{tx.note}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        <div className="text-right mr-1">
                          <p
                            className={`font-mono text-sm sm:text-base font-semibold tabular-nums whitespace-nowrap ${
                              isIncome ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {isIncome ? '+' : '-'}
                            {formatAmount(tx.amount, currency)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {isIncome ? 'Income' : 'Expense'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          aria-label={`Edit ${tx.title}`}
                          className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          aria-label={`Delete ${tx.title}`}
                          className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right Sidebar Snapshot (Desktop) / Compact Udhaar Overview (Mobile below history) */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-3xl bg-white border border-slate-200/90 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">Khata / Udhaar Book</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('khata')}
                className="min-h-[36px] px-2.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors whitespace-nowrap"
              >
                Open Khata
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl bg-emerald-50/70 p-3.5">
                <p className="text-xs font-medium text-emerald-900/80">To Receive</p>
                <p className="mt-1 font-mono text-base font-semibold text-emerald-700 tabular-nums truncate">
                  {formatAmount(udhaarOverview.toReceive, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-rose-50/70 p-3.5">
                <p className="text-xs font-medium text-rose-900/80">To Pay</p>
                <p className="mt-1 font-mono text-base font-semibold text-rose-700 tabular-nums truncate">
                  {formatAmount(udhaarOverview.toPay, currency)}
                </p>
              </div>
            </div>

            {udhaarOverview.topCustomers.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {udhaarOverview.topCustomers.map((cust) => {
                  const willReceive = cust.netBalance > 0;
                  return (
                    <li key={cust.id}>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('khata')}
                        className="w-full min-h-[52px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {cust.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {willReceive ? 'Will receive (Lena hai)' : 'Will pay (Dena hai)'}
                          </p>
                        </div>
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                            willReceive ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {formatAmount(Math.abs(cust.netBalance), currency)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-slate-500 py-2">
                No unsettled Udhaar balances right now.
              </p>
            )}
          </div>

          <div className="rounded-3xl bg-white border border-slate-200/90 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Quick Backup &amp; Share</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your entries are saved automatically on this device. Export a CSV spreadsheet or send
              a WhatsApp summary anytime.
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              Go to Reports &amp; Export
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
