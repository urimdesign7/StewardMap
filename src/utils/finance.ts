import { DebtItem, RepaymentPolicy } from '../types/stewardship';

export function formatKRW(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('ko-KR')}원`;
}

export function addMonthsToYM(ym: string, monthsToAdd: number): string {
  const [yStr, mStr] = ym.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  const date = new Date(y, m - 1 + monthsToAdd, 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatYM(ym: string): string {
  const [y, m] = ym.split('-');
  return `${y}년 ${Number(m)}월`;
}

export function getDaysInMonth(ym: string): number {
  const [yStr, mStr] = ym.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return 30;
  }
  return new Date(year, month, 0).getDate();
}

export function addMonthsToDate(dateStr: string, monthsToAdd: number): string {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const startYear = Number(yStr);
  const startMonth = Number(mStr);
  const anchorDay = Number(dStr);
  if (!startYear || !startMonth || !anchorDay) return dateStr;

  const targetMonthDate = new Date(startYear, startMonth - 1 + monthsToAdd, 1);
  const ty = targetMonthDate.getFullYear();
  const tm = targetMonthDate.getMonth() + 1;
  const maxDays = new Date(ty, tm, 0).getDate();
  const clampedDay = Math.min(anchorDay, maxDays);

  return `${ty}-${String(tm).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export type RecurringFrequency = 'monthly' | 'weekly';

export function generateRecurringDates(
  startDate: string,
  endDate: string,
  frequency: RecurringFrequency = 'monthly',
  maxOccurrences = 60
): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return startDate ? [startDate] : [];
  }
  if (endDate < startDate) return [];

  const [sy, sm, sd] = startDate.split('-').map(Number);
  const results: string[] = [];

  for (let i = 0; i < maxOccurrences; i++) {
    let candidate = '';
    if (frequency === 'monthly') {
      const target = new Date(sy, sm - 1 + i, 1);
      const ty = target.getFullYear();
      const tm = target.getMonth() + 1;
      const maxDays = new Date(ty, tm, 0).getDate();
      const day = Math.min(sd, maxDays);
      candidate = `${ty}-${String(tm).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    } else {
      const target = new Date(sy, sm - 1, sd + i * 7);
      const ty = target.getFullYear();
      const tm = target.getMonth() + 1;
      const td = target.getDate();
      candidate = `${ty}-${String(tm).padStart(2, '0')}-${String(td).padStart(2, '0')}`;
    }

    if (candidate > endDate) break;
    results.push(candidate);
  }

  return results;
}

export function monthsUntilDate(fromYM: string, dateStr?: string): number | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [fy, fm] = fromYM.split('-').map(Number);
  const [ty, tm] = dateStr.split('-').map(Number);
  if (!fy || !fm || !ty || !tm) return null;
  return (ty - fy) * 12 + (tm - fm);
}

export function formatDurationKR(totalMonths: number): string {
  const abs = Math.abs(totalMonths);
  const years = Math.floor(abs / 12);
  const months = abs % 12;
  if (years > 0 && months > 0) return `${years}년 ${months}개월`;
  if (years > 0) return `${years}년`;
  return `${months}개월`;
}

export function getDebtPolicy(d: DebtItem): RepaymentPolicy {
  if (d.repaymentPolicy === 'whenever') return 'whenever';
  if (d.repaymentPolicy === 'interest_only') return 'interest_only';
  return 'monthly';
}

export function getMonthlyDebtOutflow(d: DebtItem): number {
  const policy = getDebtPolicy(d);
  if (policy === 'whenever') return 0;
  if (policy === 'interest_only') {
    if (d.monthlyPayment > 0) return Math.round(d.monthlyPayment);
    return Math.round(d.balance * (Math.max(0, d.interestRate) / 100 / 12));
  }
  return Math.max(0, d.monthlyPayment);
}

export interface DebtSnowballRow {
  debt: DebtItem;
  rank: number;
  policy: RepaymentPolicy;
  isAdHoc: boolean;
  isInterestOnly: boolean;
  monthlyOutflow: number;
  isUnscheduled: boolean;
  monthsToPayoff: number;
  payoffYM: string;
  dueDate: string;
  monthsUntilDue: number | null;
  isOverdue: boolean;
  exceedsDueDate: boolean;
  monthsAheadOfDue: number | null;
  totalInterest: number;
  effectiveFirstRolloverPayment: number;
}

export interface SnowballSimulationResult {
  rows: DebtSnowballRow[];
  totalBalance: number;
  adHocCount: number;
  adHocBalance: number;
  interestOnlyCount: number;
  interestOnlyBalance: number;
  totalMonthlyInterestOnlyOutflow: number;
  hasUnscheduledDebts: boolean;
  nearestDueDate: string;
  dueAlertCount: number;
  totalMonthlyBasePayment: number;
  totalMonthlyWithSnowball: number;
  totalMonthsSnowball: number;
  totalMonthsMinimumOnly: number;
  monthsSaved: number;
  debtFreeYM: string;
  totalInterestSnowball: number;
  totalInterestMinimumOnly: number;
  interestSaved: number;
  monthlyTimeline: { monthIndex: number; ym: string; remainingBalance: number }[];
}

function sortDebts(
  debts: DebtItem[],
  mode: 'snowball' | 'avalanche' | 'manual'
): DebtItem[] {
  const copy = [...debts].filter((d) => d.balance > 0);
  if (mode === 'snowball') {
    return copy.sort((a, b) => a.balance - b.balance || b.interestRate - a.interestRate);
  }
  if (mode === 'avalanche') {
    return copy.sort((a, b) => b.interestRate - a.interestRate || a.balance - b.balance);
  }
  return copy.sort((a, b) => a.customPriority - b.customPriority || a.balance - b.balance);
}

function runPayoffLoop(
  ordered: DebtItem[],
  extraMonthly: number,
  rolloverFreedPayments: boolean,
  startYM: string
) {
  const MAX_MONTHS = 360;
  const states = ordered.map((d) => {
    const policy = getDebtPolicy(d);
    return {
      id: d.id,
      policy,
      balance: d.balance,
      monthlyOutflow: getMonthlyDebtOutflow(d),
      rateMonthly: Math.max(0, d.interestRate) / 100 / 12,
      totalInterest: 0,
      payoffMonth: 0,
      paidOff: false,
    };
  });

  const timeline: { monthIndex: number; ym: string; remainingBalance: number }[] = [
    {
      monthIndex: 0,
      ym: startYM,
      remainingBalance: states.reduce((acc, s) => acc + s.balance, 0),
    },
  ];

  let month = 0;
  while (month < MAX_MONTHS && states.some((s) => !s.paidOff)) {
    // Only 'monthly' principal+interest debts reduce principal on their own;
    // 'interest_only' and 'whenever' require extraMonthly or freed rollover cashflow.
    const hasPrincipalPayer = states.some(
      (s) => !s.paidOff && s.policy === 'monthly' && s.monthlyOutflow > 0
    );
    const freedMonthlySum = rolloverFreedPayments
      ? states.reduce((sum, s) => sum + (s.paidOff ? s.monthlyOutflow : 0), 0)
      : 0;

    if (!hasPrincipalPayer && extraMonthly <= 0 && freedMonthlySum <= 0) {
      break;
    }

    month += 1;
    let availableExtra = extraMonthly;

    // 1. Accrue monthly interest and apply regular payments
    for (const st of states) {
      if (st.paidOff) {
        if (rolloverFreedPayments) {
          availableExtra += st.monthlyOutflow;
        }
        continue;
      }

      const interest = st.balance * st.rateMonthly;
      st.totalInterest += interest;

      if (st.policy === 'interest_only') {
        // Monthly interest payment covers accrued interest; principal remains unchanged
        // until extra snowball payment is applied in step 2.
        if (st.balance <= 1) {
          st.balance = 0;
          st.paidOff = true;
          st.payoffMonth = month;
        }
        continue;
      }

      st.balance += interest;
      const pay = Math.min(st.balance, st.monthlyOutflow);
      st.balance -= pay;

      if (st.monthlyOutflow > pay && rolloverFreedPayments) {
        availableExtra += st.monthlyOutflow - pay;
      }

      if (st.balance <= 1) {
        st.balance = 0;
        st.paidOff = true;
        st.payoffMonth = month;
      }
    }

    // 2. Apply snowball extra payment sequentially to highest-priority active debt
    for (const st of states) {
      if (st.paidOff || availableExtra <= 0) continue;
      const extraPay = Math.min(st.balance, availableExtra);
      st.balance -= extraPay;
      availableExtra -= extraPay;

      if (st.balance <= 1) {
        st.balance = 0;
        st.paidOff = true;
        st.payoffMonth = month;
      }
    }

    timeline.push({
      monthIndex: month,
      ym: addMonthsToYM(startYM, month),
      remainingBalance: Math.round(states.reduce((acc, s) => acc + s.balance, 0)),
    });
  }

  for (const st of states) {
    if (!st.paidOff) {
      st.payoffMonth = -1;
    }
  }

  const allPaidOff = states.every((s) => s.paidOff);
  return { states, totalMonths: month, timeline, allPaidOff };
}

export function calculateSnowballSchedule(
  debts: DebtItem[],
  extraMonthly: number,
  startYM: string,
  mode: 'snowball' | 'avalanche' | 'manual'
): SnowballSimulationResult {
  const ordered = sortDebts(debts, mode);
  if (ordered.length === 0) {
    return {
      rows: [],
      totalBalance: 0,
      adHocCount: 0,
      adHocBalance: 0,
      interestOnlyCount: 0,
      interestOnlyBalance: 0,
      totalMonthlyInterestOnlyOutflow: 0,
      hasUnscheduledDebts: false,
      nearestDueDate: '',
      dueAlertCount: 0,
      totalMonthlyBasePayment: 0,
      totalMonthlyWithSnowball: 0,
      totalMonthsSnowball: 0,
      totalMonthsMinimumOnly: 0,
      monthsSaved: 0,
      debtFreeYM: startYM,
      totalInterestSnowball: 0,
      totalInterestMinimumOnly: 0,
      interestSaved: 0,
      monthlyTimeline: [],
    };
  }

  const snowballRun = runPayoffLoop(ordered, Math.max(0, extraMonthly), true, startYM);
  // Compare minimum-only on scheduled principal+interest debts so unscheduled/interest-only debts don't skew baseline
  const scheduledPrincipalOrdered = ordered.filter((d) => getDebtPolicy(d) === 'monthly');
  const minimumOnlyRun =
    scheduledPrincipalOrdered.length > 0
      ? runPayoffLoop(scheduledPrincipalOrdered, 0, false, startYM)
      : { states: [], totalMonths: 0, timeline: [], allPaidOff: false };

  let cumulativeFreed = Math.max(0, extraMonthly);
  const rows: DebtSnowballRow[] = ordered.map((debt, idx) => {
    const st = snowballRun.states[idx];
    const policy = getDebtPolicy(debt);
    const isAdHoc = policy === 'whenever';
    const isInterestOnly = policy === 'interest_only';
    const monthlyOutflow = getMonthlyDebtOutflow(debt);
    const effectivePayment =
      (isInterestOnly ? 0 : monthlyOutflow) + cumulativeFreed;
    cumulativeFreed += monthlyOutflow;
    const isUnscheduled = !st.paidOff || st.payoffMonth < 0;
    const dueDate = debt.dueDate || '';
    const monthsUntilDue = monthsUntilDate(startYM, dueDate);
    const isOverdue = monthsUntilDue !== null && monthsUntilDue < 0;
    const exceedsDueDate =
      monthsUntilDue !== null && !isUnscheduled && st.payoffMonth > monthsUntilDue;
    const monthsAheadOfDue =
      monthsUntilDue !== null && !isUnscheduled ? monthsUntilDue - st.payoffMonth : null;

    return {
      debt,
      rank: idx + 1,
      policy,
      isAdHoc,
      isInterestOnly,
      monthlyOutflow,
      isUnscheduled,
      monthsToPayoff: isUnscheduled ? 0 : st.payoffMonth,
      payoffYM: isUnscheduled ? '' : addMonthsToYM(startYM, st.payoffMonth),
      dueDate,
      monthsUntilDue,
      isOverdue,
      exceedsDueDate,
      monthsAheadOfDue,
      totalInterest: Math.round(st.totalInterest),
      effectiveFirstRolloverPayment: effectivePayment,
    };
  });

  const adHocRows = rows.filter((r) => r.isAdHoc);
  const interestOnlyRows = rows.filter((r) => r.isInterestOnly);
  const adHocCount = adHocRows.length;
  const adHocBalance = adHocRows.reduce((acc, r) => acc + r.debt.balance, 0);
  const interestOnlyCount = interestOnlyRows.length;
  const interestOnlyBalance = interestOnlyRows.reduce((acc, r) => acc + r.debt.balance, 0);
  const totalMonthlyInterestOnlyOutflow = interestOnlyRows.reduce(
    (acc, r) => acc + r.monthlyOutflow,
    0
  );
  const hasUnscheduledDebts = rows.some((r) => r.isUnscheduled);
  const dueDates = rows.map((r) => r.dueDate).filter(Boolean).sort();
  const nearestDueDate = dueDates[0] || '';
  const dueAlertCount = rows.filter((r) => r.isOverdue || r.exceedsDueDate).length;

  const totalBalance = ordered.reduce((acc, d) => acc + d.balance, 0);
  const totalMonthlyBasePayment = rows.reduce((acc, r) => acc + r.monthlyOutflow, 0);
  const totalInterestSnowball = Math.round(
    snowballRun.states.reduce((acc, s) => acc + s.totalInterest, 0)
  );
  const totalInterestMinimumOnly = Math.round(
    minimumOnlyRun.states.reduce((acc, s) => acc + s.totalInterest, 0)
  );

  const monthsSaved =
    snowballRun.allPaidOff && minimumOnlyRun.allPaidOff
      ? Math.max(0, minimumOnlyRun.totalMonths - snowballRun.totalMonths)
      : 0;
  const interestSaved =
    minimumOnlyRun.states.length > 0
      ? Math.max(0, totalInterestMinimumOnly - totalInterestSnowball)
      : 0;

  return {
    rows,
    totalBalance,
    adHocCount,
    adHocBalance,
    interestOnlyCount,
    interestOnlyBalance,
    totalMonthlyInterestOnlyOutflow,
    hasUnscheduledDebts,
    nearestDueDate,
    dueAlertCount,
    totalMonthlyBasePayment,
    totalMonthlyWithSnowball: totalMonthlyBasePayment + Math.max(0, extraMonthly),
    totalMonthsSnowball: snowballRun.totalMonths,
    totalMonthsMinimumOnly: minimumOnlyRun.totalMonths,
    monthsSaved,
    debtFreeYM: hasUnscheduledDebts ? '' : addMonthsToYM(startYM, snowballRun.totalMonths),
    totalInterestSnowball,
    totalInterestMinimumOnly,
    interestSaved,
    monthlyTimeline: snowballRun.timeline,
  };
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
