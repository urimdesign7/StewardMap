import React, { useMemo, useState } from 'react';
import { ArrowRight, Award, CheckCircle2, Lock } from 'lucide-react';
import { StewardshipAppState, TabKey } from '../types/stewardship';
import { BadgeCategory, evaluateAccountBadges, MedalTier } from '../utils/badges';
import { BadgeEmblem } from './BadgeEmblem';

interface BadgesViewProps {
  state: StewardshipAppState;
  accountName?: string;
  onNavigate: (tab: TabKey) => void;
}

const MEDAL_STYLES: Record<
  MedalTier,
  {
    iconBox: string;
    barClass: string;
    accentText: string;
    earnedCard: string;
    medalName: string;
  }
> = {
  none: {
    iconBox: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    barClass: 'bg-emerald-600',
    accentText: 'text-emerald-700',
    earnedCard: 'bg-white border-emerald-200',
    medalName: '도전 중',
  },
  bronze: {
    iconBox: 'bg-[#FBF0E8] border-[#D9A789] text-[#9A4B1E]',
    barClass: 'bg-[#B45E2A]',
    accentText: 'text-[#9A4B1E]',
    earnedCard: 'bg-[#FBF0E8]/45 border-[#D9A789]',
    medalName: '동메달',
  },
  silver: {
    iconBox: 'bg-slate-100 border-slate-300 text-slate-700',
    barClass: 'bg-slate-500',
    accentText: 'text-slate-700',
    earnedCard: 'bg-slate-50/90 border-slate-300',
    medalName: '은메달',
  },
  gold: {
    iconBox: 'bg-yellow-50 border-yellow-400 text-yellow-700',
    barClass: 'bg-yellow-500',
    accentText: 'text-yellow-700',
    earnedCard: 'bg-yellow-50/55 border-yellow-300',
    medalName: '금메달',
  },
};

type StatusFilter = 'all' | 'earned' | 'locked';
type CategoryFilter = 'all' | BadgeCategory;

const CATEGORY_TABS: { key: CategoryFilter; label: string }[] = [
  { key: 'all', label: '전체 배지' },
  { key: 'ownership', label: '소유권 양도서' },
  { key: 'pledge', label: '청지기 서약서' },
  { key: 'ledger', label: '30일 가계부' },
  { key: 'moneymap', label: '캠퍼스 머니맵' },
  { key: 'master', label: '완주 보상' },
];

export const BadgesView: React.FC<BadgesViewProps> = ({
  state,
  accountName,
  onNavigate,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const summary = useMemo(() => evaluateAccountBadges(state), [state]);
  const medalTheme = MEDAL_STYLES[summary.medalTier];

  const filteredBadges = useMemo(() => {
    return summary.badges.filter((badge) => {
      if (statusFilter === 'earned' && !badge.earned) return false;
      if (statusFilter === 'locked' && badge.earned) return false;
      if (categoryFilter !== 'all' && badge.category !== categoryFilter) return false;
      return true;
    });
  }, [summary.badges, statusFilter, categoryFilter]);

  const pillarStats = useMemo(() => {
    const byCat = (cat: BadgeCategory) => summary.badges.filter((b) => b.category === cat);
    const deed = byCat('ownership');
    const pledge = byCat('pledge');
    const ledger = byCat('ledger');
    const moneymap = byCat('moneymap');

    return [
      {
        label: '소유권 · 서약 결단',
        earned: [...deed, ...pledge].filter((b) => b.earned).length,
        total: deed.length + pledge.length,
        detail: `양도서 ${deed[0]?.earned ? '완료' : '대기'} · 서약서 ${pledge[0]?.earned ? '완료' : '대기'}`,
        targetTab: (deed[0]?.earned ? 'pledge' : 'ownership') as TabKey,
      },
      {
        label: '30일 가계부 챌린지',
        earned: ledger.filter((b) => b.earned).length,
        total: ledger.length,
        detail: `최고 기록 ${summary.bestMonthDays}/30일 · 이번 달 ${summary.selectedMonthDays}일`,
        targetTab: 'ledger' as TabKey,
      },
      {
        label: '캠퍼스 머니맵 1~5단계',
        earned: moneymap.filter((b) => b.earned).length,
        total: moneymap.length,
        detail: `전체 과제 ${summary.moneyMapDoneCount}/${summary.moneyMapTotalCount} 완료`,
        targetTab: 'moneymap' as TabKey,
      },
    ];
  }, [summary]);

  return (
    <div className="space-y-6">
      {/* Page Header + Account Achievement Summary */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-emerald-700">STEWARDSHIP REWARD BADGES</p>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">
            {accountName ? `${accountName}님의 청지기 배지` : '나의 청지기 배지'}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            소유권 양도서, 청지기 서약서, 30일 가계부 기록, 캠퍼스 머니맵 1~5단계 실천에 따라 계정별 보상이 기록됩니다.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${medalTheme.iconBox}`}
            >
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">
                {summary.medalLabel} · {summary.nextMedalHint}
              </p>
              <p className="text-lg font-bold text-slate-900 font-mono-num">
                {summary.earnedCount} / {summary.totalCount}종 ({summary.overallPct}%)
              </p>
            </div>
          </div>
          <div className="sm:border-l sm:border-slate-200 sm:pl-3 flex items-center gap-2 text-[11px] font-mono-num text-slate-500">
            <span className={summary.earnedCount >= 4 ? 'text-[#9A4B1E] font-bold' : ''}>
              4개 동메달
            </span>
            <span>·</span>
            <span className={summary.earnedCount >= 8 ? 'text-slate-800 font-bold' : ''}>
              8개 은메달
            </span>
            <span>·</span>
            <span className={summary.earnedCount >= 12 ? 'text-yellow-700 font-bold' : ''}>
              12개 금메달
            </span>
          </div>
        </div>
      </div>

      {/* 3-Pillar Motivation Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {pillarStats.map((pillar) => {
          const pct = pillar.total > 0 ? Math.round((pillar.earned / pillar.total) * 100) : 0;
          return (
            <button
              key={pillar.label}
              type="button"
              onClick={() => onNavigate(pillar.targetTab)}
              className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{pillar.label}</span>
                <span className="text-xs font-mono-num font-bold text-emerald-700">
                  {pillar.earned} / {pillar.total} 획득
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 mt-3 text-xs">
                <span className="text-slate-600 font-mono-num truncate">{pillar.detail}</span>
                <span className="text-emerald-700 font-medium inline-flex items-center gap-0.5 whitespace-nowrap shrink-0">
                  이동 <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {CATEGORY_TABS.map((tab) => {
            const active = categoryFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategoryFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-700 border-emerald-700 text-white font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto shrink-0">
          {(
            [
              { key: 'all', label: `전체 (${summary.totalCount})` },
              { key: 'earned', label: `획득 (${summary.earnedCount})` },
              { key: 'locked', label: `도전 중 (${summary.totalCount - summary.earnedCount})` },
            ] as { key: StatusFilter; label: string }[]
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === item.key
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Badge Grid */}
      {filteredBadges.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-700">
            선택한 조건에 해당하는 배지가 없습니다.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setCategoryFilter('all');
            }}
            className="px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
          >
            전체 배지 보기
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBadges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                badge.earned ? medalTheme.earnedCard : 'bg-slate-50/60 border-slate-200'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <BadgeEmblem
                  artwork={badge.artwork}
                  earned={badge.earned}
                  medalTier={summary.medalTier}
                  size="lg"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-semibold truncate ${
                        badge.earned ? medalTheme.accentText : 'text-slate-500'
                      }`}
                    >
                      {badge.categoryLabel} ·{' '}
                      {badge.earned
                        ? summary.medalTier === 'none'
                          ? '획득 완료'
                          : `${medalTheme.medalName} 획득`
                        : '도전 중'}
                    </span>
                    {badge.earned ? (
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${medalTheme.accentText}`} />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                  </div>
                  <h3
                    className={`text-base font-bold ${
                      badge.earned ? 'text-slate-900' : 'text-slate-700'
                    }`}
                  >
                    {badge.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed break-keep">
                    {badge.subtitle}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-slate-200/80">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 truncate">{badge.requirementText}</span>
                  <span
                    className={`font-mono-num font-semibold shrink-0 ${
                      badge.earned ? medalTheme.accentText : 'text-slate-700'
                    }`}
                  >
                    {badge.progressLabel}
                  </span>
                </div>

                <div className="w-full h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      badge.earned ? medalTheme.barClass : 'bg-slate-400'
                    }`}
                    style={{ width: `${badge.progressPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] font-mono-num text-slate-500">
                    {badge.earned
                      ? badge.earnedDetail || '달성 완료'
                      : `달성률 ${badge.progressPct}%`}
                  </span>
                  {badge.targetTab !== 'badges' && (
                    <button
                      type="button"
                      onClick={() => onNavigate(badge.targetTab)}
                      className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        badge.earned
                          ? 'text-slate-600 hover:text-slate-900'
                          : 'text-emerald-700 hover:text-emerald-800'
                      }`}
                    >
                      <span>{badge.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
