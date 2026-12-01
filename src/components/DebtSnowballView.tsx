import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Plus,
  Snowflake,
  Trash2,
  X,
} from 'lucide-react';
import { DebtItem, StewardshipAppState } from '../types/stewardship';
import {
  calculateSnowballSchedule,
  downloadCSV,
  formatKRW,
  formatYM,
} from '../utils/finance';

interface DebtSnowballViewProps {
  state: StewardshipAppState;
  onAddDebt: (debt: Omit<DebtItem, 'id'>) => void;
  onUpdateDebt: (debt: DebtItem) => void;
  onDeleteDebt: (id: string) => void;
  onRecordPayment: (id: string, payAmount: number) => void;
  onChangeSnowballExtra: (amount: number) => void;
  onChangeSnowballMode: (mode: 'snowball' | 'avalanche' | 'manual') => void;
}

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
  const [debtType, setDebtType] = useState('신용대출');
  const [balanceStr, setBalanceStr] = useState('');
  const [monthlyStr, setMonthlyStr] = useState('');
  const [rateStr, setRateStr] = useState('');
  const [priorityStr, setPriorityStr] = useState('1');
  const [memo, setMemo] = useState('');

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

  const resetForm = () => {
    setEditingId(null);
    setCreditor('');
    setDebtType('신용대출');
    setBalanceStr('');
    setMonthlyStr('');
    setRateStr('');
    setPriorityStr(String(state.debts.length + 1));
    setMemo('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const balance = Number(balanceStr.replace(/,/g, ''));
    const monthlyPayment = Number(monthlyStr.replace(/,/g, ''));
    const interestRate = Number(rateStr);
    const customPriority = Number(priorityStr) || 1;
    if (!creditor.trim() || balance < 0 || monthlyPayment <= 0 || Number.isNaN(interestRate)) {
      return;
    }

    if (editingId) {
      onUpdateDebt({
        id: editingId,
        creditor: creditor.trim(),
        debtType: debtType.trim() || '일반대출',
        balance,
        monthlyPayment,
        interestRate,
        customPriority,
        memo: memo.trim() || undefined,
      });
    } else {
      onAddDebt({
        creditor: creditor.trim(),
        debtType: debtType.trim() || '일반대출',
        balance,
        monthlyPayment,
        interestRate,
        customPriority,
        memo: memo.trim() || undefined,
      });
    }
    resetForm();
    setShowForm(false);
  };

  const startEdit = (d: DebtItem) => {
    setEditingId(d.id);
    setCreditor(d.creditor);
    setDebtType(d.debtType);
    setBalanceStr(String(d.balance));
    setMonthlyStr(String(d.monthlyPayment));
    setRateStr(String(d.interestRate));
    setPriorityStr(String(d.customPriority));
    setMemo(d.memo || '');
    setShowForm(true);
  };

  const handleExportCSV = () => {
    const headers = [
      '스노우볼우선순위',
      '채권자',
      '부채종류',
      '대출잔액',
      '월상환액',
      '이자율(%)',
      '부채완납예정일',
      '예상총이자',
    ];
    const rows = sim.rows.map((r) => [
      r.rank,
      r.debt.creditor,
      r.debt.debtType,
      r.debt.balance,
      r.debt.monthlyPayment,
      r.debt.interestRate,
      r.payoffYM,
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
            잠언 22:7(“빚진 자는 채주의 종이 되느니라”)을 기억하며, 작은 부채부터 완납해 상환액을 눈덩이처럼 굴립니다.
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
          <p className="text-xs text-slate-500">남은 총 대출잔액</p>
          <p className="mt-1.5 text-xl font-bold text-slate-900 font-mono-num">
            {formatKRW(sim.totalBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono-num">
            등록 부채 {sim.rows.length}건
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">월 총 상환 투입액</p>
          <p className="mt-1.5 text-xl font-bold text-slate-900 font-mono-num">
            {formatKRW(sim.totalMonthlyWithSnowball)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono-num">
            기본 {formatKRW(sim.totalMonthlyBasePayment)} + 추가{' '}
            {formatKRW(state.snowballExtraMonthly)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">예상 전체 부채완납예정일</p>
          <p className="mt-1.5 text-xl font-bold text-emerald-800 font-mono-num">
            {sim.rows.length > 0 ? formatYM(sim.debtFreeYM) : '부채 없음'}
          </p>
          <p className="mt-1 text-xs text-slate-600 font-mono-num">
            {sim.rows.length > 0
              ? `총 ${sim.totalMonthsSnowball}개월 소요 (${sim.monthsSaved}개월 단축)`
              : '모든 부채 완납'}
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
          className="bg-white border border-emerald-300 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId ? '부채 정보 수정' : '새 개인 부채 등록'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">채권자</label>
              <input
                type="text"
                required
                value={creditor}
                onChange={(e) => setCreditor(e.target.value)}
                placeholder="예: 국민은행, 신한카드"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">부채 종류</label>
              <input
                type="text"
                value={debtType}
                onChange={(e) => setDebtType(e.target.value)}
                placeholder="예: 신용대출, 학자금"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">대출잔액 (원)</label>
              <input
                type="number"
                required
                min={0}
                value={balanceStr}
                onChange={(e) => setBalanceStr(e.target.value)}
                placeholder="5000000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">월상환액 (원)</label>
              <input
                type="number"
                required
                min={1000}
                value={monthlyStr}
                onChange={(e) => setMonthlyStr(e.target.value)}
                placeholder="250000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">연 이자율 (%)</label>
              <input
                type="number"
                required
                min={0}
                max={40}
                step={0.1}
                value={rateStr}
                onChange={(e) => setRateStr(e.target.value)}
                placeholder="5.5"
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
            <div className="flex-1 w-full">
              <label className="block text-xs font-medium text-slate-600 mb-1">메모 (선택)</label>
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="중도상환수수료 여부 또는 상환 각오"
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
              모든 부채를 상환하셨거나, 상환 계획을 세울 부채를 등록해 보세요.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-3 px-4 text-center font-semibold">스노우볼 우선순위</th>
                  <th className="py-3 px-4 text-left font-semibold">채권자</th>
                  <th className="py-3 px-4 text-right font-semibold">대출잔액</th>
                  <th className="py-3 px-4 text-right font-semibold">월상환액</th>
                  <th className="py-3 px-4 text-right font-semibold">이자율</th>
                  <th className="py-3 px-4 text-right font-semibold">눈덩이 가속 상환액</th>
                  <th className="py-3 px-4 text-center font-semibold">부채완납예정일</th>
                  <th className="py-3 px-4 text-right font-semibold">예상 이자</th>
                  <th className="py-3 px-4 text-right font-semibold">관리</th>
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
                      <td className="py-3 px-4 text-center font-mono-num">
                        <span
                          className={`inline-block font-bold ${
                            isFirst ? 'text-amber-700' : 'text-slate-700'
                          }`}
                        >
                          {row.rank}순위
                        </span>
                        {isFirst && (
                          <p className="text-[11px] font-medium text-amber-700">집중 상환</p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{row.debt.creditor}</p>
                        <p className="text-xs text-slate-500">
                          {row.debt.debtType}
                          {row.debt.memo ? ` · ${row.debt.memo}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900">
                        {formatKRW(row.debt.balance)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-700">
                        {formatKRW(row.debt.monthlyPayment)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-700">
                        {row.debt.interestRate.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-emerald-700 font-medium">
                        {formatKRW(row.effectiveFirstRolloverPayment)}
                      </td>
                      <td className="py-3 px-4 text-center font-mono-num">
                        <span className="font-semibold text-slate-900">
                          {formatYM(row.payoffYM)}
                        </span>
                        <p className="text-[11px] text-slate-500">{row.monthsToPayoff}개월 후</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-600">
                        {formatKRW(row.totalInterest)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onRecordPayment(
                              row.debt.id,
                              isFirst
                                ? row.debt.monthlyPayment + state.snowballExtraMonthly
                                : row.debt.monthlyPayment
                            )
                          }
                          className="px-2.5 py-1 mr-1 text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 rounded hover:bg-emerald-100 cursor-pointer"
                          title="이달 상환액을 대출잔액에서 차감"
                        >
                          상환반영
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(row.debt)}
                          className="p-1.5 text-slate-400 hover:text-slate-800 cursor-pointer"
                          title="수정"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDebt(row.debt.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="삭제"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
                앞 순위 부채가 완납될수록 다음 부채의 상환액이 가속화되어 완납 시점이 앞당겨집니다.
              </p>
            </div>
            <span className="text-xs font-mono-num text-emerald-700 font-semibold">
              최종 완납 목표: {formatYM(sim.debtFreeYM)}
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
    </div>
  );
};
