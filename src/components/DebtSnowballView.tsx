import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Coins,
  Download,
  Edit3,
  Percent,
  Plus,
  Snowflake,
  Trash2,
  X,
} from 'lucide-react';
import { DebtItem, RepaymentPolicy, StewardshipAppState } from '../types/stewardship';
import {
  calculateSnowballSchedule,
  downloadCSV,
  formatDurationKR,
  formatKRW,
  formatYM,
  getDebtPolicy,
  getMonthlyDebtOutflow,
} from '../utils/finance';

interface DebtSnowballViewProps {
  state: StewardshipAppState;
  onAddDebt: (debt: Omit<DebtItem, 'id'>) => void;
  onUpdateDebt: (debt: DebtItem) => void;
  onDeleteDebt: (id: string) => void;
  onRecordPayment: (
    id: string,
    payAmount: number,
    options?: { interestOnly?: boolean; recordInLedger?: boolean }
  ) => void;
  onChangeSnowballExtra: (amount: number) => void;
  onChangeSnowballMode: (mode: 'snowball' | 'avalanche' | 'manual') => void;
}

const DEBT_TYPE_PRESETS: { label: string; policy: RepaymentPolicy; defaultRate: string }[] = [
  { label: '아파트 담보대출', policy: 'monthly', defaultRate: '4.2' },
  { label: '신용대출 (원리금)', policy: 'monthly', defaultRate: '5.5' },
  { label: '만기일시/거치대출', policy: 'interest_only', defaultRate: '4.8' },
  { label: '마이너스 통장', policy: 'interest_only', defaultRate: '5.2' },
  { label: '지인 차용', policy: 'whenever', defaultRate: '0' },
  { label: '가족 차용', policy: 'whenever', defaultRate: '0' },
  { label: '카드 할부', policy: 'monthly', defaultRate: '14.5' },
  { label: '학자금 대출', policy: 'monthly', defaultRate: '1.7' },
];

export const DebtSnowballView: React.FC<DebtSnowballViewProps> = ({
  state,
  onAddDebt,
  onUpdateDebt,
  onDeleteDebt,
  onRecordPayment,
  onChangeSnowballExtra,
  onChangeSnowballMode,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creditor, setCreditor] = useState('');
  const [debtType, setDebtType] = useState('신용대출 (원리금)');
  const [repaymentPolicy, setRepaymentPolicy] = useState<RepaymentPolicy>('monthly');
  const [balanceStr, setBalanceStr] = useState('');
  const [monthlyStr, setMonthlyStr] = useState('');
  const [rateStr, setRateStr] = useState('0');
  const [priorityStr, setPriorityStr] = useState('1');
  const [dueDate, setDueDate] = useState('');
  const [memo, setMemo] = useState('');

  // Custom / Interest-only / Ad-hoc payment modal state
  const [paymentModal, setPaymentModal] = useState<{
    debt: DebtItem;
    suggestedAmount: number;
  } | null>(null);
  const [paymentMode, setPaymentMode] = useState<'principal' | 'interest_only'>('principal');
  const [paymentAmountStr, setPaymentAmountStr] = useState('');
  const [recordInLedger, setRecordInLedger] = useState(true);

  const sim = useMemo(
    () =>
      calculateSnowballSchedule(
        state.debts,
        state.snowballExtraMonthly,
        state.selectedMonth,
        state.snowballMode
      ),
    [state.debts, state.snowballExtraMonthly, state.selectedMonth, state.snowballMode]
  );

  const estimatedMonthlyInterest = useMemo(() => {
    const bal = Number(balanceStr.replace(/,/g, '')) || 0;
    const rate = Number(rateStr) || 0;
    if (bal <= 0 || rate <= 0) return 0;
    return Math.round(bal * (rate / 100 / 12));
  }, [balanceStr, rateStr]);

  const resetForm = () => {
    setEditingId(null);
    setCreditor('');
    setDebtType('신용대출 (원리금)');
    setRepaymentPolicy('monthly');
    setBalanceStr('');
    setMonthlyStr('');
    setRateStr('0');
    setPriorityStr(String(state.debts.length + 1));
    setDueDate('');
    setMemo('');
  };

  const handleSelectPreset = (preset: {
    label: string;
    policy: RepaymentPolicy;
    defaultRate: string;
  }) => {
    setDebtType(preset.label);
    setRepaymentPolicy(preset.policy);
    if (preset.policy === 'whenever') {
      setMonthlyStr('0');
      setRateStr('0');
    } else {
      const nextRate = !rateStr || rateStr === '0' ? preset.defaultRate : rateStr;
      if (!rateStr || rateStr === '0') {
        setRateStr(preset.defaultRate);
      }
      if (preset.policy === 'interest_only') {
        const bal = Number(balanceStr.replace(/,/g, '')) || 0;
        const est = Math.round(bal * ((Number(nextRate) || 0) / 100 / 12));
        if (est > 0 && (!monthlyStr || monthlyStr === '0')) {
          setMonthlyStr(String(est));
        }
      } else if (monthlyStr === '0') {
        setMonthlyStr('');
      }
    }
  };

  const handlePolicyChange = (policy: RepaymentPolicy) => {
    setRepaymentPolicy(policy);
    if (policy === 'whenever') {
      setMonthlyStr('0');
      if (!rateStr) setRateStr('0');
    } else if (policy === 'interest_only') {
      if ((!monthlyStr || monthlyStr === '0') && estimatedMonthlyInterest > 0) {
        setMonthlyStr(String(estimatedMonthlyInterest));
      } else if (monthlyStr === '0') {
        setMonthlyStr('');
      }
    } else if (monthlyStr === '0') {
      setMonthlyStr('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const balance = Number(balanceStr.replace(/,/g, ''));
    const rawMonthly = Number(monthlyStr.replace(/,/g, '') || '0');
    const monthlyPayment =
      repaymentPolicy === 'whenever'
        ? 0
        : repaymentPolicy === 'interest_only' && rawMonthly <= 0
        ? estimatedMonthlyInterest
        : rawMonthly;
    const rawRate = Number(rateStr || '0');
    const interestRate = Number.isNaN(rawRate) ? NaN : Math.round(rawRate * 100) / 100;
    const customPriority = Number(priorityStr) || 1;
    if (
      !creditor.trim() ||
      Number.isNaN(balance) ||
      balance < 0 ||
      (repaymentPolicy === 'monthly' && (Number.isNaN(monthlyPayment) || monthlyPayment <= 0)) ||
      (repaymentPolicy === 'interest_only' && (Number.isNaN(monthlyPayment) || monthlyPayment < 0)) ||
      Number.isNaN(interestRate)
    ) {
      return;
    }

    const defaultTypeLabel =
      repaymentPolicy === 'whenever'
        ? '지인 차용'
        : repaymentPolicy === 'interest_only'
        ? '만기일시/거치대출'
        : '일반대출';

    const payload: Omit<DebtItem, 'id'> = {
      creditor: creditor.trim(),
      debtType: debtType.trim() || defaultTypeLabel,
      repaymentPolicy,
      balance,
      monthlyPayment,
      interestRate,
      customPriority,
      dueDate: dueDate || undefined,
      memo: memo.trim() || undefined,
    };

    if (editingId) {
      onUpdateDebt({ id: editingId, ...payload });
    } else {
      onAddDebt(payload);
    }
    resetForm();
    setShowForm(false);
  };

  const startEdit = (d: DebtItem) => {
    const policy = getDebtPolicy(d);
    setEditingId(d.id);
    setCreditor(d.creditor);
    setDebtType(d.debtType);
    setRepaymentPolicy(policy);
    setBalanceStr(String(d.balance));
    setMonthlyStr(String(policy === 'whenever' ? 0 : d.monthlyPayment));
    setRateStr(String(d.interestRate));
    setPriorityStr(String(d.customPriority));
    setDueDate(d.dueDate || '');
    setMemo(d.memo || '');
    setShowForm(true);
  };

  const openPaymentModal = (debt: DebtItem, suggestedAmount: number) => {
    const policy = getDebtPolicy(debt);
    setPaymentModal({ debt, suggestedAmount });
    setRecordInLedger(true);
    if (policy === 'interest_only') {
      const interestAmt = getMonthlyDebtOutflow(debt);
      setPaymentMode('interest_only');
      setPaymentAmountStr(interestAmt > 0 ? String(interestAmt) : '');
    } else if (policy === 'whenever') {
      setPaymentMode('principal');
      setPaymentAmountStr('');
    } else {
      setPaymentMode('principal');
      setPaymentAmountStr(String(Math.min(debt.balance, Math.max(0, suggestedAmount))));
    }
  };

  const handleSwitchModalMode = (mode: 'principal' | 'interest_only') => {
    if (!paymentModal) return;
    setPaymentMode(mode);
    if (mode === 'interest_only') {
      const interestAmt = getMonthlyDebtOutflow(paymentModal.debt);
      setPaymentAmountStr(interestAmt > 0 ? String(interestAmt) : '');
    } else {
      setPaymentAmountStr('');
    }
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModal) return;
    const payAmount = Number(paymentAmountStr.replace(/,/g, ''));
    if (!Number.isFinite(payAmount) || payAmount <= 0) return;
    onRecordPayment(paymentModal.debt.id, payAmount, {
      interestOnly: paymentMode === 'interest_only',
      recordInLedger: paymentMode === 'principal' ? recordInLedger : true,
    });
    setPaymentModal(null);
    setPaymentAmountStr('');
  };

  const handleExportCSV = () => {
    const headers = [
      '순위',
      '채권자',
      '부채종류',
      '상환정책',
      '대출잔액',
      '월납부액(원리금/이자)',
      '이자율(%)',
      '부채완납예정일',
      '상환기한(만기일)',
      '예상총이자',
    ];
    const rows = sim.rows.map((r) => [
      r.rank,
      r.debt.creditor,
      r.debt.debtType,
      r.isAdHoc
        ? '돈 생길 때마다 상환'
        : r.isInterestOnly
        ? '매월 이자만 납부'
        : '매월 원리금 상환',
      r.debt.balance,
      r.monthlyOutflow,
      r.debt.interestRate.toFixed(2),
      r.isUnscheduled
        ? r.isInterestOnly
          ? '거치/원금유지'
          : '수시 상환'
        : r.payoffYM,
      r.dueDate || '-',
      r.totalInterest,
    ]);
    downloadCSV(`개인부채목록_눈덩이전략_${state.selectedMonth}.csv`, headers, rows);
  };

  // Sample timeline bars (up to 12 checkpoints)
  const timelineBars = useMemo(() => {
    const tl = sim.monthlyTimeline;
    if (tl.length <= 1) return [];
    const step = Math.max(1, Math.floor((tl.length - 1) / 10));
    const sampled = [];
    for (let i = 0; i < tl.length; i += step) {
      sampled.push(tl[i]);
    }
    if (sampled[sampled.length - 1] !== tl[tl.length - 1]) {
      sampled.push(tl[tl.length - 1]);
    }
    return sampled;
  }, [sim.monthlyTimeline]);

  const monthlyPrincipalCount = sim.rows.filter((r) => r.policy === 'monthly').length;
  const countBreakdown = [
    monthlyPrincipalCount > 0 ? `원리금 ${monthlyPrincipalCount}건` : null,
    sim.interestOnlyCount > 0 ? `이자만 ${sim.interestOnlyCount}건` : null,
    sim.adHocCount > 0 ? `수시 ${sim.adHocCount}건` : null,
  ].filter(Boolean);
  const principalMonthlyBase =
    sim.totalMonthlyBasePayment - sim.totalMonthlyInterestOnlyOutflow;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-amber-700">DEBT SNOWBALL STRATEGY</p>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">
            개인 부채목록 및 눈덩이 전략
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            잠언 22:7(“빚진 자는 채주의 종이 되느니라”)을 기억하며, 원리금 상환 · 월 이자만 납부(거치) · 지인 수시 상환 부채를 한눈에 관리합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            부채목록 CSV
          </button>
          <button
            type="button"
            onClick={() => {
              if (showForm && editingId) resetForm();
              setShowForm(!showForm);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showForm ? '입력창 닫기' : '부채 항목 추가'}
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">남은 총 부채잔액</p>
          <p className="mt-1.5 text-xl font-bold text-slate-900 font-mono-num">
            {formatKRW(sim.totalBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono-num">
            {countBreakdown.length > 0
              ? countBreakdown.join(' · ')
              : `등록 부채 ${sim.rows.length}건`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">월 정기 상환 투입액</p>
          <p className="mt-1.5 text-xl font-bold text-slate-900 font-mono-num">
            {formatKRW(sim.totalMonthlyWithSnowball)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono-num">
            {sim.totalMonthlyInterestOnlyOutflow > 0
              ? `원리금 ${formatKRW(principalMonthlyBase)} · 이자만 ${formatKRW(
                  sim.totalMonthlyInterestOnlyOutflow
                )} + 추가 ${formatKRW(state.snowballExtraMonthly)}`
              : `정기 ${formatKRW(sim.totalMonthlyBasePayment)} + 추가 ${formatKRW(
                  state.snowballExtraMonthly
                )}`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">예상 완납 · 상환 기한</p>
          <p className="mt-1.5 text-xl font-bold text-emerald-800 font-mono-num">
            {sim.rows.length === 0
              ? '부채 없음'
              : sim.hasUnscheduledDebts
              ? sim.interestOnlyCount > 0 && sim.adHocCount === 0
                ? sim.interestOnlyCount === sim.rows.length
                  ? '이자만 납부 중'
                  : '거치 · 이자만 병행'
                : sim.adHocCount === sim.rows.length
                ? '수시 상환 진행'
                : '거치 · 수시 병행'
              : formatYM(sim.debtFreeYM)}
          </p>
          <p
            className={`mt-1 text-xs font-mono-num ${
              sim.dueAlertCount > 0 ? 'text-red-700 font-semibold' : 'text-slate-600'
            }`}
          >
            {sim.rows.length === 0
              ? '모든 부채 완납'
              : sim.dueAlertCount > 0
              ? `상환 기한 주의 ${sim.dueAlertCount}건 · 최단 기한 ${sim.nearestDueDate.replace(
                  /-/g,
                  '.'
                )}`
              : sim.hasUnscheduledDebts
              ? [
                  sim.interestOnlyCount > 0
                    ? `거치 원금 ${formatKRW(sim.interestOnlyBalance)}`
                    : null,
                  sim.adHocCount > 0 ? `수시 잔액 ${formatKRW(sim.adHocBalance)}` : null,
                  sim.nearestDueDate
                    ? `최단 기한 ${sim.nearestDueDate.replace(/-/g, '.')}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : `총 ${sim.totalMonthsSnowball}개월 소요 (${sim.monthsSaved}개월 단축)`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">눈덩이 전략 이자 절감액</p>
          <p className="mt-1.5 text-xl font-bold text-emerald-700 font-mono-num">
            {formatKRW(sim.interestSaved)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono-num">
            예상 총 이자 {formatKRW(sim.totalInterestSnowball)}
          </p>
        </div>
      </div>

      {/* Strategy Control Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Snowflake className="w-4 h-4 text-sky-700" />
            <span>상환 우선순위 방식 선택</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeSnowballMode('snowball')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                state.snowballMode === 'snowball'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              눈덩이 전략 (잔액 적은 순)
            </button>
            <button
              type="button"
              onClick={() => onChangeSnowballMode('avalanche')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                state.snowballMode === 'avalanche'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              눈사태 전략 (이자율 높은 순)
            </button>
            <button
              type="button"
              onClick={() => onChangeSnowballMode('manual')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                state.snowballMode === 'manual'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              직접 지정 우선순위
            </button>
          </div>
        </div>

        <div className="flex-1 max-w-md space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">매월 눈덩이 추가 상환액</span>
            <span className="font-mono-num font-bold text-emerald-700">
              {formatKRW(state.snowballExtraMonthly)} / 월
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={1500000}
              step={50000}
              value={Math.min(1500000, state.snowballExtraMonthly)}
              onChange={(e) => onChangeSnowballExtra(Number(e.target.value))}
              className="flex-1 accent-emerald-700 cursor-pointer"
            />
            <input
              type="number"
              min={0}
              step={10000}
              value={state.snowballExtraMonthly}
              onChange={(e) => onChangeSnowballExtra(Math.max(0, Number(e.target.value) || 0))}
              className="w-28 px-2.5 py-1.5 text-right text-xs font-mono-num border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Add / Edit Debt Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-emerald-300 rounded-xl p-5 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {editingId ? '부채 정보 수정' : '새 개인 부채 등록'}
            </h3>
            <span className="text-xs text-slate-500">
              원리금 균등 · 매월 이자만 납부(국민은행 마이너스통장/거치) · 지인 수시 상환 중 선택하세요.
            </span>
          </div>

          {/* Debt Type Quick Presets + 3-Way Repayment Policy Selector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="lg:col-span-6 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                부채 종류 빠른 선택 (직접 입력 가능)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DEBT_TYPE_PRESETS.map((preset) => {
                  const selected = debtType === preset.label;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">상환 정책</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handlePolicyChange('monthly')}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    repaymentPolicy === 'monthly'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                  <span>매월 원리금 상환</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePolicyChange('interest_only')}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    repaymentPolicy === 'interest_only'
                      ? 'bg-sky-700 text-white border-sky-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Percent className="w-3.5 h-3.5 shrink-0" />
                  <span>매월 이자만 납부</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePolicyChange('whenever')}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    repaymentPolicy === 'whenever'
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5 shrink-0" />
                  <span>돈 생길 때마다</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">채권자</label>
              <input
                type="text"
                required
                value={creditor}
                onChange={(e) => setCreditor(e.target.value)}
                placeholder={
                  repaymentPolicy === 'whenever'
                    ? '예: 홍길동 형제, 직장 동료'
                    : '예: 국민은행, 신한카드'
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">부채 종류</label>
              <input
                type="text"
                value={debtType}
                onChange={(e) => setDebtType(e.target.value)}
                placeholder="예: 만기일시대출, 신용대출"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                남은 부채잔액 (원)
              </label>
              <input
                type="number"
                required
                min={0}
                value={balanceStr}
                onChange={(e) => setBalanceStr(e.target.value)}
                placeholder="10000000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-600">
                  {repaymentPolicy === 'interest_only' ? '월 납부 이자 (원)' : '월상환액 (원)'}
                </label>
                {repaymentPolicy === 'interest_only' && estimatedMonthlyInterest > 0 && (
                  <button
                    type="button"
                    onClick={() => setMonthlyStr(String(estimatedMonthlyInterest))}
                    className="text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer"
                  >
                    자동 계산
                  </button>
                )}
              </div>
              {repaymentPolicy === 'whenever' ? (
                <div className="w-full px-3 py-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg leading-5">
                  고정액 없음 (수시 상환)
                </div>
              ) : (
                <>
                  <input
                    type="number"
                    required={repaymentPolicy === 'monthly'}
                    min={repaymentPolicy === 'interest_only' ? 0 : 1000}
                    value={monthlyStr}
                    onChange={(e) => setMonthlyStr(e.target.value)}
                    placeholder={
                      repaymentPolicy === 'interest_only'
                        ? estimatedMonthlyInterest > 0
                          ? String(estimatedMonthlyInterest)
                          : '40000'
                        : '250000'
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
                  />
                  {repaymentPolicy === 'interest_only' && (
                    <p className="text-[11px] text-sky-700 mt-1 font-mono-num">
                      {estimatedMonthlyInterest > 0
                        ? `예상 월 이자 ${formatKRW(estimatedMonthlyInterest)} · 원금 유지`
                        : '이자만 납부 시 원금은 줄어들지 않습니다'}
                    </p>
                  )}
                </>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">연 이자율 (%)</label>
              <input
                type="number"
                required
                min={0}
                max={40}
                step={0.01}
                value={rateStr}
                onChange={(e) => setRateStr(e.target.value)}
                placeholder="4.45"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">지정 우선순위</label>
              <input
                type="number"
                min={1}
                value={priorityStr}
                onChange={(e) => setPriorityStr(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="sm:w-52 w-full">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="debt-due-date"
                  className="block text-xs font-medium text-slate-600"
                >
                  갚는 기한 / 만기일 (선택)
                </label>
                {dueDate && (
                  <button
                    type="button"
                    onClick={() => setDueDate('')}
                    className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    초기화
                  </button>
                )}
              </div>
              <input
                id="debt-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
              />
            </div>
            <div className="flex-1 w-full">
              <label className="block text-xs font-medium text-slate-600 mb-1">메모 (선택)</label>
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder={
                  repaymentPolicy === 'whenever'
                    ? '예: 보너스나 여유자금 생길 때마다 우선 상환 약속'
                    : repaymentPolicy === 'interest_only'
                    ? '예: 국민은행 거치기간 매월 이자만 납부 · 만기 전 상환 계획'
                    : '예: 아파트 담보대출 30년 만기 · 중도상환수수료 여부'
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
            >
              {editingId ? '수정 저장' : '부채 등록'}
            </button>
          </div>
        </form>
      )}

      {/* Debt Snowball Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {sim.rows.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <p className="text-base font-semibold text-emerald-800">
              등록된 잔여 부채가 없습니다!
            </p>
            <p className="text-sm text-slate-500">
              모든 부채를 상환하셨거나, 상환 계획을 세울 부채(원리금 · 이자만 납부 · 지인 차용 등)를 등록해 보세요.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-3 pl-3.5 pr-2 text-center font-semibold whitespace-nowrap">순위</th>
                  <th className="py-3 px-3 min-w-[200px] w-full text-left font-semibold whitespace-nowrap leading-snug">
                    <div>채권자</div>
                    <div className="text-[11px] font-medium text-slate-500">부채종류</div>
                    <div className="text-[11px] font-medium text-slate-500">상환정책</div>
                  </th>
                  <th className="py-3 px-2.5 text-right font-semibold whitespace-nowrap">남은 잔액</th>
                  <th className="py-3 px-2.5 text-right font-semibold whitespace-nowrap leading-snug">
                    <div>월 납부액</div>
                    <div className="text-[11px] font-medium text-slate-500">정책</div>
                  </th>
                  <th className="py-3 px-2.5 text-right font-semibold whitespace-nowrap">이자율</th>
                  <th className="py-3 px-2.5 text-right font-semibold whitespace-nowrap leading-snug">
                    <div>눈덩이 가속</div>
                    <div className="text-[11px] font-medium text-slate-500">상환액</div>
                  </th>
                  <th className="py-3 px-2.5 text-center font-semibold whitespace-nowrap leading-snug">
                    <div>완납 예정</div>
                    <div className="text-[11px] font-medium text-slate-500">상환 기한</div>
                  </th>
                  <th className="py-3 px-2.5 text-right font-semibold whitespace-nowrap">예상 이자</th>
                  <th className="py-3 pl-2 pr-3.5 text-right font-semibold whitespace-nowrap">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sim.rows.map((row) => {
                  const isFirst = row.rank === 1;
                  return (
                    <tr
                      key={row.debt.id}
                      className={isFirst ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3 pl-3.5 pr-2 text-center font-mono-num whitespace-nowrap">
                        <span
                          className={`inline-block font-bold ${
                            isFirst ? 'text-amber-700' : 'text-slate-700'
                          }`}
                        >
                          {row.rank}
                        </span>
                        {isFirst && (
                          <p className="text-[11px] font-medium text-amber-700">집중 상환</p>
                        )}
                      </td>
                      <td className="py-3 px-3 min-w-[200px]">
                        <div className="space-y-0.5 leading-snug">
                          <p className="font-semibold text-slate-900">{row.debt.creditor}</p>
                          <p className="text-xs text-slate-500">
                            {row.debt.debtType}
                            {row.debt.memo ? ` · ${row.debt.memo}` : ''}
                          </p>
                          <p
                            className={`text-[11px] font-medium ${
                              row.isAdHoc
                                ? 'text-amber-700'
                                : row.isInterestOnly
                                ? 'text-sky-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {row.isAdHoc
                              ? '돈 생길 때마다 상환'
                              : row.isInterestOnly
                              ? '매월 이자만 납부'
                              : '매월 원리금 상환'}
                          </p>
                        </div>
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                        {Math.round(row.debt.balance).toLocaleString('ko-KR')}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono-num whitespace-nowrap">
                        {row.isAdHoc ? (
                          <span className="text-xs font-medium text-amber-700">
                            고정액 없음 (수시)
                          </span>
                        ) : row.isInterestOnly ? (
                          <div>
                            <span className="text-sky-700 font-medium">
                              {Math.round(row.monthlyOutflow).toLocaleString('ko-KR')}
                            </span>
                            <p className="text-[11px] text-sky-600">이자만 (원금 유지)</p>
                          </div>
                        ) : (
                          <span className="text-slate-700">
                            {Math.round(row.debt.monthlyPayment).toLocaleString('ko-KR')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono-num text-slate-700 whitespace-nowrap">
                        {row.debt.interestRate.toFixed(2)}%
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono-num font-medium whitespace-nowrap">
                        {row.isUnscheduled ? (
                          row.isInterestOnly &&
                          row.dueDate &&
                          (row.monthsUntilDue ?? 0) > 0 ? (
                            <div>
                              <span className="text-xs text-sky-700 font-semibold">
                                월 {formatKRW(Math.round(row.debt.balance / (row.monthsUntilDue ?? 1)))}
                              </span>
                              <p className="text-[11px] text-slate-500 font-normal">
                                기한 내 원금 적립 시
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500 font-normal">
                              {row.isInterestOnly ? '추가 상환 필요' : '여유자금 발생 시'}
                            </span>
                          )
                        ) : (
                          <span className="text-emerald-700">
                            {formatKRW(row.effectiveFirstRolloverPayment)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2.5 text-center font-mono-num whitespace-nowrap">
                        {row.isUnscheduled ? (
                          row.isInterestOnly ? (
                            <>
                              <span className="text-xs font-semibold text-sky-800">원금 유지</span>
                              <p className="text-[11px] text-slate-500">이자만 납부 중</p>
                            </>
                          ) : (
                            <>
                              <span className="text-xs font-semibold text-amber-800">수시 상환</span>
                              <p className="text-[11px] text-slate-500">여유자금으로 갚기</p>
                            </>
                          )
                        ) : (
                          <>
                            <span className="font-semibold text-slate-900">
                              {formatYM(row.payoffYM)}
                            </span>
                            <p className="text-[11px] text-slate-500">
                              {formatDurationKR(row.monthsToPayoff)} 후
                            </p>
                          </>
                        )}
                        {row.dueDate && (
                          <div className="mt-1 pt-1 border-t border-slate-100 text-[11px] leading-tight">
                            <p className="text-slate-600">기한 {row.dueDate.replace(/-/g, '.')}</p>
                            {row.isOverdue ? (
                              <p className="text-red-700 font-semibold">상환 기한 경과</p>
                            ) : row.exceedsDueDate ? (
                              <p className="text-red-700 font-semibold">
                                기한{' '}
                                {formatDurationKR(
                                  row.monthsToPayoff - (row.monthsUntilDue ?? 0)
                                )}{' '}
                                초과
                              </p>
                            ) : row.monthsAheadOfDue !== null && row.monthsAheadOfDue > 0 ? (
                              <p className="text-emerald-700 font-medium">
                                기한 내 ({formatDurationKR(row.monthsAheadOfDue)} 단축)
                              </p>
                            ) : row.monthsUntilDue !== null ? (
                              <p className="text-sky-700 font-medium">
                                {row.monthsUntilDue === 0
                                  ? '이번 달 만기'
                                  : `${formatDurationKR(row.monthsUntilDue)} 남음`}
                              </p>
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono-num text-slate-600 whitespace-nowrap">
                        {Math.round(row.totalInterest).toLocaleString('ko-KR')}
                      </td>
                      <td className="py-3 pl-2 pr-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              openPaymentModal(
                                row.debt,
                                row.isAdHoc
                                  ? 0
                                  : row.isInterestOnly
                                  ? row.monthlyOutflow
                                  : isFirst
                                  ? row.debt.monthlyPayment + state.snowballExtraMonthly
                                  : row.debt.monthlyPayment
                              )
                            }
                            className={`px-2.5 py-1 text-xs font-medium border rounded cursor-pointer ${
                              row.isAdHoc
                                ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                : row.isInterestOnly
                                ? 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            }`}
                            title={
                              row.isAdHoc
                                ? '돈이 생겼을 때 원하는 금액만큼 상환 반영'
                                : row.isInterestOnly
                                ? '월 이자 납부 또는 원금 일부 상환 기록'
                                : '이달 상환액을 대출잔액에서 차감'
                            }
                          >
                            {row.isAdHoc
                              ? '수시 상환'
                              : row.isInterestOnly
                              ? '이자·원금 반영'
                              : '상환반영'}
                          </button>
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => startEdit(row.debt)}
                              className="p-1 text-slate-400 hover:text-slate-800 rounded hover:bg-slate-100 cursor-pointer"
                              title="수정"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteDebt(row.debt.id)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                              title="삭제"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Snowball Payoff Trajectory Visualization */}
      {timelineBars.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                눈덩이 전략 잔여 부채 감소 추이
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                원리금 부채가 완납될수록 여유 상환액이 다음 부채(이자만 납부 · 수시 상환 포함)로 이어집니다.
              </p>
            </div>
            <span className="text-xs font-mono-num text-emerald-700 font-semibold">
              {sim.hasUnscheduledDebts
                ? `미정기 상환 잔여 ${formatKRW(sim.interestOnlyBalance + sim.adHocBalance)}`
                : `최종 완납 목표: ${formatYM(sim.debtFreeYM)}`}
            </span>
          </div>

          <div className="space-y-2.5">
            {timelineBars.map((point) => {
              const pct =
                sim.totalBalance > 0
                  ? Math.round((point.remainingBalance / sim.totalBalance) * 100)
                  : 0;
              return (
                <div key={point.monthIndex} className="flex items-center gap-3 text-xs">
                  <span className="w-24 font-mono-num text-slate-600 shrink-0">
                    {formatYM(point.ym)}
                  </span>
                  <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        point.remainingBalance === 0 ? 'bg-emerald-600' : 'bg-slate-700'
                      }`}
                      style={{ width: `${Math.max(point.remainingBalance > 0 ? 2 : 0, pct)}%` }}
                    />
                  </div>
                  <span className="w-28 text-right font-mono-num font-medium text-slate-800 shrink-0">
                    {formatKRW(point.remainingBalance)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Repayment Amount Modal (supports monthly, interest-only, & ad-hoc payments) */}
      {paymentModal && (() => {
        const { debt } = paymentModal;
        const policy = getDebtPolicy(debt);
        const enteredAmount = Number(paymentAmountStr.replace(/,/g, '')) || 0;
        const isInterestOnlyRecord = paymentMode === 'interest_only';
        const nextBalance = isInterestOnlyRecord
          ? debt.balance
          : Math.max(0, debt.balance - enteredAmount);
        const isAdHoc = policy === 'whenever';
        const isInterestOnlyDebt = policy === 'interest_only';
        const calcMonthlyInterest = Math.round(
          debt.balance * (Math.max(0, debt.interestRate) / 100 / 12)
        );

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 no-print">
            <form
              onSubmit={handleConfirmPayment}
              role="dialog"
              aria-modal="true"
              aria-labelledby="debt-payment-modal-title"
              className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p
                    className={`text-xs font-medium ${
                      isInterestOnlyDebt ? 'text-sky-700' : 'text-amber-700'
                    }`}
                  >
                    {isInterestOnlyDebt
                      ? '매월 이자만 납부 · 원금 선택 상환'
                      : isAdHoc
                      ? '돈 생길 때마다 수시 상환'
                      : '월 원리금 상환 반영'}
                  </p>
                  <h3
                    id="debt-payment-modal-title"
                    className="text-base font-bold text-slate-900 mt-0.5"
                  >
                    {debt.creditor} ({debt.debtType})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentModal(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isInterestOnlyDebt && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSwitchModalMode('interest_only')}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border cursor-pointer ${
                      paymentMode === 'interest_only'
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    월 이자만 납부 (원금 유지)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchModalMode('principal')}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border cursor-pointer ${
                      paymentMode === 'principal'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    원금 일부/전액 상환
                  </button>
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center justify-between text-xs">
                <span className="text-slate-600">현재 남은 대출 원금</span>
                <span className="font-mono-num font-bold text-slate-900 text-sm">
                  {formatKRW(debt.balance)}
                </span>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="debt-pay-amount"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {isInterestOnlyRecord ? '이번 달 납부할 이자 금액 (원)' : '이번에 상환할 원금 금액 (원)'}
                </label>
                <input
                  id="debt-pay-amount"
                  type="number"
                  required
                  min={1}
                  max={isInterestOnlyRecord ? 10000000000 : debt.balance}
                  value={paymentAmountStr}
                  onChange={(e) => setPaymentAmountStr(e.target.value)}
                  placeholder={isInterestOnlyRecord ? '예: 45000' : '예: 100000'}
                  className="w-full px-3 py-2.5 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  autoFocus
                />

                {isInterestOnlyRecord ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {debt.monthlyPayment > 0 && (
                      <button
                        type="button"
                        onClick={() => setPaymentAmountStr(String(debt.monthlyPayment))}
                        className="px-2.5 py-1 text-xs font-medium bg-sky-50 text-sky-800 border border-sky-200 rounded hover:bg-sky-100 cursor-pointer"
                      >
                        약정 월 이자 ({formatKRW(debt.monthlyPayment)})
                      </button>
                    )}
                    {calcMonthlyInterest > 0 && calcMonthlyInterest !== debt.monthlyPayment && (
                      <button
                        type="button"
                        onClick={() => setPaymentAmountStr(String(calcMonthlyInterest))}
                        className="px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded hover:bg-slate-200 cursor-pointer"
                      >
                        계산 이자 ({formatKRW(calcMonthlyInterest)})
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[50000, 100000, 300000, 500000].map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() => {
                          const curr = Number(paymentAmountStr.replace(/,/g, '')) || 0;
                          setPaymentAmountStr(String(Math.min(debt.balance, curr + inc)));
                        }}
                        className="px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded hover:bg-slate-200 cursor-pointer"
                      >
                        +{(inc / 10000).toLocaleString('ko-KR')}만원
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPaymentAmountStr(String(debt.balance))}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded hover:bg-emerald-100 cursor-pointer"
                    >
                      전액 상환
                    </button>
                  </div>
                )}
              </div>

              {enteredAmount > 0 && (
                <div
                  className={`rounded-lg p-3 text-xs flex items-center justify-between border ${
                    isInterestOnlyRecord
                      ? 'bg-sky-50 border-sky-200'
                      : 'bg-emerald-50 border-emerald-200'
                  }`}
                >
                  <span className={isInterestOnlyRecord ? 'text-sky-900' : 'text-emerald-900'}>
                    {isInterestOnlyRecord ? '납부 후 대출 원금' : '상환 후 예상 잔액'}
                  </span>
                  <span
                    className={`font-mono-num font-bold ${
                      isInterestOnlyRecord ? 'text-sky-800' : 'text-emerald-800'
                    }`}
                  >
                    {isInterestOnlyRecord
                      ? `${formatKRW(debt.balance)} (원금 유지)`
                      : nextBalance === 0
                      ? '0원 (전액 완납!)'
                      : formatKRW(nextBalance)}
                  </span>
                </div>
              )}

              {!isInterestOnlyRecord && (
                <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={recordInLedger}
                    onChange={(e) => setRecordInLedger(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                  />
                  <span>
                    <span className="font-semibold text-slate-800">
                      30일 가계부 지출 내역에도 함께 기록
                    </span>
                    <span className="block text-[11px] text-slate-500 mt-0.5">
                      이미 가계부에 부채상환 내역을 입력했다면 체크를 해제해 남은 잔액만 차감하세요.
                    </span>
                  </span>
                </label>
              )}

              <p className="text-[11px] text-slate-500">
                {isInterestOnlyRecord
                  ? '확인 시 대출 원금은 그대로 유지되며, 30일 청지기 가계부 지출 내역에 월 이자 납부로 기록됩니다.'
                  : recordInLedger
                  ? '확인 시 부채 잔액이 차감되고 30일 청지기 가계부 지출 내역에도 자동으로 기록됩니다.'
                  : '확인 시 개인 부채목록의 남은 잔액만 차감됩니다. (가계부 추가 기록 안 함)'}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPaymentModal(null)}
                  className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={enteredAmount <= 0}
                  className={`px-4 py-2 text-xs font-semibold text-white rounded-lg disabled:opacity-50 cursor-pointer ${
                    isInterestOnlyRecord
                      ? 'bg-sky-700 hover:bg-sky-800'
                      : 'bg-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  {isInterestOnlyRecord
                    ? '월 이자 납부 기록'
                    : recordInLedger
                    ? '상환 확정 및 가계부 반영'
                    : '남은 잔액만 차감'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
};
