import { Customer, Transaction } from '../types/hisab';

function toLocalDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toLocalDateInput(d);
}

export function getSampleCustomers(): Customer[] {
  const now = Date.now();
  return [
    {
      id: 'sample-cust-ahmed',
      name: 'Ahmed',
      phone: '0300-4521890',
      note: 'Neighborhood regular customer',
      createdAt: now - 86400000 * 5,
      isSample: true,
    },
    {
      id: 'sample-cust-bilal',
      name: 'Bilal',
      phone: '0321-7845120',
      note: 'Wholesale grocery account',
      createdAt: now - 86400000 * 10,
      isSample: true,
    },
    {
      id: 'sample-cust-tariq',
      name: 'Tariq Traders',
      phone: '0333-9102344',
      note: 'Supplier credit account',
      createdAt: now - 86400000 * 12,
      isSample: true,
    },
  ];
}

export function getSampleTransactions(): Transaction[] {
  const now = Date.now();
  return [
    {
      id: 'sample-tx-1',
      type: 'income',
      amount: 14500,
      title: 'Daily Shop Sale',
      category: 'Shop/Business',
      date: daysAgo(0),
      note: 'Counter cash & online transfers',
      createdAt: now - 1000 * 60 * 30,
      isSample: true,
    },
    {
      id: 'sample-tx-2',
      type: 'expense',
      amount: 2500,
      title: 'Ahmed',
      category: 'Udhaar',
      date: daysAgo(0),
      note: 'Rashan & household items on credit',
      customerId: 'sample-cust-ahmed',
      createdAt: now - 1000 * 60 * 120,
      isSample: true,
    },
    {
      id: 'sample-tx-3',
      type: 'expense',
      amount: 4200,
      title: 'Bijli Bill',
      category: 'Bills',
      date: daysAgo(1),
      note: 'Monthly electricity bill paid',
      createdAt: now - 86400000 * 1,
      isSample: true,
    },
    {
      id: 'sample-tx-4',
      type: 'income',
      amount: 3000,
      title: 'Bilal',
      category: 'Udhaar',
      date: daysAgo(2),
      note: 'Cash received against previous udhaar',
      customerId: 'sample-cust-bilal',
      createdAt: now - 86400000 * 2,
      isSample: true,
    },
    {
      id: 'sample-tx-5',
      type: 'expense',
      amount: 5000,
      title: 'Bilal',
      category: 'Udhaar',
      date: daysAgo(4),
      note: 'Flour & cooking oil bags on udhaar',
      customerId: 'sample-cust-bilal',
      createdAt: now - 86400000 * 4,
      isSample: true,
    },
    {
      id: 'sample-tx-6',
      type: 'income',
      amount: 1800,
      title: 'Tariq Traders',
      category: 'Udhaar',
      date: daysAgo(8),
      note: 'Goods taken on credit (Dena hai)',
      customerId: 'sample-cust-tariq',
      createdAt: now - 86400000 * 8,
      isSample: true,
    },
  ];
}
