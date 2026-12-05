import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Calendar, FileText, Tag, User, X } from 'lucide-react';
import { Category, CurrencyCode, Customer, Transaction, TransactionType } from '../types/hisab';
import { CATEGORIES, CURRENCIES, getTodayISO } from '../utils/storage';

interface TransactionModalProps {
  open: boolean;
  editingTransaction: Transaction | null;
  presetType?: TransactionType;
  presetCategory?: Category;
  presetCustomer?: Customer | null;
  customers: Customer[];
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (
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
  ) => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  editingTransaction,
  presetType = 'expense',
  presetCategory = 'Shop/Business',
  presetCustomer = null,
  customers,
  currency,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<TransactionType>(presetType);
  const [amountStr, setAmountStr] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Category>(presetCategory);
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountStr(String(editingTransaction.amount));
      setTitle(editingTransaction.title);
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
      setNote(editingTransaction.note || '');
      setSelectedCustomerId(editingTransaction.customerId || '');
    } else {
      setType(presetType);
      setAmountStr('');
      setTitle(presetCustomer ? presetCustomer.name : '');
      setCategory(presetCustomer ? 'Udhaar' : presetCategory);
      setDate(getTodayISO());
      setNote('');
      setSelectedCustomerId(presetCustomer ? presetCustomer.id : '');
    }
  }, [open, editingTransaction, presetType, presetCategory, presetCustomer]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const currencySymbol = CURRENCIES[currency].symbol;

  const handleCustomerSelect = (custId: string) => {
    setSelectedCustomerId(custId);
    if (custId) {
      const found = customers.find((c) => c.id === custId);
      if (found && (!title.trim() || customers.some((c) => c.name === title.trim()))) {
        setTitle(found.name);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amountStr);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter an amount greater than 0.');
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please enter a person name or title.');
      return;
    }

    let resolvedCustomerId = selectedCustomerId || undefined;
    let newCustomerName: string | undefined;

    if (category === 'Udhaar' && !resolvedCustomerId) {
      const existingByName = customers.find(
        (c) => c.name.toLowerCase() === cleanTitle.toLowerCase()
      );
      if (existingByName) {
        resolvedCustomerId = existingByName.id;
      } else {
        newCustomerName = cleanTitle;
      }
    }

    onSave(
      {
        type,
        amount: Math.round(parsedAmount * 100) / 100,
        title: cleanTitle,
        category,
        date: date || getTodayISO(),
        note: note.trim() || undefined,
        customerId: resolvedCustomerId,
        newCustomerName,
      },
      editingTransaction?.id
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/80 max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-3 pb-4 border-b border-slate-100 shrink-0">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between">
            <h2 id="tx-modal-title" className="text-lg font-bold text-slate-900">
              {editingTransaction ? 'Edit Entry' : 'New Entry'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close form"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {/* Transaction Type Segmented Control */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl">
            <button
              type="button"
              onClick={() => setType('income')}
              className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>Income (+)</span>
            </button>
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>Expense (-)</span>
            </button>
          </div>

          {/* Numeric Keypad Amount Input */}
          <div>
            <label
              htmlFor="tx-amount"
              className="block text-xs font-medium text-slate-500 mb-1.5"
            >
              Amount
            </label>
            <div
              className={`flex items-center rounded-2xl border px-4 py-3 transition-colors ${
                type === 'income'
                  ? 'border-emerald-200 bg-emerald-50/40 focus-within:border-emerald-500 focus-within:bg-white'
                  : 'border-rose-200 bg-rose-50/40 focus-within:border-rose-500 focus-within:bg-white'
              }`}
            >
              <span
                className={`text-lg font-semibold mr-2.5 select-none ${
                  type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {currencySymbol}
              </span>
              <input
                id="tx-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                autoFocus={!editingTransaction}
                placeholder="0"
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  if (error) setError('');
                }}
                className="w-full bg-transparent font-mono text-2xl font-semibold text-slate-900 placeholder:text-slate-300 focus:outline-none tabular-nums"
              />
            </div>
          </div>

          {/* Person Name / Title */}
          <div>
            <label
              htmlFor="tx-title"
              className="block text-xs font-medium text-slate-500 mb-1.5"
            >
              Person Name or Title
            </label>
            <div className="relative flex items-center">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                id="tx-title"
                type="text"
                placeholder="e.g., Ali Udhaar, Rashan, Bijli Bill, Salary"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Category & Date Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-category"
                className="block text-xs font-medium text-slate-500 mb-1.5"
              >
                Category
              </label>
              <div className="relative flex items-center">
                <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <select
                  id="tx-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                  className="w-full min-h-[46px] pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-emerald-500 focus:outline-none transition-colors appearance-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-medium text-slate-500 mb-1.5"
              >
                Date
              </label>
              <div className="relative flex items-center">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  id="tx-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[46px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-emerald-500 focus:outline-none transition-colors tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Optional Khata Link when Udhaar is selected */}
          {category === 'Udhaar' && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="tx-customer" className="text-xs font-semibold text-slate-700">
                  Link to Khata Person
                </label>
                <span className="text-xs text-slate-500">
                  {type === 'expense' ? 'Udhaar given (Lena hai)' : 'Payment received (Wapis mila)'}
                </span>
              </div>
              <select
                id="tx-customer"
                value={selectedCustomerId}
                onChange={(e) => handleCustomerSelect(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
              >
                <option value="">
                  {title.trim()
                    ? `Auto-match or create "${title.trim()}"`
                    : 'Select existing customer or type name above'}
                </option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Optional Note */}
          <div>
            <label
              htmlFor="tx-note"
              className="block text-xs font-medium text-slate-500 mb-1.5"
            >
              Note (Optional)
            </label>
            <div className="relative flex items-start">
              <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
              <input
                id="tx-note"
                type="text"
                placeholder="Add details, bill number, or item list..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2 pb-safe flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] px-4 py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`flex-[2] min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold text-white shadow-sm active:scale-[0.98] transition-all whitespace-nowrap ${
                type === 'income'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {editingTransaction ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
