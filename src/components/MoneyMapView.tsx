import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Compass, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { MoneyMapDestination, StewardshipAppState, TabKey } from '../types/stewardship';
import {
  evaluateAccountBadges,
  getMoneyMapStepProgress,
  isMoneyMapMilestoneDone,
} from '../utils/badges';
import { formatKRW, getDaysInMonth } from '../utils/finance';
import { BadgeEmblem } from './BadgeEmblem';

interface MoneyMapViewProps {
  state: StewardshipAppState;
  recordedDaysCount: number;
  onUpdateMoneyMap: (updated: MoneyMapDestination[]) => void;
  onNavigate: (tab: TabKey) => void;
}

export const MoneyMapView: React.FC<MoneyMapViewProps> = ({
  state,
  recordedDaysCount,
  onUpdateMoneyMap,
  onNavigate,
}) => {
  const [activeStep, setActiveStep] = useState<number>(1);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDesc, setNewMilestoneDesc] = useState('');

  const totalDebt = state.debts.reduce((acc, d) => acc + d.balance, 0);
  const daysInMonth = getDaysInMonth(state.selectedMonth);
  const badgeSummary = useMemo(() => evaluateAccountBadges(state), [state]);

  const getEffectiveDone = (m: MoneyMapDestination['milestones'][number]) =>
    isMoneyMapMilestoneDone(m, state, badgeSummary.bestMonthDays);

  const toggleMilestone = (step: number, milestoneId: string) => {
    const next = state.moneyMap.map((dest) => {
      if (dest.step !== step) return dest;
      return {
        ...dest,
        milestones: dest.milestones.map((m) =>
          m.id === milestoneId ? { ...m, completed: !m.completed } : m
        ),
      };
    });
    onUpdateMoneyMap(next);
  };

  const updateNotes = (step: number, notes: string) => {
    const next = state.moneyMap.map((dest) => (dest.step === step ? { ...dest, notes } : dest));
    onUpdateMoneyMap(next);
  };

  const addCustomMilestone = (step: number) => {
    if (!newMilestoneTitle.trim()) return;
    const next = state.moneyMap.map((dest) => {
      if (dest.step !== step) return dest;
      return {
        ...dest,
        milestones: [
          ...dest.milestones,
          {
            id: `mm-custom-${Date.now()}`,
            title: newMilestoneTitle.trim(),
            description: newMilestoneDesc.trim() || '가정 재정 여정에 추가한 실행 과제',
            completed: false,
          },
        ],
      };
    });
    onUpdateMoneyMap(next);
    setNewMilestoneTitle('');
    setNewMilestoneDesc('');
  };

  const removeCustomMilestone = (step: number, id: string) => {
    const next = state.moneyMap.map((dest) => {
      if (dest.step !== step) return dest;
      return {
        ...dest,
        milestones: dest.milestones.filter((m) => m.id !== id),
      };
    });
    onUpdateMoneyMap(next);
  };

  const totalAll = state.moneyMap.reduce((acc, d) => acc + d.milestones.length, 0);
  const doneAll = state.moneyMap.reduce(
    (acc, d) => acc + d.milestones.filter((m) => getEffectiveDone(m)).length,
    0
  );
  const overallPct = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 0;

  const selectedDest = state.moneyMap.find((d) => d.step === activeStep) || state.moneyMap[0];

  const emergencySavingsActual = state.entries
    .filter((e) => e.accountId === 'sav-emergency')
    .reduce((acc, e) => acc + e.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-emerald-700">COMPASS MONEY MAP</p>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">캠퍼스(컴퍼스) 머니맵 관리</h2>
          <p className="text-sm text-slate-600 mt-1">
            성경적 재정 자유를 향한 5단계 목적지를 따라 우리 가정의 현재 위치와 다음 순종 과제를 관리합니다.
          </p>
        </div>
        <div className="flex items-center gap-4 bg-white border border-slate-200 rounded-xl px-4 py-3 shrink-0">
          <div>
            <p className="text-xs text-slate-500">전체 머니맵 달성률</p>
            <p className="text-lg font-bold text-emerald-800 font-mono-num">
              {doneAll} / {totalAll} 과제 ({overallPct}%)
            </p>
          </div>
          <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Live Financial Snapshot linked to Money Map */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">목적지 1 · 소유권 및 서약</p>
          <p className="text-sm font-semibold text-slate-900 mt-1">
            양도서 {state.ownershipDeed.signed ? '완료' : '미완료'} · 서약서{' '}
            {state.stewardshipPledge.signed ? '완료' : '미완료'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('ownership')}
            className="text-xs text-emerald-700 hover:underline mt-2 cursor-pointer"
          >
            양도서 확인하기 →
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">목적지 1 · 월간 가계부 기록</p>
          <p className="text-sm font-semibold text-slate-900 mt-1 font-mono-num">
            {recordedDaysCount}일 / {daysInMonth}일 기록됨
          </p>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="text-xs text-emerald-700 hover:underline mt-2 cursor-pointer"
          >
            30일 기록표 보기 →
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">목적지 1·3 · 비상자금 누적</p>
          <p className="text-sm font-semibold text-slate-900 mt-1 font-mono-num">
            {formatKRW(emergencySavingsActual)}
          </p>
          <p className="text-xs text-slate-500 mt-2">1차 목표 1,000,000원</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">목적지 2 · 남은 총 부채</p>
          <p className="text-sm font-semibold text-slate-900 mt-1 font-mono-num">
            {formatKRW(totalDebt)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('debt')}
            className="text-xs text-emerald-700 hover:underline mt-2 cursor-pointer"
          >
            눈덩이 전략 실행 →
          </button>
        </div>
      </div>

      {/* 5-Step Journey Selector + Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Stepper List */}
        <div className="lg:col-span-5 space-y-2.5">
          {state.moneyMap.map((dest) => {
            const { done: doneCount, total: totalCount, isComplete: allDone } =
              getMoneyMapStepProgress(dest, state, badgeSummary.bestMonthDays);
            const isSelected = dest.step === activeStep;
            const stepBadge = badgeSummary.badges.find(
              (b) => b.id === `moneymap_step_${dest.step}`
            );

            return (
              <button
                key={dest.step}
                type="button"
                onClick={() => setActiveStep(dest.step)}
                className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-50/60 border-emerald-600'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      <span>STEP {dest.step}</span>
                      <span>·</span>
                      <span className="truncate">{dest.scriptureRef}</span>
                      {allDone && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-700 font-semibold whitespace-nowrap">
                            배지 획득
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 mt-1">{dest.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{dest.subtitle}</p>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    {stepBadge && (
                      <BadgeEmblem
                        artwork={stepBadge.artwork}
                        earned={stepBadge.earned}
                        medalTier={badgeSummary.medalTier}
                        size="sm"
                      />
                    )}
                    <span
                      className={`text-xs font-mono-num font-semibold ${
                        allDone ? 'text-emerald-700' : 'text-slate-700'
                      }`}
                    >
                      {doneCount}/{totalCount}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Destination Detail */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {(() => {
            const activeStepBadge = badgeSummary.badges.find(
              (b) => b.id === `moneymap_step_${selectedDest.step}`
            );
            return (
              <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                    <Compass className="w-4 h-4" />
                    <span>{selectedDest.scriptureRef}</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">{selectedDest.title}</h3>
                  <p className="text-sm text-slate-600 mt-1">{selectedDest.subtitle}</p>
                </div>
                {activeStepBadge && (
                  <button
                    type="button"
                    onClick={() => onNavigate('badges')}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left shrink-0 transition-colors cursor-pointer ${
                      activeStepBadge.earned
                        ? 'bg-emerald-50/70 border-emerald-200 hover:bg-emerald-50'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <BadgeEmblem
                      artwork={activeStepBadge.artwork}
                      earned={activeStepBadge.earned}
                      medalTier={badgeSummary.medalTier}
                      size="sm"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {selectedDest.step}단계 배지
                      </p>
                      <p
                        className={`text-[11px] font-mono-num flex items-center gap-1 ${
                          activeStepBadge.earned
                            ? 'text-emerald-700 font-semibold'
                            : 'text-slate-500'
                        }`}
                      >
                        <span>
                          {activeStepBadge.earned
                            ? '획득 완료'
                            : `${activeStepBadge.progressLabel} 완료`}
                        </span>
                        <ArrowRight className="w-3 h-3" />
                      </p>
                    </div>
                  </button>
                )}
              </div>
            );
          })()}

          {/* Checklist */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-800">실천 마일스톤 체크리스트</h4>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {selectedDest.milestones.map((m) => {
                const effectiveDone = getEffectiveDone(m);
                const isAuto = Boolean(m.autoRule && m.autoRule !== 'ledger_30_days');
                return (
                  <div
                    key={m.id}
                    className="p-3.5 flex items-start justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <button
                      type="button"
                      disabled={isAuto}
                      onClick={() => toggleMilestone(selectedDest.step, m.id)}
                      className={`flex items-start gap-3 text-left flex-1 ${
                        isAuto ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          effectiveDone
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-slate-300 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            effectiveDone ? 'text-slate-500 line-through' : 'text-slate-900'
                          }`}
                        >
                          {m.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{m.description}</p>
                        {isAuto && (
                          <p className="text-xs text-emerald-700 mt-1">
                            가계부·서약 데이터와 자동 연동됨
                          </p>
                        )}
                      </div>
                    </button>
                    {m.id.startsWith('mm-custom-') && (
                      <button
                        type="button"
                        onClick={() => removeCustomMilestone(selectedDest.step, m.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="과제 삭제"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add Custom Milestone */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-700">이 목적지에 우리 가정 맞춤 목표 추가</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newMilestoneTitle}
                onChange={(e) => setNewMilestoneTitle(e.target.value)}
                placeholder="예: 가족 외식비 주 1회 이하 유지"
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <input
                type="text"
                value={newMilestoneDesc}
                onChange={(e) => setNewMilestoneDesc(e.target.value)}
                placeholder="세부 실행 내용 (선택)"
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <button
              type="button"
              onClick={() => addCustomMilestone(selectedDest.step)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              실천 과제 추가
            </button>
          </div>

          {/* Destination Notes */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-800">
                목적지 {selectedDest.step} 가정 재정 기도 및 메모
              </label>
              <span className="text-xs text-slate-400 inline-flex items-center gap-1">
                <RotateCcw className="w-3 h-3" /> 자동 저장됨
              </span>
            </div>
            <textarea
              rows={3}
              value={selectedDest.notes}
              onChange={(e) => updateNotes(selectedDest.step, e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              placeholder="이 단계에서 하나님께 구하는 지혜와 구체적인 실행 계획을 기록하세요."
            />
          </div>
        </div>
      </div>
    </div>
  );
};
