import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, BookOpenText, Home, Plus } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { HomeDashboard } from './components/HomeDashboard';
import { KhataLedger } from './components/KhataLedger';
import { ReportsView } from './components/ReportsView';
import { TransactionModal } from './components/TransactionModal';
import { getSampleCustomers, getSampleTransactions } from './data/sampleData';
import {
  Category,
  CurrencyCode,
  Customer,
  TabId,
  TimeFilter,
  Transaction,
  TransactionType,
} from './types/hisab';
import {
  computeCustomerSummaries,
  loadFromStorage,
  saveCurrency,
  saveCustomers,
  saveTransactions,
} from './utils/storage';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface InitialAppState {
  transactions: Transaction[];
  customers: Customer[];
  currency: CurrencyCode;
}

function getInitialState(): InitialAppState {
  const stored = loadFromStorage();
  if (!stored.initialized && stored.transactions === null && stored.customers === null) {
    const sampleTx = getSampleTransactions();
    const sampleCust = getSampleCustomers();
    saveTransactions(sampleTx);
    saveCustomers(sampleCust);
    return {
      transactions: sampleTx,
      customers: sampleCust,
      currency: stored.currency,
    };
  }
  return {
    transactions: stored.transactions || [],
    customers: stored.customers || [],
    currency: stored.currency,
  };
}

export default function App() {
  const [initial] = useState<InitialAppState>(() => getInitialState());
  const [transactions, setTransactions] = useState<Transaction[]>(initial.transactions);
  const [customers, setCustomers] = useState<Customer[]>(initial.customers);
  const [currency, setCurrency] = useState<CurrencyCode>(initial.currency);

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');

  // Transaction modal state
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [presetType, setPresetType] = useState<TransactionType>('expense');
  const [presetCategory, setPresetCategory] = useState<Category>('Shop/Business');
  const [presetCustomer, setPresetCustomer] = useState<Customer | null>(null);

  // Confirm dialog state
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    destructive: boolean;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    destructive: false,
    onConfirm: () => {},
  });

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Persist changes automatically
  useEffect(() => {
    saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    saveCustomers(customers);
  }, [customers]);

  useEffect(() => {
    saveCurrency(currency);
  }, [currency]);

  const customerSummaries = useMemo(
    () => computeCustomerSummaries(customers, transactions),
    [customers, transactions]
  );

  const hasSampleData = useMemo(
    () =>
      transactions.some((t) => t.isSample) || customers.some((c) => c.isSample),
    [transactions, customers]
  );

  const openNewTransaction = (options?: {
    type?: TransactionType;
    category?: Category;
    customer?: Customer | null;
  }) => {
    setEditingTx(null);
    setPresetType(options?.type || 'expense');
    setPresetCategory(options?.category || 'Shop/Business');
    setPresetCustomer(options?.customer || null);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setPresetType(tx.type);
    setPresetCategory(tx.category);
    setPresetCustomer(null);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = (
    data: {
      type: TransactionType;
      amount: number;
      title: string;
      category: Category;
      date: string;
      note?: string;
      customerId?: string;
      newCustomerName?: string;
    },
    editingId?: string
  ) => {
    let resolvedCustomerId = data.customerId;

    if (!resolvedCustomerId && data.newCustomerName) {
      const newCust: Customer = {
        id: generateId('cust'),
        name: data.newCustomerName,
        createdAt: Date.now(),
      };
      setCustomers((prev) => [newCust, ...prev]);
      resolvedCustomerId = newCust.id;
    }

    if (editingId) {
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.id === editingId
            ? {
                ...tx,
                type: data.type,
                amount: data.amount,
                title: data.title,
                category: data.category,
                date: data.date,
                note: data.note,
                customerId: data.category === 'Udhaar' ? resolvedCustomerId : undefined,
                isSample: false,
              }
            : tx
        )
      );
      showToast('Entry updated');
    } else {
      const newTx: Transaction = {
        id: generateId('tx'),
        type: data.type,
        amount: data.amount,
        title: data.title,
        category: data.category,
        date: data.date,
        note: data.note,
        customerId: data.category === 'Udhaar' ? resolvedCustomerId : undefined,
        createdAt: Date.now(),
      };
      setTransactions((prev) => [newTx, ...prev]);
      showToast('Entry saved');
    }

    setTxModalOpen(false);
    setEditingTx(null);
  };

  const handleRequestDeleteTransaction = (tx: Transaction) => {
    setConfirmState({
      open: true,
      title: 'Delete Entry?',
      message: `Remove "${tx.title}" from your Hisab Kitab? This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
        setConfirmState((prev) => ({ ...prev, open: false }));
        showToast('Entry deleted');
      },
    });
  };

  const handleAddCustomer = (data: {
    name: string;
    phone?: string;
    note?: string;
  }): Customer => {
    const newCust: Customer = {
      id: generateId('cust'),
      name: data.name,
      phone: data.phone,
      note: data.note,
      createdAt: Date.now(),
    };
    setCustomers((prev) => [newCust, ...prev]);
    showToast(`${newCust.name} added to Khata`);
    return newCust;
  };

  const handleRequestDeleteCustomer = (customer: Customer) => {
    setConfirmState({
      open: true,
      title: `Remove ${customer.name}?`,
      message:
        'This removes the person from your Khata list. Existing entries will remain in Transaction History without a Khata link.',
      confirmLabel: 'Remove',
      destructive: true,
      onConfirm: () => {
        setCustomers((prev) => prev.filter((c) => c.id !== customer.id));
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.customerId === customer.id ? { ...tx, customerId: undefined } : tx
          )
        );
        setConfirmState((prev) => ({ ...prev, open: false }));
        showToast(`${customer.name} removed`);
      },
    });
  };

  const handleClearSampleData = () => {
    setTransactions((prev) => prev.filter((t) => !t.isSample));
    setCustomers((prev) => prev.filter((c) => !c.isSample));
    showToast('Sample data cleared');
  };

  const handleRestoreSampleData = () => {
    const sampleTx = getSampleTransactions();
    const sampleCust = getSampleCustomers();
    setCustomers((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      return [...prev, ...sampleCust.filter((c) => !existingIds.has(c.id))];
    });
    setTransactions((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      return [...sampleTx.filter((t) => !existingIds.has(t.id)), ...prev];
    });
    showToast('Sample entries loaded');
  };

  const handleRequestClearAll = () => {
    setConfirmState({
      open: true,
      title: 'Erase All Saved Records?',
      message:
        'This will permanently delete all transactions and Khata customers stored in this browser.',
      confirmLabel: 'Erase All',
      destructive: true,
      onConfirm: () => {
        setTransactions([]);
        setCustomers([]);
        setConfirmState((prev) => ({ ...prev, open: false }));
        showToast('All records erased');
      },
    });
  };

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'khata', label: 'Khata / Udhaar', icon: BookOpenText },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
  ];

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col">
      {/* Mobile Compact Top Header (scrolls naturally to preserve viewport space) */}
      <header className="lg:hidden bg-white border-b border-slate-200/80 px-4 py-3.5 flex items-center justify-between">
        <span className="text-lg font-bold tracking-tight text-emerald-800 whitespace-nowrap shrink-0">
          Hisab Kitab
        </span>
        <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
          {navItems.find((n) => n.id === activeTab)?.label}
        </span>
      </header>

      {/* Desktop 3-Zone Top Navigation Bar */}
      <header className="hidden lg:block sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-xl font-bold tracking-tight text-emerald-800 whitespace-nowrap shrink-0"
          >
            Hisab Kitab
          </button>

          <nav className="flex items-center gap-8" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[44px] px-1 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => openNewTransaction()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 shadow-xs active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Entry</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-28 lg:py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'home' && (
              <HomeDashboard
                transactions={transactions}
                customerSummaries={customerSummaries}
                currency={currency}
                timeFilter={timeFilter}
                hasSampleData={hasSampleData}
                onTimeFilterChange={setTimeFilter}
                onEditTransaction={openEditTransaction}
                onDeleteTransaction={handleRequestDeleteTransaction}
                onClearSampleData={handleClearSampleData}
                onQuickAdd={(type) => openNewTransaction({ type })}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'khata' && (
              <KhataLedger
                customerSummaries={customerSummaries}
                transactions={transactions}
                currency={currency}
                onAddCustomer={handleAddCustomer}
                onDeleteCustomer={handleRequestDeleteCustomer}
                onQuickCustomerTx={(customer, type) =>
                  openNewTransaction({
                    type,
                    category: 'Udhaar',
                    customer,
                  })
                }
                onEditTransaction={openEditTransaction}
                onDeleteTransaction={handleRequestDeleteTransaction}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                transactions={transactions}
                customers={customers}
                customerSummaries={customerSummaries}
                currency={currency}
                hasSampleData={hasSampleData}
                onCurrencyChange={setCurrency}
                onExportSuccess={() => showToast('CSV exported for Excel')}
                onClearSampleData={handleClearSampleData}
                onRestoreSampleData={handleRestoreSampleData}
                onRequestClearAll={handleRequestClearAll}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Prominent Floating '+' Action Button */}
      <button
        type="button"
        onClick={() => openNewTransaction()}
        aria-label="Add new entry"
        className="fixed bottom-20 right-4 lg:bottom-8 lg:right-8 z-40 w-14 h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-950/20 flex items-center justify-center active:scale-95 transition-transform"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </button>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 pb-safe"
      >
        <div className="grid grid-cols-3 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                  active ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-[22px] h-[22px] ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] font-semibold tracking-tight mt-1 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Feedback */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-24 left-1/2 -translate-x-1/2 lg:bottom-8 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg whitespace-nowrap pointer-events-none"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit Transaction Bottom Sheet Modal */}
      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        presetType={presetType}
        presetCategory={presetCategory}
        presetCustomer={presetCustomer}
        customers={customers}
        currency={currency}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
      />

      {/* Safe Confirmation Dialog */}
      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        destructive={confirmState.destructive}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
