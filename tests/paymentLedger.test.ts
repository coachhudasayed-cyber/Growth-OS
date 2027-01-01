import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PaymentRecord } from '../types';
import {
  getLedgerPayments, getClientFinancialPayments, getPaymentActualDate, getPaymentLedger, getPaymentCollectedAmount,
  getPaymentOutstandingAmount, sortPaymentsNewestFirst
} from '../lib/financialLogic';

const payment = (id: string, fields: Partial<PaymentRecord> = {}): PaymentRecord => ({
  id, clientId: 'brand-a', brandName: 'Brand A', date: '2026-12-01', amount: 100,
  method: 'cash', status: 'paid', ...fields
});

test('legacy account and client payment sources are classified separately', () => {
  const oldAccount = payment('account', { agreementId: 'agr-1', category: 'media_buying_fees' });
  const oldClient = payment('client', { category: 'media_buying_fees', amount: 500 });
  const emptyAgreement = payment('account-without-contract', { agreementId: '' });
  const legacyAdSpend = payment('ad', { agreementId: 'agr-1', category: 'ad_spend' });
  assert.equal(getPaymentLedger(oldAccount), 'accounts');
  assert.equal(getPaymentLedger(oldClient), 'client_financial');
  assert.equal(getPaymentLedger(emptyAgreement), 'accounts');
  assert.equal(getPaymentLedger(legacyAdSpend), 'client_financial');
  const records = [oldClient, legacyAdSpend, oldAccount, emptyAgreement];
  assert.equal(getLedgerPayments(records, 'accounts').reduce((s, p) => s + getPaymentCollectedAmount(p), 0), 200);
  assert.equal(getLedgerPayments(records, 'client_financial').reduce((s, p) => s + getPaymentCollectedAmount(p), 0), 600);
});

test('new explicit ledger takes precedence and account-only entries can have no agreement', () => {
  const account = payment('account', { ledger: 'accounts', amount: 300, status: 'partial', paidAmount: 150 });
  const brandA = payment('brand-a', { ledger: 'client_financial', agreementId: 'legacy-link', amount: 400 });
  const brandB = payment('brand-b', { ledger: 'client_financial', clientId: 'brand-b', amount: 900 });
  const records = [account, brandA, brandB];
  assert.deepEqual(getLedgerPayments(records, 'accounts').map(p => p.id), ['account']);
  assert.deepEqual(getLedgerPayments(records, 'client_financial', 'brand-a').map(p => p.id), ['brand-a']);
  assert.equal(getLedgerPayments(records, 'accounts').reduce((s, p) => s + getPaymentOutstandingAmount(p), 0), 150);
});

test('ordering uses the payment date, stable ties and a legacy date fallback, without mutating input', () => {
  const records = [
    payment('old', { date: '2026-11-30' }),
    payment('same-old', { date: '2027-01-01', createdAt: '2027-01-01T08:00:00Z' }),
    payment('new', { date: '2027-01-04' }),
    payment('same-new', { date: '2027-01-01', createdAt: '2027-01-01T10:00:00Z' }),
    payment('fallback', { date: '', periodEndDate: '2026-12-25' })
  ];
  assert.deepEqual(sortPaymentsNewestFirst(records).map(p => p.id), ['new','same-new','same-old','fallback','old']);
  assert.equal(records[0].id, 'old');
  assert.equal(getPaymentActualDate(records[4]), '2026-12-25');
});

test('Accounts is a one-way mirror into each client’s Financial Tracking, without copies', () => {
  const account = payment('account', { ledger: 'accounts', date: '2027-01-01', amount: 500 });
  const legacy = payment('legacy-account', { agreementId: '', date: '2026-12-28', amount: 300 });
  const client = payment('team', { ledger: 'client_financial', date: '2027-01-02', amount: 200 });
  const other = payment('other', { ledger: 'accounts', clientId: 'brand-b' });
  const records = [legacy, account, client, other];
  const accounts = getLedgerPayments(records, 'accounts');
  const financial = getClientFinancialPayments(records, 'brand-a');
  assert.deepEqual(accounts.map(p => p.id), ['account', 'legacy-account', 'other']);
  assert.deepEqual(financial.map(p => p.id), ['team', 'account', 'legacy-account']);
  assert.equal(financial[1], account);
  assert.equal(financial.reduce((sum, p) => sum + getPaymentCollectedAmount(p), 0), 1000);
  assert.equal(accounts.some(p => p.id === 'team'), false);
  assert.deepEqual(getClientFinancialPayments(records, 'brand-b').map(p => p.id), ['other']);
  const updated = records.map(p => p.id === 'account' ? { ...p, amount: 750 } : p);
  assert.equal(getClientFinancialPayments(updated, 'brand-a').find(p => p.id === 'account')?.amount, 750);
  assert.equal(getClientFinancialPayments(updated.filter(p => p.id !== 'account'), 'brand-a').some(p => p.id === 'account'), false);
});
