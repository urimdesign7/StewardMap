import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  Trash2,
} from 'lucide-react';
import { MAJOR_GROUP_META, MAJOR_GROUP_ORDER } from '../data/defaults';
import {
  BudgetAdjustmentItem,
  MajorGroupKey,
  StewardshipAppState,
} from '../types/stewardship';
import { formatKRW, formatYM } from '../utils/finance';

interface BudgetViewProps {
  state: StewardshipAppState;
  onUpdateBudgetCell: (month: string, accountId: string, amount: number) => void;
  onCopyPreviousBudget: (targetMonth: string) => void;
  onAddAdjustment: (item: Omit<BudgetAdjustmentItem, 'id'>) => void;
  onToggleAdjustmentApply: (id: string) => void;
  onDeleteAdjustment: (id: string) => void;
}

export const BudgetView: React.FC<BudgetViewProps> = ({
  state,
  onUpdateBudgetCell,
  onCopyPreviousBudget,
  onAddAdjustment,
  onToggleAdjustmentApply,
  onDeleteAdjustment,
}) => {
  const [subTab, setSubTab] = useState<'plan' | 'adjustments'>('plan');

  // Adjustment Form State
  const activeAccounts = useMemo(
    () => state.accounts.filter((a) => a.isActive).sort((a, b) => a.order - b.order),
    [state.accounts]
  );
  const expenseAccounts = useMemo(
    () => activeAccounts.filter((a) => a.group !== 'income'),
    [activeAccounts]
  );

  const monthBudget = state.budgets[state.selectedMonth] || {};
  const monthEntries = useMemo(
    () => state.entries.filter((e) => e.date.startsWith(state.selectedMonth)),
    [state.entries, state.selectedMonth]
  );

  const actualByAccount = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of monthEntries) {
      map.set(entry.accountId, (map.get(entry.accountId) || 0) + entry.amount);
    }
    return map;
  }, [monthEntries]);

  const [adjAccountId, setAdjAccountId] = useState(expenseAccounts[0]?.id || 'liv-food');
  const [adjTargetAmount, setAdjTargetAmount] = useState('');
  const [adjPriority, setAdjPriority] = useState<'높음' | '보통' | '낮음'>('높음');
  const [adjActionPlan, setAdjActionPlan] = useState('');

  useEffect(() => {
    if (expenseAccounts.length > 0 && !expenseAccounts.some((a) => a.id === adjAccountId)) {
      setAdjAccountId(expenseAccounts[0].id);
    }
  }, [expenseAccounts, adjAccountId]);

  const sumBudgetGroup = (g: MajorGroupKey) =>
    activeAccounts
      .filter((a) => a.group === g)
      .reduce((acc, a) => acc + (monthBudget[a.id] || 0), 0);

  const sumActualGroup = (g: MajorGroupKey) =>
    activeAccounts
      .filter((a) => a.group === g)
      .reduce((acc, a) => acc + (actualByAccount.get(a.id) || 0), 0);

  const plannedIncome = sumBudgetGroup('income');
  const plannedOutflow =
    sumBudgetGroup('giving') +
    sumBudgetGroup('tax') +
    sumBudgetGroup('savings') +
    sumBudgetGroup('debt') +
    sumBudgetGroup('living');

  const unallocated = plannedIncome - plannedOutflow;
  const actualIncome = sumActualGroup('income');
  const actualOutflow =
    sumActualGroup('giving') +
    sumActualGroup('tax') +
    sumActualGroup('savings') +
    sumActualGroup('debt') +
    sumActualGroup('living');

  const monthAdjustments = state.adjustments.filter((a) => a.month === state.selectedMonth);
  const totalPlannedSavings = monthAdjustments.reduce(
    (acc, item) => acc + Math.max(0, item.currentAmount - item.targetAmount),
    0
  );
  const appliedSavings = monthAdjustments
    .filter((a) => a.applied)
    .reduce((acc, item) => acc + Math.max(0, item.currentAmount - item.targetAmount), 0);

  const handleQuickCreateAdjustment = (accountId: string, currentVal: number, actualVal: number) => {
    const baseline = currentVal > 0 ? currentVal : actualVal;
    const suggested = Math.max(0, Math.round((baseline * 0.85) / 10000) * 10000);
    setAdjAccountId(accountId);
    setAdjTargetAmount(String(suggested));
    setAdjPriority('높음');
    setAdjActionPlan('예산 초과 항목 소비 점검 및 불요불급한 지출 축소');
    setSubTab('adjustments');
  };

  const handleSubmitAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(adjTargetAmount.replace(/,/g, ''));
    if (Number.isNaN(targetNum) || targetNum < 0 || !adjActionPlan.trim()) return;
    const currentAmount = monthBudget[adjAccountId] ?? (actualByAccount.get(adjAccountId) || 0);

    onAddAdjustment({
      month: state.selectedMonth,
      accountId: adjAccountId,
      currentAmount,
      targetAmount: targetNum,
      actionPlan: adjActionPlan.trim(),
      priority: adjPriority,
      applied: false,
    });
    setAdjTargetAmount('');
    setAdjActionPlan('');
  };

  const accountMap = new Map(state.accounts.map((a) => [a.id, a]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            월간 수입·지출 예산 세우기 및 조정 리스트
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            누가복음 14:28의 원리대로 먼저 앉아 비용을 계산하고, 초과 지출 과목을 조정 리스트로 관리합니다.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <button
            type="button"
            onClick={() => onCopyPreviousBudget(state.selectedMonth)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            기존 월 예산 불러오기
          </button>

          <div className="w-full sm:w-auto flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('plan')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'plan' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              월간 예산 편성 ({formatYM(state.selectedMonth)})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('adjustments')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'adjustments' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              예산 조정 리스트 ({monthAdjustments.length})
            </button>
          </div>
        </div>
      </div>

      {/* Zero-Based Budget Equilibrium Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">예산 기준 총 수입</p>
          <p className="mt-1.5 text-xl font-bold text-slate-900 font-mono-num">
            {formatKRW(plannedIncome)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono-num">
            실제 수입 {formatKRW(actualIncome)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">예산 총 배정액 (드림·저축·부채·생활)</p>
          <p className="mt-1.5 text-xl font-bold text-slate-900 font-mono-num">
            {formatKRW(plannedOutflow)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono-num">
            실제 집행 {formatKRW(actualOutflow)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">영기준 예산 잔액 (수입 − 배정)</p>
          <p
            className={`mt-1.5 text-xl font-bold font-mono-num ${
              unallocated === 0
                ? 'text-emerald-700'
                : unallocated > 0
                ? 'text-sky-700'
                : 'text-red-700'
            }`}
          >
            {unallocated > 0 ? '+' : ''}
            {formatKRW(unallocated)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {unallocated === 0
              ? '균형 완료 (0원 배정 달성)'
              : unallocated > 0
              ? '미배정 여유분 — 저축 또는 부채상환에 배정 권장'
              : '예산 초과 편성 — 지출 항목 조정 필요'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">조정 리스트 목표 절감액</p>
          <p className="mt-1.5 text-xl font-bold text-emerald-800 font-mono-num">
            {formatKRW(totalPlannedSavings)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono-num">
            예산 반영 완료 {formatKRW(appliedSavings)}
          </p>
        </div>
      </div>

      {subTab === 'plan' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-3 pl-4 pr-3 min-w-[180px] text-left font-semibold whitespace-nowrap">
                    대분류 · 계정과목
                  </th>
                  <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">
                    월 예산 입력 (원)
                  </th>
                  <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">
                    실제 집행액
                  </th>
                  <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">
                    잔여 / 초과
                  </th>
                  <th className="py-3 pl-3 pr-4 text-left font-semibold whitespace-nowrap">
                    상태 및 조정
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {MAJOR_GROUP_ORDER.map((group) => {
                  const meta = MAJOR_GROUP_META[group];
                  const accts = activeAccounts.filter((a) => a.group === group);
                  const groupPlanned = sumBudgetGroup(group);
                  const groupActual = sumActualGroup(group);
                  const groupDiff =
                    group === 'income' ? groupActual - groupPlanned : groupPlanned - groupActual;

                  return (
                    <React.Fragment key={group}>
                      <tr className="bg-slate-50/80 border-t border-slate-200">
                        <td className="py-2.5 pl-4 pr-3 font-bold text-slate-900 whitespace-nowrap">
                          <span className={meta.accentClass}>{meta.label}</span>
                          <span className="text-xs font-normal text-slate-500 ml-2">
                            ({accts.length}개 과목)
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                          {formatKRW(groupPlanned)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                          {formatKRW(groupActual)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono-num font-bold whitespace-nowrap ${
                            groupDiff >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {groupDiff >= 0 ? '+' : ''}
                          {formatKRW(groupDiff)}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                          {plannedIncome > 0
                            ? `수입 대비 ${Math.round((groupPlanned / plannedIncome) * 100)}% 배정`
                            : '-'}
                        </td>
                      </tr>

                      {accts.map((acct) => {
                        const planned = monthBudget[acct.id] ?? 0;
                        const actual = actualByAccount.get(acct.id) || 0;
                        const diff = group === 'income' ? actual - planned : planned - actual;
                        const isOver = group !== 'income' && planned > 0 && actual > planned;
                        const isNear =
                          group !== 'income' &&
                          planned > 0 &&
                          !isOver &&
                          actual >= planned * 0.85;

                        return (
                          <tr key={acct.id} className="hover:bg-slate-50/50">
                            <td className="py-2.5 pl-6 pr-3 min-w-[180px]">
                              <p className="font-medium text-slate-800 whitespace-nowrap">
                                {acct.name}
                              </p>
                              <p className="text-xs text-slate-400 whitespace-nowrap sm:whitespace-normal">
                                {acct.description}
                              </p>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <input
                                type="number"
                                min={0}
                                step={10000}
                                value={planned}
                                onChange={(e) =>
                                  onUpdateBudgetCell(
                                    state.selectedMonth,
                                    acct.id,
                                    Math.max(0, Number(e.target.value) || 0)
                                  )
                                }
                                className="w-28 sm:w-32 px-2.5 py-1.5 text-right text-sm font-mono-num bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-num text-slate-800 whitespace-nowrap">
                              {formatKRW(actual)}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-mono-num font-medium whitespace-nowrap ${
                                diff < 0
                                  ? 'text-red-700'
                                  : diff > 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {diff > 0 ? '+' : ''}
                              {formatKRW(diff)}
                            </td>
                            <td className="py-2.5 pl-3 pr-4 whitespace-nowrap">
                              <div className="flex items-center justify-between gap-3">
                                {group === 'income' ? (
                                  <span className="text-xs text-slate-500">
                                    {planned > 0
                                      ? `${Math.round((actual / planned) * 100)}% 달성`
                                      : '계획 미입력'}
                                  </span>
                                ) : isOver ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    예산 초과
                                  </span>
                                ) : isNear ? (
                                  <span className="text-xs font-medium text-amber-700">
                                    소진 임박
                                  </span>
                                ) : (
                                  <span className="text-xs text-emerald-700">안정 범위</span>
                                )}

                                {group !== 'income' && (isOver || isNear) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleQuickCreateAdjustment(acct.id, planned, actual)
                                    }
                                    className="text-xs font-medium text-slate-700 hover:text-emerald-700 underline whitespace-nowrap cursor-pointer"
                                  >
                                    조정 등록
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* 조정 리스트 Workspace */
        <div className="space-y-6">
          <form
            onSubmit={handleSubmitAdjustment}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              새 지출 조정 실행 항목 추가
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  조정 대상 계정과목
                </label>
                <select
                  value={adjAccountId}
                  onChange={(e) => setAdjAccountId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {expenseAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      [{MAJOR_GROUP_META[a.group].label}] {a.name} (현 예산{' '}
                      {formatKRW(monthBudget[a.id] || 0)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  조정 후 목표 예산액 (원)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step={5000}
                  value={adjTargetAmount}
                  onChange={(e) => setAdjTargetAmount(e.target.value)}
                  placeholder="예: 450000"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">우선순위</label>
                <select
                  value={adjPriority}
                  onChange={(e) => setAdjPriority(e.target.value as '높음' | '보통' | '낮음')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="높음">높음 (즉시 조정)</option>
                  <option value="보통">보통 (이번 달 내)</option>
                  <option value="낮음">낮음 (점진적 조정)</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  조정 리스트 추가
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                구체적인 절감·조정 실행 방안
              </label>
              <input
                type="text"
                required
                value={adjActionPlan}
                onChange={(e) => setAdjActionPlan(e.target.value)}
                placeholder="예: 주간 식단표 작성 및 카페 방문 주 1회 제한으로 월 7만 원 절약 -> 부채 눈덩이 상환 투입"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
              <span className="font-semibold text-slate-700">
                {formatYM(state.selectedMonth)} 지출 조정 액션 플랜
              </span>
              <span className="text-slate-500">
                ‘예산에 반영’을 누르면 월간 예산 목표액이 자동으로 조정됩니다.
              </span>
            </div>

            {monthAdjustments.length === 0 ? (
              <div className="py-12 px-4 text-center text-sm text-slate-500">
                등록된 조정 항목이 없습니다. 위 입력창에서 지출 조정 계획을 추가해 보세요.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-600">
                      <th className="py-3 pl-4 pr-3 min-w-[230px] text-left font-semibold whitespace-nowrap">
                        계정과목 · 실행 방안
                      </th>
                      <th className="py-3 px-3 text-center font-semibold whitespace-nowrap">
                        우선순위
                      </th>
                      <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">
                        예산 조정 (현재 → 목표)
                      </th>
                      <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">
                        월 절감액
                      </th>
                      <th className="py-3 pl-3 pr-4 text-right font-semibold whitespace-nowrap">
                        상태 · 관리
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monthAdjustments.map((item) => {
                      const acct = accountMap.get(item.accountId);
                      const savings = item.currentAmount - item.targetAmount;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/50">
                          <td className="py-3 pl-4 pr-3 min-w-[230px] max-w-[380px]">
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              <span className="font-semibold text-slate-900">
                                {acct?.name || '계정과목'}
                              </span>
                              <span
                                className={`text-[11px] font-medium ${
                                  item.applied ? 'text-emerald-700' : 'text-slate-400'
                                }`}
                              >
                                · {item.applied ? '예산 반영 완료' : '적용 대기'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5 break-keep leading-relaxed">
                              {item.actionPlan}
                            </p>
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className={`text-xs font-semibold ${
                                item.priority === '높음'
                                  ? 'text-red-700'
                                  : item.priority === '보통'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              {item.priority}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5 text-xs text-slate-500">
                              <span>{formatKRW(item.currentAmount)}</span>
                              <ArrowDownRight className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              <span className="text-slate-900 font-semibold">
                                {formatKRW(item.targetAmount)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                            <span className="text-xs font-semibold text-emerald-700">
                              월 {formatKRW(Math.max(0, savings))}
                            </span>
                          </td>
                          <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => onToggleAdjustmentApply(item.id)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                                  item.applied
                                    ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                {item.applied ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    반영됨
                                  </>
                                ) : (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    예산에 반영
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteAdjustment(item.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                                title="삭제"
                                aria-label="조정 항목 삭제"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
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
        </div>
      )}
    </div>
  );
};
