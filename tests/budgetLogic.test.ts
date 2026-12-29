import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BudgetAlarm, BudgetRechargeRecord } from '../types';
import {
  getBudgetRechargeHistory, getBudgetCycleTotals, getBudgetCycleAccountingDate,
  rechargeBudget, recordBudgetCycleSpend
} from '../lib/budgetLogic';

const initial: BudgetAlarm = {
  id: 'campaign', clientId: 'client', brandName: 'Brand',
  amount: 1000, dailyBudget: 100, expectedDays: 10,
  startDate: '2026-11-01', endDate: '2026-11-10',
  createdAt: '2026-11-01', status: 'paused'
};
const cycle = (id: string, startDate: string, endDate: string, amount: number): BudgetRechargeRecord => ({
  id, date: startDate, amount, startDate, endDate, expectedDays: 5, type: 'recharge'
});
const today = '2026-12-29';

test('recharge same campaign preserves confirmed previous cycles and keeps funding out of actual spend', () => {
  const second = rechargeBudget(initial, cycle('second', '2026-11-20', '2026-11-24', 800), today, 650.25, '2026-11-08')!;
  const third = rechargeBudget(second, cycle('third', '2026-12-04', '2026-12-08', 500), today, 700, '2026-11-24')!;
  assert.equal(third.id, initial.id);
  assert.equal(third.status, 'active');
  assert.equal(third.actualSpend, undefined);
  const history = getBudgetRechargeHistory(third);
  assert.deepEqual(history.map(x => x.actualSpend), [650.25, 700, undefined]);
  assert.equal(history[0].endDate, '2026-11-10');
  assert.equal(history[0].actualEndDate, '2026-11-08');
  assert.equal(getBudgetCycleTotals(history).confirmed, 1350.25);
  assert.equal(getBudgetCycleTotals(history).unconfirmedPlanned, 500);
  assert.equal(getBudgetCycleTotals(history, date => date.startsWith('2026-11')).confirmed, 1350.25);
  assert.equal(getBudgetCycleTotals(history, date => date.startsWith('2026-12')).confirmed, 0);
});

test('legacy confirmation applies only to latest cycle, survives recharge and preserves zero', () => {
  const legacy = { ...initial, actualSpend: 0, actualSpendConfirmedAt: '2026-12-01' };
  const next = rechargeBudget(legacy, cycle('second', '2026-12-01', '2026-12-05', 600), today)!;
  assert.equal(getBudgetRechargeHistory(next)[0].actualSpend, 0);
  assert.equal(getBudgetCycleTotals(getBudgetRechargeHistory(next)).confirmedCount, 1);
  assert.equal(getBudgetCycleAccountingDate(getBudgetRechargeHistory(next)[0]), '2026-11-10');
});

test('historical spend can be entered later or corrected without changing current budget or status', () => {
  const next = rechargeBudget(initial, cycle('second', '2026-11-10', '2026-11-14', 600), today, undefined, '2026-11-10')!;
  const oldId = getBudgetRechargeHistory(next)[0].id;
  const saved = { ...next, ...recordBudgetCycleSpend(next, oldId, 300, '2026-11-10', today) };
  assert.equal(saved.status, 'active');
  assert.equal(saved.amount, 600);
  assert.equal(saved.actualSpend, undefined);
  const edited = { ...saved, ...recordBudgetCycleSpend(saved, oldId, 400, '2026-11-10', today) };
  const finalized = { ...edited, ...recordBudgetCycleSpend(edited, 'second', 0, '2026-11-14', today) };
  assert.equal(finalized.status, 'completed');
  assert.equal(finalized.actualSpend, 0);
  assert.deepEqual(getBudgetCycleTotals(getBudgetRechargeHistory(finalized)), {
    confirmed: 400, unconfirmedPlanned: 0, confirmedCount: 2, pendingCount: 0
  });
});

test('same day recharge is allowed but impossible spend dates and negative spend are rejected', () => {
  const nextCycle = cycle('next', '2026-11-10', '2026-11-14', 600);
  assert.ok(rechargeBudget(initial, nextCycle, today, 200, '2026-11-10'));
  assert.equal(rechargeBudget(initial, nextCycle, today, -1, '2026-11-10'), null);
  assert.equal(rechargeBudget(initial, nextCycle, today, 200, '2026-11-11'), null);
  assert.equal(recordBudgetCycleSpend(initial, 'initial-campaign', 200, '2026-10-31', today), null);
});
