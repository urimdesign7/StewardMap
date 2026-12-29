import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  FileSignature,
  PiggyBank,
  Plus,
  ScrollText,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import { BIBLICAL_VERSES, MAJOR_GROUP_META, MAJOR_GROUP_ORDER } from '../data/defaults';
import { MajorGroupKey, StewardshipAppState, TabKey } from '../types/stewardship';
import { evaluateAccountBadges, getMoneyMapStepProgress } from '../utils/badges';
import { calculateSnowballSchedule, formatKRW, formatYM, getDaysInMonth } from '../utils/finance';
import { BadgeEmblem } from './BadgeEmblem';

interface DashboardViewProps {
  state: StewardshipAppState;
  onNavigate: (tab: TabKey) => void;
  onQuickAddEntry: () => void;
  recordedDaysCount: number;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onQuickAddEntry,
  recordedDaysCount,
}) => {
  const monthEntries = state.entries.filter((e) => e.date.startsWith(state.selectedMonth));
  const monthBudget = state.budgets[state.selectedMonth] || {};
  const daysInMonth = getDaysInMonth(state.selectedMonth);

  const sumGroupActual = (group: MajorGroupKey) =>
    monthEntries.filter((e) => e.group === group).reduce((acc, e) => acc + e.amount, 0);

  const sumGroupBudget = (group: MajorGroupKey) =>
    state.accounts
      .filter((a) => a.group === group)
      .reduce((acc, a) => acc + (monthBudget[a.id] || 0), 0);

  const totalIncome = sumGroupActual('income');
  const totalGiving = sumGroupActual('giving');
  const totalTax = sumGroupActual('tax');
  const totalSavings = sumGroupActual('savings');
  const totalDebtPay = sumGroupActual('debt');
  const totalLiving = sumGroupActual('living');

  const totalOutflow = totalGiving + totalTax + totalSavings + totalDebtPay + totalLiving;
  const cashSurplus = totalIncome - totalOutflow;
  const givingRate = totalIncome > 0 ? ((totalGiving / totalIncome) * 100).toFixed(1) : '0.0';

  const snowball = calculateSnowballSchedule(
    state.debts,
    state.snowballExtraMonthly,
    state.selectedMonth,
    state.snowballMode
  );

  // Evaluate account badges & Money Map completion consistently (including autoRules)
  const badgeSummary = evaluateAccountBadges(state);
  const totalMilestones = badgeSummary.moneyMapTotalCount;
  const completedMilestones = badgeSummary.moneyMapDoneCount;
  const moneyMapProgress =
    totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;

  // Pick a verse of the day deterministically from selected month/day
  const featuredVerse = BIBLICAL_VERSES[0];

  const recentEntries = [...monthEntries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  const accountMap = new Map(state.accounts.map((a) => [a.id, a]));

  const unappliedAdjustments = state.adjustments.filter(
    (a) => a.month === state.selectedMonth && !a.applied
  );

  return (
    <div className="space-y-8">
      {/* Hero Summary Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-emerald-700 tracking-wide">
            {formatYM(state.selectedMonth)} 청지기 재정 현황
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            하나님의 뜻을 따라 지혜롭게 관리하는 가정 재정
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            수입의 첫 열매를 드리고, 정직한 세금과 계획된 저축·부채 상환, 절제된 생활비 운영을 한눈에 점검합니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onQuickAddEntry}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            가계부 내역 기록
          </button>
          <button
            type="button"
            onClick={() => onNavigate('budget')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-slate-700 border border-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            월간 예산 점검
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>이달의 총 수입</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-num">
            {formatKRW(totalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono-num">
            예산 {formatKRW(sumGroupBudget('income'))} 대비{' '}
            {sumGroupBudget('income') > 0
              ? `${Math.round((totalIncome / sumGroupBudget('income')) * 100)}%`
              : '-'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>드림 / 나눔 · 저축</span>
            <PiggyBank className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-800 font-mono-num">
            {formatKRW(totalGiving + totalSavings)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 font-mono-num">
            드림 비율 {givingRate}% · 저축 {formatKRW(totalSavings)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>남은 배정 잔액 (수입 - 총 지출)</span>
            <CheckCircle2 className="w-4 h-4 text-slate-400" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold font-mono-num ${
              cashSurplus >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {cashSurplus >= 0 ? '+' : ''}
            {formatKRW(cashSurplus)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono-num">
            총 지출 {formatKRW(totalOutflow)} · {recordedDaysCount}일 기록됨
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>남은 총 부채 잔액</span>
            <TrendingDown className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-num">
            {formatKRW(snowball.totalBalance)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 font-mono-num">
            {snowball.rows.length === 0
              ? '부채 없음 · 재정 자유 상태'
              : snowball.dueAlertCount > 0
              ? `상환 기한 주의 ${snowball.dueAlertCount}건 · 최단 기한 ${snowball.nearestDueDate.replace(
                  /-/g,
                  '.'
                )}`
              : snowball.hasUnscheduledDebts
              ? [
                  snowball.interestOnlyCount > 0
                    ? `이자만 납부 ${snowball.interestOnlyCount}건`
                    : null,
                  snowball.adHocCount > 0 ? `수시 상환 ${snowball.adHocCount}건` : null,
                  snowball.nearestDueDate
                    ? `기한 ${snowball.nearestDueDate.replace(/-/g, '.')}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || '거치 · 수시 상환 병행'
              : `눈덩이 완납 예정: ${formatYM(snowball.debtFreeYM)}`}
          </p>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 cols: 6-Domain Cashflow Breakdown + Recent Ledger */}
        <div className="xl:col-span-2 space-y-6">
          {/* 6-Domain Cashflow */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  6대 청지기 계정영역 흐름 ({formatYM(state.selectedMonth)})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  예산 대비 실제 집행 현황을 영역별로 비교합니다
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('budget')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                예산 상세 조정 <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {MAJOR_GROUP_ORDER.map((group) => {
                const meta = MAJOR_GROUP_META[group];
                const actual = sumGroupActual(group);
                const planned = sumGroupBudget(group);
                const pct = planned > 0 ? Math.min(100, Math.round((actual / planned) * 100)) : 0;
                const isOver = group !== 'income' && planned > 0 && actual > planned;

                return (
                  <div key={group} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className={`font-semibold ${meta.accentClass}`}>{meta.label}</span>
                        <span className="text-xs text-slate-400 hidden sm:inline">
                          {meta.description}
                        </span>
                      </div>
                      <div className="text-right font-mono-num">
                        <span className={`font-semibold ${isOver ? 'text-red-700' : 'text-slate-900'}`}>
                          {formatKRW(actual)}
                        </span>
                        <span className="text-xs text-slate-400 ml-2">
                          / 예산 {formatKRW(planned)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            group === 'income'
                              ? 'bg-emerald-600'
                              : isOver
                              ? 'bg-red-600'
                              : 'bg-slate-700'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-xs font-mono-num w-14 text-right ${
                          isOver ? 'text-red-700 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        {planned > 0 ? `${Math.round((actual / planned) * 100)}%` : '-'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent 30-Day Ledger Entries */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">최근 가계부 기록</h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
                  월간 기록 현황: 이번 달 총 {recordedDaysCount}일 / {daysInMonth}일 기록
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ledger')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                전체 가계부 보기 <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentEntries.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
                <p className="text-sm text-slate-500 mb-3">
                  아직 {formatYM(state.selectedMonth)} 가계부 내역이 없습니다.
                </p>
                <button
                  type="button"
                  onClick={onQuickAddEntry}
                  className="px-4 py-2 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800 cursor-pointer"
                >
                  첫 거래 기록하기
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 text-left font-medium">날짜</th>
                      <th className="py-2 text-left font-medium">계정과목</th>
                      <th className="py-2 text-left font-medium">적요</th>
                      <th className="py-2 text-right font-medium">금액</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentEntries.map((entry) => {
                      const acct = accountMap.get(entry.accountId);
                      const isIncome = entry.group === 'income';
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 text-xs text-slate-500 font-mono-num whitespace-nowrap">
                            {entry.date}
                          </td>
                          <td className="py-2.5 text-xs text-slate-700 whitespace-nowrap">
                            {MAJOR_GROUP_META[entry.group].label} · {acct?.name ?? '기타'}
                          </td>
                          <td className="py-2.5 text-slate-900 max-w-[220px] truncate">
                            {entry.description}
                          </td>
                          <td
                            className={`py-2.5 text-right font-mono-num font-medium whitespace-nowrap ${
                              isIncome ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {isIncome ? '+' : '-'}
                            {formatKRW(entry.amount)}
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

        {/* Right Column: Money Map, Covenant Docs, Adjustments & Scripture */}
        <div className="space-y-6">
          {/* Compass Money Map Progress */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-emerald-700" />
                <h3 className="text-base font-semibold text-slate-900">캠퍼스 머니맵 현황</h3>
              </div>
              <span className="text-xs font-mono-num font-semibold text-emerald-700">
                {completedMilestones}/{totalMilestones} ({moneyMapProgress}%)
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-4">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all"
                style={{ width: `${moneyMapProgress}%` }}
              />
            </div>
            <div className="space-y-2.5">
              {state.moneyMap.map((dest) => {
                const { done, total, isComplete: isDone } = getMoneyMapStepProgress(
                  dest,
                  state,
                  badgeSummary.bestMonthDays
                );
                return (
                  <button
                    key={dest.step}
                    type="button"
                    onClick={() => onNavigate('moneymap')}
                    className="w-full flex items-center justify-between text-left py-2 px-3 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-semibold text-slate-800 truncate">{dest.title}</p>
                      <p className="text-xs text-slate-500 truncate">{dest.scriptureRef}</p>
                    </div>
                    <span
                      className={`text-xs font-mono-num shrink-0 ${
                        isDone ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {done}/{total}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stewardship Reward Badges Progress */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award
                  className={`w-4 h-4 ${
                    badgeSummary.medalTier === 'gold'
                      ? 'text-yellow-600'
                      : badgeSummary.medalTier === 'silver'
                      ? 'text-slate-600'
                      : badgeSummary.medalTier === 'bronze'
                      ? 'text-[#9A4B1E]'
                      : 'text-emerald-700'
                  }`}
                />
                <h3 className="text-base font-semibold text-slate-900">나의 청지기 배지</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('badges')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                전체 보기 <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">
                  {badgeSummary.medalLabel} · {badgeSummary.earnedCount} / {badgeSummary.totalCount}종
                </span>
                <span
                  className={`font-mono-num font-semibold ${
                    badgeSummary.medalTier === 'gold'
                      ? 'text-yellow-700'
                      : badgeSummary.medalTier === 'silver'
                      ? 'text-slate-700'
                      : badgeSummary.medalTier === 'bronze'
                      ? 'text-[#9A4B1E]'
                      : 'text-emerald-700'
                  }`}
                >
                  {badgeSummary.overallPct}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    badgeSummary.medalTier === 'gold'
                      ? 'bg-yellow-500'
                      : badgeSummary.medalTier === 'silver'
                      ? 'bg-slate-500'
                      : badgeSummary.medalTier === 'bronze'
                      ? 'bg-[#B45E2A]'
                      : 'bg-emerald-600'
                  }`}
                  style={{ width: `${badgeSummary.overallPct}%` }}
                />
              </div>
              <p className="text-[11px] font-mono-num text-slate-500">
                4개 동메달 · 8개 은메달 · 12개 금메달 ({badgeSummary.nextMedalHint})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {badgeSummary.badges.map((badge) => (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => onNavigate('badges')}
                  title={`${badge.title} (${badge.earned ? '획득 완료' : badge.progressLabel})`}
                  className="cursor-pointer transition-transform hover:scale-105"
                >
                  <BadgeEmblem
                    artwork={badge.artwork}
                    earned={badge.earned}
                    medalTier={badgeSummary.medalTier}
                    size="sm"
                  />
                </button>
              ))}
            </div>

            {badgeSummary.nextRecommended.length > 0 ? (
              <div className="border-t border-slate-100 pt-3 space-y-2">
                <p className="text-[11px] font-semibold text-slate-500">다음 도전 배지</p>
                {badgeSummary.nextRecommended.slice(0, 2).map((nextBadge) => (
                  <button
                    key={nextBadge.id}
                    type="button"
                    onClick={() => onNavigate(nextBadge.targetTab)}
                    className="w-full flex items-center justify-between gap-2 text-left px-2.5 py-2 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {nextBadge.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {nextBadge.requirementText}
                      </p>
                    </div>
                    <span className="text-xs font-mono-num font-semibold text-emerald-700 shrink-0">
                      {nextBadge.progressLabel}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="border-t border-slate-100 pt-3 text-xs font-medium text-emerald-800">
                모든 청지기 배지를 획득하셨습니다!
              </div>
            )}
          </div>

          {/* Stewardship Covenants & Adjustments */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">청지기 결단 및 조정 점검</h3>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-700">
                  <FileSignature className="w-4 h-4 text-slate-400" />
                  <span>소유권 양도서</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('ownership')}
                  className={`text-xs font-medium cursor-pointer whitespace-nowrap ${
                    state.ownershipDeed.signed
                      ? 'text-emerald-700 hover:underline'
                      : 'text-amber-700 hover:underline'
                  }`}
                >
                  {state.ownershipDeed.signed ? '서명 완료 · 보기' : '미작성 · 작성하기'}
                </button>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-700">
                  <ScrollText className="w-4 h-4 text-slate-400" />
                  <span>청지기 서약서</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('pledge')}
                  className={`text-xs font-medium cursor-pointer whitespace-nowrap ${
                    state.stewardshipPledge.signed
                      ? 'text-emerald-700 hover:underline'
                      : 'text-amber-700 hover:underline'
                  }`}
                >
                  {state.stewardshipPledge.signed ? '서약 완료 · 보기' : '미서약 · 작성하기'}
                </button>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-700">미적용 예산 조정 항목</span>
                <button
                  type="button"
                  onClick={() => onNavigate('budget')}
                  className="text-xs font-mono-num font-medium text-slate-800 hover:text-emerald-700 cursor-pointer"
                >
                  {unappliedAdjustments.length}건 검토하기 →
                </button>
              </div>
            </div>
          </div>

          {/* Featured Scripture */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                <BookOpen className="w-4 h-4" />
                <span>재정 묵상 말씀</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('scripture')}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                전체 말씀 보기 →
              </button>
            </div>
            <blockquote className="font-serif-kr text-sm leading-relaxed text-slate-800">
              “{featuredVerse.text}”
            </blockquote>
            <p className="text-xs font-medium text-slate-500">
              {featuredVerse.reference} · {featuredVerse.topic}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
