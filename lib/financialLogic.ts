import { PaymentFrequency, PaymentLedger, PaymentRecord, PaymentStatus } from '../types';

const roundMoney = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export const getInstallmentAmount = (monthlySalary: number, frequency: PaymentFrequency): number => {
  if (!Number.isFinite(monthlySalary) || monthlySalary <= 0) return 0;
  const installments = frequency === 'weekly' ? 4 : frequency === 'semi_monthly' ? 2 : 1;
  return roundMoney(monthlySalary / installments);
};

export interface NormalizedPaymentAmounts {
  paidAmount: number;
  remainingAmount: number;
}

export const normalizePaymentAmounts = (
  amount: number,
  status: PaymentStatus,
  paidAmount?: number | null
): NormalizedPaymentAmounts => {
  const total = Number.isFinite(amount) && amount > 0 ? roundMoney(amount) : 0;

  if (status === 'paid') return { paidAmount: total, remainingAmount: 0 };
  if (status === 'pending' || status === 'overdue') {
    return { paidAmount: 0, remainingAmount: total };
  }

  const requestedPaid = Number(paidAmount);
  const safePaid = Number.isFinite(requestedPaid)
    ? Math.min(total, Math.max(0, requestedPaid))
    : 0;
  const normalizedPaid = roundMoney(safePaid);
  return {
    paidAmount: normalizedPaid,
    remainingAmount: roundMoney(total - normalizedPaid)
  };
};

export const getPaymentCollectedAmount = (payment: PaymentRecord): number => {
  return normalizePaymentAmounts(
    Number(payment.amount),
    payment.status,
    payment.paidAmount
  ).paidAmount;
};

export const getPaymentOutstandingAmount = (payment: PaymentRecord): number => {
  return normalizePaymentAmounts(
    Number(payment.amount),
    payment.status,
    payment.paidAmount
  ).remainingAmount;
};

export interface PerformanceMetrics {
  roas: number | null;
  cpa: number | null;
  aov: number | null;
}

export const calculatePerformanceMetrics = (
  spend: number,
  orders: number,
  revenue: number
): PerformanceMetrics => ({
  roas: spend > 0 ? Number((revenue / spend).toFixed(2)) : null,
  cpa: orders > 0 ? Number((spend / orders).toFixed(1)) : null,
  aov: orders > 0 ? Number((revenue / orders).toFixed(1)) : null
});

export const formatMetricMoney = (value: number | null): string =>
  value === null ? '' : `${value.toFixed(1)} EGP`;


// Both UIs used to share the same record collection. Accounts always wrote
// agreementId (including an empty string); Financial Tracking never did.
// Legacy ad spend is client-side, not income. Explicit ledger wins on new records.
export const getPaymentLedger = (payment: PaymentRecord): PaymentLedger => {
  if (payment.ledger === 'accounts' || payment.ledger === 'client_financial') return payment.ledger;
  if (payment.category === 'ad_spend') return 'client_financial';
  return Object.prototype.hasOwnProperty.call(payment, 'agreementId') ? 'accounts' : 'client_financial';
};

export const getPaymentActualDate = (payment: PaymentRecord): string =>
  (payment.date || payment.periodEndDate || payment.periodStartDate || payment.createdAt || '').split('T')[0];

// Never use random UUID order or insertion order as the financial timeline.
export const sortPaymentsNewestFirst = (payments: readonly PaymentRecord[]): PaymentRecord[] =>
  [...payments].sort((a, b) =>
    getPaymentActualDate(b).localeCompare(getPaymentActualDate(a))
    || (b.createdAt || '').localeCompare(a.createdAt || '')
    || a.id.localeCompare(b.id)
  );

export const getLedgerPayments = (payments: readonly PaymentRecord[], ledger: PaymentLedger, clientId?: string): PaymentRecord[] =>
  sortPaymentsNewestFirst(payments.filter(payment =>
    getPaymentLedger(payment) === ledger && (clientId === undefined || payment.clientId === clientId)
  ));

// Financial Tracking includes the client's own entries and its Accounts
// payments, as a view of the same records (never a second payment).
export const getClientFinancialPayments = (payments: readonly PaymentRecord[], clientId: string): PaymentRecord[] =>
  sortPaymentsNewestFirst(payments.filter(payment => payment.clientId === clientId));
