import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CurrencyCode, Customer, CustomerSummary, Transaction, TransactionType } from '../types/hisab';
import { formatAmount, formatReadableDate } from '../utils/storage';

interface KhataLedgerProps {
  customerSummaries: CustomerSummary[];
  transactions: Transaction[];
  currency: CurrencyCode;
  onAddCustomer: (data: { name: string; phone?: string; note?: string }) => Customer;
  onDeleteCustomer: (customer: Customer) => void;
  onQuickCustomerTx: (customer: Customer, type: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
}

export const KhataLedger: React.FC<KhataLedgerProps> = ({
  customerSummaries,
  transactions,
  currency,
  onAddCustomer,
  onDeleteCustomer,
  onQuickCustomerTx,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Add Customer Modal state
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNote, setNewNote] = useState('');
  const [formError, setFormError] = useState('');

  const totals = useMemo(() => {
    let toReceive = 0;
    let toPay = 0;
    for (const c of customerSummaries) {
      if (c.netBalance > 0) toReceive += c.netBalance;
      else if (c.netBalance < 0) toPay += Math.abs(c.netBalance);
    }
    return { toReceive, toPay };
  }, [customerSummaries]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customerSummaries;
    return customerSummaries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.note && c.note.toLowerCase().includes(q))
    );
  }, [customerSummaries, search]);

  const activeCustomer = useMemo(() => {
    if (selectedCustomerId) {
      return customerSummaries.find((c) => c.id === selectedCustomerId) || null;
    }
    return null;
  }, [customerSummaries, selectedCustomerId]);

  const desktopFallbackCustomer = useMemo(() => {
    return activeCustomer || filteredCustomers[0] || null;
  }, [activeCustomer, filteredCustomers]);

  const getCustomerLedgerRows = (cust: CustomerSummary) => {
    const chronological = transactions
      .filter((t) => t.customerId === cust.id)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);

    let running = 0;
    return chronological
      .map((tx) => {
        if (tx.type === 'expense') running += tx.amount;
        else running -= tx.amount;
        return {
          tx,
          runningBalance: running,
        };
      })
      .reverse();
  };

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) {
      setFormError('Please enter a person or shop name.');
      return;
    }
    const existing = customerSummaries.find(
      (c) => c.name.toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      setFormError('A person with this name already exists in your Khata.');
      return;
    }

    const created = onAddCustomer({
      name: clean,
      phone: newPhone.trim() || undefined,
      note: newNote.trim() || undefined,
    });
    setNewName('');
    setNewPhone('');
    setNewNote('');
    setFormError('');
    setAddModalOpen(false);
    setSelectedCustomerId(created.id);
  };

  const buildCustomerWhatsAppHref = (cust: CustomerSummary) => {
    const cleanDigits = (cust.phone || '').replace(/[^\d]/g, '');
    const statusText =
      cust.netBalance > 0
        ? `Your current Udhaar balance with us is ${formatAmount(cust.netBalance, currency)} (to be paid).`
        : cust.netBalance < 0
        ? `Our pending balance payable to you is ${formatAmount(Math.abs(cust.netBalance), currency)}.`
        : `Your Khata account is currently settled (${formatAmount(0, currency)}).`;

    const message = `Assalam-o-Alaikum ${cust.name},\nThis is a friendly Hisab Kitab update.\n${statusText}\nThank you!`;
    const base = cleanDigits ? `https://wa.me/${cleanDigits}` : 'https://api.whatsapp.com/send';
    return `${base}?text=${encodeURIComponent(message)}`;
  };

  const renderCustomerDetail = (cust: CustomerSummary, isMobileSheet: boolean) => {
    const ledgerRows = getCustomerLedgerRows(cust);
    const willReceive = cust.netBalance > 0;
    const willPay = cust.netBalance < 0;

    return (
      <div className="rounded-3xl bg-white border border-slate-200/90 overflow-hidden flex flex-col">
        {/* Detail Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {isMobileSheet && (
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  aria-label="Back to customer list"
                  className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 font-bold text-base flex items-center justify-center shrink-0">
                {cust.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {cust.name}
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {cust.phone ? cust.phone : 'No phone added'}
                  {cust.note ? ` · ${cust.note}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <a
                href={buildCustomerWhatsAppHref(cust)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Send WhatsApp update to ${cust.name}`}
                className="min-h-[44px] px-3 flex items-center gap-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  onDeleteCustomer(cust);
                  if (selectedCustomerId === cust.id) setSelectedCustomerId(null);
                }}
                aria-label={`Delete customer ${cust.name}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Net Balance Box */}
          <div
            className={`rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              willReceive
                ? 'bg-emerald-50/80 border border-emerald-200/80'
                : willPay
                ? 'bg-rose-50/80 border border-rose-200/80'
                : 'bg-slate-50 border border-slate-200/80'
            }`}
          >
            <div>
              <p className="text-xs font-medium text-slate-600">
                {willReceive
                  ? 'You will receive (Lena hai)'
                  : willPay
                  ? 'You will pay (Dena hai)'
                  : 'Account settled'}
              </p>
              <p
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  willReceive
                    ? 'text-emerald-700'
                    : willPay
                    ? 'text-rose-700'
                    : 'text-slate-700'
                }`}
              >
                {formatAmount(Math.abs(cust.netBalance), currency)}
              </p>
            </div>

            <div className="flex items-center gap-2.5 text-xs text-slate-600 tabular-nums">
              <span>Gave: {formatAmount(cust.totalGave, currency)}</span>
              <span aria-hidden="true">·</span>
              <span>Got: {formatAmount(cust.totalGot, currency)}</span>
            </div>
          </div>

          {/* Quick Gave / Got Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onQuickCustomerTx(cust, 'expense')}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>You Gave (-)</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickCustomerTx(cust, 'income')}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>You Got (+)</span>
            </button>
          </div>
        </div>

        {/* Chronological Ledger Entries */}
        <div className="divide-y divide-slate-100">
          {ledgerRows.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-semibold text-slate-800">No entries yet for {cust.name}</p>
              <p className="mt-1 text-xs text-slate-500">
                Use &ldquo;You Gave (-)&rdquo; or &ldquo;You Got (+)&rdquo; above to record Udhaar.
              </p>
            </div>
          ) : (
            ledgerRows.map(({ tx, runningBalance }) => {
              const isGot = tx.type === 'income';
              return (
                <div
                  key={tx.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          isGot ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {isGot ? 'You Got' : 'You Gave'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatReadableDate(tx.date)}
                      </span>
                    </div>
                    {tx.note && (
                      <p className="mt-0.5 text-xs text-slate-600 truncate">{tx.note}</p>
                    )}
                    <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                      Balance: {runningBalance >= 0 ? 'Get ' : 'Pay '}
                      {formatAmount(Math.abs(runningBalance), currency)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`font-mono text-sm sm:text-base font-semibold tabular-nums mr-1 ${
                        isGot ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isGot ? '+' : '-'}
                      {formatAmount(tx.amount, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label="Edit entry"
                      className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      aria-label="Delete entry"
                      className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Udhaar Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total To Receive (Lena Hai)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatAmount(totals.toReceive, currency)}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total To Pay (Dena Hai)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
            {formatAmount(totals.toPay, currency)}
          </p>
        </div>

        <div className="rounded-2xl bg-emerald-700 text-white p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-emerald-100">Net Udhaar Position</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {totals.toReceive - totals.toPay < 0 ? '-' : ''}
              {formatAmount(totals.toReceive - totals.toPay, currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white text-emerald-800 text-xs font-semibold hover:bg-emerald-50 active:scale-[0.98] transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Person</span>
          </button>
        </div>
      </div>

      {/* Mobile Detail View when a customer is selected */}
      {activeCustomer && (
        <div className="lg:hidden">{renderCustomerDetail(activeCustomer, true)}</div>
      )}

      {/* Desktop Split View & Mobile List View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Customer Directory List */}
        <div
          className={`lg:col-span-5 rounded-3xl bg-white border border-slate-200/90 overflow-hidden ${
            activeCustomer ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="p-4 border-b border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                People &amp; Customers ({customerSummaries.length})
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>New</span>
              </button>
            </div>

            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer by name or phone..."
                aria-label="Search customers"
                className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear customer search"
                  className="absolute right-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-800">
                {search ? 'No customers match your search' : 'No Khata accounts yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add a customer or shopkeeper to start tracking Udhaar balances.
              </p>
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="mt-4 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
              >
                Add First Person
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filteredCustomers.map((cust) => {
                const isSelected = desktopFallbackCustomer?.id === cust.id;
                const willReceive = cust.netBalance > 0;
                const willPay = cust.netBalance < 0;

                return (
                  <li key={cust.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerId(cust.id)}
                      className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors ${
                        isSelected ? 'lg:bg-emerald-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'lg:bg-emerald-600 lg:text-white bg-slate-100 text-slate-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {cust.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {cust.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {cust.transactionCount}{' '}
                            {cust.transactionCount === 1 ? 'entry' : 'entries'}
                            {cust.lastDate ? ` · ${formatReadableDate(cust.lastDate)}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            willReceive
                              ? 'text-emerald-700'
                              : willPay
                              ? 'text-rose-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {formatAmount(Math.abs(cust.netBalance), currency)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {willReceive ? 'Will get' : willPay ? 'Will pay' : 'Settled'}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Desktop Detail Ledger Panel */}
        <div className="hidden lg:block lg:col-span-7">
          {desktopFallbackCustomer ? (
            renderCustomerDetail(desktopFallbackCustomer, false)
          ) : (
            <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center">
              <Users className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                Select or add a person to view their Udhaar ledger
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Add Customer Bottom Sheet / Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-customer-title"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/80 p-6 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />
            <div className="flex items-center justify-between mb-4">
              <h3 id="add-customer-title" className="text-lg font-bold text-slate-900">
                Add Khata Person
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close add person form"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="space-y-4">
              <div>
                <label
                  htmlFor="cust-name"
                  className="block text-xs font-medium text-slate-500 mb-1.5"
                >
                  Person or Shop Name
                </label>
                <input
                  id="cust-name"
                  type="text"
                  autoFocus
                  placeholder="e.g., Ahmed, Bilal, Hamza Kiryana"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="cust-phone"
                  className="block text-xs font-medium text-slate-500 mb-1.5"
                >
                  Phone Number (Optional, for WhatsApp reminders)
                </label>
                <div className="relative flex items-center">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    id="cust-phone"
                    type="tel"
                    inputMode="tel"
                    placeholder="e.g., 0300-1234567"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cust-note"
                  className="block text-xs font-medium text-slate-500 mb-1.5"
                >
                  Short Note (Optional)
                </label>
                <input
                  id="cust-note"
                  type="text"
                  placeholder="e.g., Regular customer, milk supplier"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {formError && (
                <p className="text-xs font-medium text-rose-600" role="alert">
                  {formError}
                </p>
              )}

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="flex-1 min-h-[48px] px-4 py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-[2] min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  Save Person
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
