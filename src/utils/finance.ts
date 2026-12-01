import { DebtItem } from '../types/stewardship';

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

export interface DebtSnowballRow {
  debt: DebtItem;
  rank: number;
  monthsToPayoff: number;
  payoffYM: string;
  totalInterest: number;
  effectiveFirstRolloverPayment: number;
}

export interface SnowballSimulationResult {
  rows: DebtSnowballRow[];
  totalBalance: number;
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
  const states = ordered.map((d) => ({
    id: d.id,
    balance: d.balance,
    monthlyMin: Math.max(0, d.monthlyPayment),
    rateMonthly: Math.max(0, d.interestRate) / 100 / 12,
    totalInterest: 0,
    payoffMonth: 0,
    paidOff: false,
  }));

  const timeline: { monthIndex: number; ym: string; remainingBalance: number }[] = [
    {
      monthIndex: 0,
      ym: startYM,
      remainingBalance: states.reduce((acc, s) => acc + s.balance, 0),
    },
  ];

  let month = 0;
  while (month < MAX_MONTHS && states.some((s) => !s.paidOff)) {
    month += 1;
    let availableExtra = extraMonthly;

    // 1. Accrue monthly interest and pay minimum payments
    for (const st of states) {
      if (st.paidOff) {
        if (rolloverFreedPayments) {
          availableExtra += st.monthlyMin;
        }
        continue;
      }
      const interest = st.balance * st.rateMonthly;
      st.totalInterest += interest;
      st.balance += interest;

      const pay = Math.min(st.balance, st.monthlyMin);
      st.balance -= pay;

      if (st.monthlyMin > pay && rolloverFreedPayments) {
        availableExtra += st.monthlyMin - pay;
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
      st.payoffMonth = MAX_MONTHS;
    }
  }

  return { states, totalMonths: month, timeline };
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
  const minimumOnlyRun = runPayoffLoop(ordered, 0, false, startYM);

  let cumulativeFreed = Math.max(0, extraMonthly);
  const rows: DebtSnowballRow[] = ordered.map((debt, idx) => {
    const st = snowballRun.states[idx];
    const effectivePayment = debt.monthlyPayment + cumulativeFreed;
    cumulativeFreed += debt.monthlyPayment;
    return {
      debt,
      rank: idx + 1,
      monthsToPayoff: st.payoffMonth,
      payoffYM: addMonthsToYM(startYM, st.payoffMonth),
      totalInterest: Math.round(st.totalInterest),
      effectiveFirstRolloverPayment: effectivePayment,
    };
  });

  const totalBalance = ordered.reduce((acc, d) => acc + d.balance, 0);
  const totalMonthlyBasePayment = ordered.reduce((acc, d) => acc + d.monthlyPayment, 0);
  const totalInterestSnowball = Math.round(
    snowballRun.states.reduce((acc, s) => acc + s.totalInterest, 0)
  );
  const totalInterestMinimumOnly = Math.round(
    minimumOnlyRun.states.reduce((acc, s) => acc + s.totalInterest, 0)
  );

  return {
    rows,
    totalBalance,
    totalMonthlyBasePayment,
    totalMonthlyWithSnowball: totalMonthlyBasePayment + Math.max(0, extraMonthly),
    totalMonthsSnowball: snowballRun.totalMonths,
    totalMonthsMinimumOnly: minimumOnlyRun.totalMonths,
    monthsSaved: Math.max(0, minimumOnlyRun.totalMonths - snowballRun.totalMonths),
    debtFreeYM: addMonthsToYM(startYM, snowballRun.totalMonths),
    totalInterestSnowball,
    totalInterestMinimumOnly,
    interestSaved: Math.max(0, totalInterestMinimumOnly - totalInterestSnowball),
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
