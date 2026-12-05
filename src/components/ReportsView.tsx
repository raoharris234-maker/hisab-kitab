import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  RotateCcw,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  Category,
  CurrencyCode,
  Customer,
  CustomerSummary,
  TimeFilter,
  Transaction,
} from '../types/hisab';
import {
  buildWhatsAppSummaryText,
  CATEGORIES,
  CURRENCIES,
  exportTransactionsToCSV,
  filterTransactionsByTime,
  formatAmount,
} from '../utils/storage';

interface ReportsViewProps {
  transactions: Transaction[];
  customers: Customer[];
  customerSummaries: CustomerSummary[];
  currency: CurrencyCode;
  hasSampleData: boolean;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onExportSuccess: () => void;
  onClearSampleData: () => void;
  onRestoreSampleData: () => void;
  onRequestClearAll: () => void;
}

const PERIOD_LABELS: Record<TimeFilter, string> = {
  all: 'All Time',
  today: 'Today',
  week: 'This Week',
  month: 'This Month',
};

export const ReportsView: React.FC<ReportsViewProps> = ({
  transactions,
  customers,
  customerSummaries,
  currency,
  hasSampleData,
  onCurrencyChange,
  onExportSuccess,
  onClearSampleData,
  onRestoreSampleData,
  onRequestClearAll,
}) => {
  const [period, setPeriod] = useState<TimeFilter>('month');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(
    () => filterTransactionsByTime(transactions, period),
    [transactions, period]
  );

  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    const expenseByCat: Record<Category, number> = {
      Food: 0,
      Bills: 0,
      'Shop/Business': 0,
      Udhaar: 0,
      Travel: 0,
      Other: 0,
    };
    const incomeByCat: Record<Category, number> = {
      Food: 0,
      Bills: 0,
      'Shop/Business': 0,
      Udhaar: 0,
      Travel: 0,
      Other: 0,
    };

    for (const tx of filtered) {
      if (tx.type === 'income') {
        income += tx.amount;
        incomeByCat[tx.category] = (incomeByCat[tx.category] || 0) + tx.amount;
      } else {
        expense += tx.amount;
        expenseByCat[tx.category] = (expenseByCat[tx.category] || 0) + tx.amount;
      }
    }

    const totalFlow = income + expense;
    const incomeShare = totalFlow > 0 ? Math.round((income / totalFlow) * 100) : 0;

    const expenseRows = CATEGORIES.map((cat) => ({
      category: cat,
      amount: expenseByCat[cat],
      percent: expense > 0 ? Math.round((expenseByCat[cat] / expense) * 100) : 0,
    }))
      .filter((r) => r.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    const incomeRows = CATEGORIES.map((cat) => ({
      category: cat,
      amount: incomeByCat[cat],
      percent: income > 0 ? Math.round((incomeByCat[cat] / income) * 100) : 0,
    }))
      .filter((r) => r.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    return {
      income,
      expense,
      balance: income - expense,
      incomeShare,
      expenseRows,
      incomeRows,
    };
  }, [filtered]);

  const summaryText = useMemo(
    () =>
      buildWhatsAppSummaryText(
        filtered,
        customerSummaries,
        currency,
        PERIOD_LABELS[period]
      ),
    [filtered, customerSummaries, currency, period]
  );

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(summaryText)}`;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Hisab Kitab (${PERIOD_LABELS[period]})`,
          text: summaryText,
        });
      } catch {
        // User cancelled share
      }
    }
  };

  const handleDownloadCSV = () => {
    exportTransactionsToCSV(filtered, customers, currency);
    onExportSuccess();
  };

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Reports &amp; Backup</h2>
          <p className="text-xs text-slate-500">
            Analyze cashflow by category, export CSV for Excel, or share on WhatsApp.
          </p>
        </div>

        <div
          className="grid grid-cols-4 gap-1 p-1 bg-slate-200/70 rounded-2xl sm:w-auto"
          role="tablist"
          aria-label="Report period"
        >
          {(Object.keys(PERIOD_LABELS) as TimeFilter[]).map((key) => {
            const active = period === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPeriod(key)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {PERIOD_LABELS[key]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Analytics Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Cashflow Comparison Card */}
          <section className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">
                Cashflow ({PERIOD_LABELS[period]})
              </h3>
              <span
                className={`font-mono text-sm font-semibold tabular-nums ${
                  stats.balance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                Net: {stats.balance < 0 ? '-' : '+'}
                {formatAmount(stats.balance, currency)}
              </span>
            </div>

            <div className="h-3 w-full rounded-full bg-rose-100 overflow-hidden flex">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${stats.incomeShare}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div>
                <p className="text-xs text-slate-500">Total Income</p>
                <p className="mt-1 font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                  +{formatAmount(stats.income, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Expense</p>
                <p className="mt-1 font-mono text-lg font-semibold text-rose-700 tabular-nums">
                  -{formatAmount(stats.expense, currency)}
                </p>
              </div>
            </div>
          </section>

          {/* Expense Breakdown */}
          <section className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Expense Breakdown</h3>
            {stats.expenseRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No expenses recorded for {PERIOD_LABELS[period].toLowerCase()}.
              </p>
            ) : (
              <div className="space-y-3.5">
                {stats.expenseRows.map((row) => (
                  <div key={row.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-medium text-slate-800">{row.category}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatAmount(row.amount, currency)}{' '}
                        <span className="text-slate-400 font-normal">({row.percent}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-rose-500 rounded-full transition-all duration-300"
                        style={{ width: `${row.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Income Breakdown */}
          <section className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Income Sources</h3>
            {stats.incomeRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No income recorded for {PERIOD_LABELS[period].toLowerCase()}.
              </p>
            ) : (
              <div className="space-y-3.5">
                {stats.incomeRows.map((row) => (
                  <div key={row.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-medium text-slate-800">{row.category}</span>
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatAmount(row.amount, currency)}{' '}
                        <span className="text-slate-400 font-normal">({row.percent}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                        style={{ width: `${row.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Export, WhatsApp Share & Storage Controls */}
        <div className="lg:col-span-5 space-y-6">
          {/* Export & Share Card */}
          <section className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Export &amp; WhatsApp Share</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadCSV}
                disabled={filtered.length === 0}
                className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV / Excel ({filtered.length})</span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send Summary on WhatsApp</span>
              </a>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Summary</span>
                    </>
                  )}
                </button>

                {typeof navigator !== 'undefined' && 'share' in navigator && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    aria-label="Share via device menu"
                    className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5">
              <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                Message Preview
              </p>
              <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                {summaryText}
              </pre>
            </div>
          </section>

          {/* Preferences & Data Management */}
          <section className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Preferences &amp; Data</h3>

            <div>
              <label
                htmlFor="currency-select"
                className="block text-xs font-medium text-slate-500 mb-1.5"
              >
                Currency Symbol
              </label>
              <select
                id="currency-select"
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:border-emerald-500 focus:outline-none"
              >
                {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>
                    {CURRENCIES[code].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              {hasSampleData ? (
                <button
                  type="button"
                  onClick={onClearSampleData}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear Sample Data Only</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRestoreSampleData}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Load Sample Entries</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRequestClearAll}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Erase All Saved Records</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
