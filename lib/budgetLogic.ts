import { BudgetAlarm, BudgetRechargeRecord } from '../types';
import { addCalendarDays, differenceInCalendarDays, formatLocalDate } from './dateUtils';

export const calculateBudgetEndDate = (startDate: string, expectedDays: number) => {
  const normalizedDays = Math.max(1, Math.trunc(expectedDays));
  return addCalendarDays(startDate, normalizedDays - 1);
};

export const getBudgetDaysRemaining = (endDate: string, today = formatLocalDate()) =>
  differenceInCalendarDays(endDate, today);

export const isBudgetRechargeUrgent = (
  alarm: BudgetAlarm,
  warningDays = 2,
  today = formatLocalDate()
) => {
  if (alarm.status === 'paused' || alarm.status === 'completed') return false;
  if (alarm.status === 'needs_recharge') return true;
  return getBudgetDaysRemaining(alarm.endDate, today) <= warningDays;
};


// A legacy campaign-level confirmation belongs to the latest cycle only.
// Keep older history intact and synthesize a cycle for pre-history records.
export const hasBudgetActualSpend = (amount: unknown): amount is number =>
  typeof amount === 'number' && Number.isFinite(amount) && amount >= 0;

export const roundBudgetMoney = (amount: number) =>
  Math.round((amount + Number.EPSILON) * 100) / 100;

export const getBudgetRechargeHistory = (budget: BudgetAlarm): BudgetRechargeRecord[] => {
  const history: BudgetRechargeRecord[] = budget.rechargeHistory?.length
    ? [...budget.rechargeHistory]
    : [{
      id: `initial-${budget.id}`,
      date: budget.startDate || budget.createdAt,
      amount: budget.amount,
      expectedDays: budget.expectedDays,
      startDate: budget.startDate,
      endDate: budget.endDate,
      notes: budget.notes,
      type: 'initial'
    }];
  const last = history[history.length - 1];
  history[history.length - 1] = {
    ...last,
    amount: budget.amount,
    dailyBudget: budget.dailyBudget ?? last.dailyBudget,
    plannedTotalBudget: budget.plannedTotalBudget ?? budget.amount,
    expectedDays: budget.expectedDays,
    startDate: budget.startDate,
    endDate: budget.endDate,
    actualSpend: hasBudgetActualSpend(last.actualSpend) ? last.actualSpend
      : hasBudgetActualSpend(budget.actualSpend) ? budget.actualSpend : undefined,
    actualSpendConfirmedAt: last.actualSpendConfirmedAt ?? budget.actualSpendConfirmedAt
  };
  return history;
};

// Attribute a cycle's complete spend to the day it ended, not the day it was entered.
// For legacy confirmations use the earlier of scheduled end and confirmation.
export const getBudgetCycleAccountingDate = (cycle: BudgetRechargeRecord): string =>
  cycle.actualEndDate || (cycle.actualSpendConfirmedAt && cycle.actualSpendConfirmedAt < cycle.endDate
    ? cycle.actualSpendConfirmedAt : cycle.endDate) || cycle.startDate;

export const getBudgetCycleTotals = (
  history: BudgetRechargeRecord[],
  inPeriod: (date: string) => boolean = () => true
) => {
  let confirmed = 0;
  let unconfirmedPlanned = 0;
  let confirmedCount = 0;
  let pendingCount = 0;
  for (const cycle of history) {
    if (!inPeriod(getBudgetCycleAccountingDate(cycle))) continue;
    if (hasBudgetActualSpend(cycle.actualSpend)) {
      confirmed += cycle.actualSpend;
      confirmedCount++;
    } else {
      unconfirmedPlanned += Number(cycle.plannedTotalBudget ?? cycle.amount) || 0;
      pendingCount++;
    }
  }
  return {
    confirmed: roundBudgetMoney(confirmed), unconfirmedPlanned: roundBudgetMoney(unconfirmedPlanned),
    confirmedCount, pendingCount
  };
};

export const recordBudgetCycleSpend = (
  budget: BudgetAlarm, cycleId: string, amount: number, actualEndDate: string, today: string
): Partial<BudgetAlarm> | null => {
  const history = getBudgetRechargeHistory(budget);
  const index = history.findIndex(cycle => cycle.id === cycleId);
  if (index < 0 || !hasBudgetActualSpend(amount)) return null;
  const cycle = history[index];
  const next = history[index + 1];
  if (!actualEndDate || actualEndDate < cycle.startDate || actualEndDate > today
      || (next && actualEndDate > next.startDate)) return null;
  const spend = roundBudgetMoney(amount);
  history[index] = { ...cycle, actualSpend: spend, actualEndDate, actualSpendConfirmedAt: today };
  return index === history.length - 1
    ? { rechargeHistory: history, actualSpend: spend, actualSpendConfirmedAt: today, status: 'completed' }
    : { rechargeHistory: history };
};

export const rechargeBudget = (
  budget: BudgetAlarm, newCycle: BudgetRechargeRecord, today: string,
  previousActualSpend?: number, previousActualEndDate?: string
): BudgetAlarm | null => {
  const history = getBudgetRechargeHistory(budget);
  const previous = history[history.length - 1];
  if (newCycle.startDate < previous.startDate) return null;
  if (previousActualSpend !== undefined && !hasBudgetActualSpend(previousActualSpend)) return null;
  if (previousActualEndDate && (previousActualEndDate < previous.startDate
      || previousActualEndDate > today || previousActualEndDate > newCycle.startDate)) return null;
  if (previousActualSpend !== undefined && !previousActualEndDate) return null;
  history[history.length - 1] = {
    ...previous,
    actualSpend: previousActualSpend === undefined ? previous.actualSpend : roundBudgetMoney(previousActualSpend),
    actualSpendConfirmedAt: previousActualSpend === undefined ? previous.actualSpendConfirmedAt : today,
    actualEndDate: previousActualEndDate || previous.actualEndDate
  };
  const notes = newCycle.notes ? `${budget.notes ? budget.notes + '\n' : ''}[إعادة شحن ${today}]: ${newCycle.notes}` : budget.notes;
  return {
    ...budget,
    amount: newCycle.amount,
    dailyBudget: newCycle.dailyBudget,
    plannedTotalBudget: newCycle.plannedTotalBudget ?? newCycle.amount,
    actualSpend: undefined,
    actualSpendConfirmedAt: undefined,
    startDate: newCycle.startDate,
    expectedDays: newCycle.expectedDays,
    endDate: newCycle.endDate,
    status: 'active',
    notes,
    rechargesCount: history.length,
    lastRechargedAt: today,
    pausedAt: undefined,
    totalPausedDays: 0,
    rechargeHistory: [...history, { ...newCycle, notes: newCycle.notes || 'إعادة شحن الميزانية' }]
  };
};
