import {
  MoneyMapDestination,
  MoneyMapMilestone,
  StewardshipAppState,
  TabKey,
} from '../types/stewardship';
import { getDaysInMonth } from './finance';

export type BadgeCategory = 'ownership' | 'pledge' | 'ledger' | 'moneymap' | 'master';

export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold';

export type BadgeArtworkKey =
  | 'deed'
  | 'pledge'
  | 'ledger_1'
  | 'ledger_7'
  | 'ledger_15'
  | 'ledger_30'
  | 'map_1'
  | 'map_2'
  | 'map_3'
  | 'map_4'
  | 'map_5'
  | 'master';

export interface BadgeStatus {
  id: string;
  category: BadgeCategory;
  categoryLabel: string;
  title: string;
  subtitle: string;
  requirementText: string;
  earned: boolean;
  progressCurrent: number;
  progressTarget: number;
  progressPct: number;
  progressLabel: string;
  earnedDetail?: string;
  targetTab: TabKey;
  actionLabel: string;
  artwork: BadgeArtworkKey;
}

export interface BadgeEvaluationSummary {
  badges: BadgeStatus[];
  earnedCount: number;
  totalCount: number;
  overallPct: number;
  medalTier: MedalTier;
  medalLabel: string;
  nextMedalHint: string;
  selectedMonthDays: number;
  bestMonthDays: number;
  bestMonthKey: string | null;
  moneyMapDoneCount: number;
  moneyMapTotalCount: number;
  stepBadgesEarned: number;
  nextRecommended: BadgeStatus[];
}

export function getLedgerMonthDayStats(state: StewardshipAppState): {
  selectedMonthDays: number;
  bestMonthDays: number;
  bestMonthKey: string | null;
} {
  const daysByMonth = new Map<string, Set<string>>();

  for (const entry of state.entries) {
    if (!entry.date || entry.date.length < 7) continue;
    const monthKey = entry.date.slice(0, 7);
    const maxDays = getDaysInMonth(monthKey);
    let daySet = daysByMonth.get(monthKey);
    if (!daySet) {
      daySet = new Set<string>();
      daysByMonth.set(monthKey, daySet);
    }
    const dayNum = Number(entry.date.split('-')[2]);
    const normalizedDay = Number.isFinite(dayNum)
      ? Math.min(maxDays, Math.max(1, dayNum))
      : 1;
    daySet.add(String(normalizedDay));
  }

  const selectedMonthDays = daysByMonth.get(state.selectedMonth)?.size ?? 0;
  let bestMonthDays = selectedMonthDays;
  let bestMonthKey: string | null = selectedMonthDays > 0 ? state.selectedMonth : null;

  for (const [monthKey, daySet] of daysByMonth.entries()) {
    if (daySet.size > bestMonthDays) {
      bestMonthDays = daySet.size;
      bestMonthKey = monthKey;
    }
  }

  return { selectedMonthDays, bestMonthDays, bestMonthKey };
}

export function resolveMoneyMapAutoRule(
  rule: MoneyMapMilestone['autoRule'] | undefined,
  state: StewardshipAppState,
  bestMonthDays: number
): boolean | null {
  if (!rule) return null;
  if (rule === 'deed_signed') return Boolean(state.ownershipDeed.signed);
  if (rule === 'pledge_signed') return Boolean(state.stewardshipPledge.signed);
  if (rule === 'ledger_30_days') return bestMonthDays >= 30;
  if (rule === 'budget_created') {
    return Object.values(state.budgets || {}).some((monthAlloc) =>
      Object.values(monthAlloc || {}).some((v) => v > 0)
    );
  }
  if (rule === 'no_debt') {
    const totalDebt = state.debts.reduce((acc, d) => acc + d.balance, 0);
    return state.debts.length > 0 && totalDebt === 0;
  }
  return null;
}

export function isMoneyMapMilestoneDone(
  milestone: MoneyMapMilestone,
  state: StewardshipAppState,
  bestMonthDays?: number
): boolean {
  const days = bestMonthDays ?? getLedgerMonthDayStats(state).bestMonthDays;
  const auto = resolveMoneyMapAutoRule(milestone.autoRule, state, days);
  return auto !== null ? auto : milestone.completed;
}

export function getMoneyMapStepProgress(
  dest: MoneyMapDestination,
  state: StewardshipAppState,
  bestMonthDays?: number
): { done: number; total: number; isComplete: boolean } {
  const days = bestMonthDays ?? getLedgerMonthDayStats(state).bestMonthDays;
  const total = dest.milestones.length;
  const done = dest.milestones.filter((m) =>
    isMoneyMapMilestoneDone(m, state, days)
  ).length;
  return {
    done,
    total,
    isComplete: total > 0 && done === total,
  };
}

const STEP_BADGE_META: Record<
  number,
  { title: string; subtitle: string; artwork: BadgeArtworkKey }
> = {
  1: {
    title: '1단계 · 재정 기초 세우기',
    subtitle: '소유권 고백, 서약, 30일 기록과 예산의 기초를 세웠습니다.',
    artwork: 'map_1',
  },
  2: {
    title: '2단계 · 부채에서 자유하기',
    subtitle: '소비자 부채를 정직하고 성실하게 청산하는 단계를 완수했습니다.',
    artwork: 'map_2',
  },
  3: {
    title: '3단계 · 재정 안정과 대비',
    subtitle: '3~6개월 비상자금과 가정 안전망 구축을 완료했습니다.',
    artwork: 'map_3',
  },
  4: {
    title: '4단계 · 장기 부채 종결과 나눔',
    subtitle: '장기 부채 청산과 은퇴 대비, 관대한 섬김의 여정을 이뤘습니다.',
    artwork: 'map_4',
  },
  5: {
    title: '5단계 · 영원한 유산 남기기',
    subtitle: '신앙과 청지기 원칙을 다음 세대에 전수하는 단계를 완수했습니다.',
    artwork: 'map_5',
  },
};

export function evaluateAccountBadges(
  state: StewardshipAppState
): BadgeEvaluationSummary {
  const { selectedMonthDays, bestMonthDays, bestMonthKey } =
    getLedgerMonthDayStats(state);

  const deedSigned = Boolean(state.ownershipDeed.signed);
  const pledgeSigned = Boolean(state.stewardshipPledge.signed);
  const pledgeCheckedCount = state.stewardshipPledge.clauses.filter(
    (c) => c.checked
  ).length;
  const pledgeTotalClauses = state.stewardshipPledge.clauses.length || 5;

  const ownershipBadge: BadgeStatus = {
    id: 'ownership_deed',
    category: 'ownership',
    categoryLabel: '소유권 양도서',
    title: '주권 고백 · 소유권 양도',
    subtitle: '만물의 참 주인이 하나님이심을 문서로 서명 고백했습니다.',
    requirementText: '소유권 양도서 서명 확정',
    earned: deedSigned,
    progressCurrent: deedSigned ? 1 : 0,
    progressTarget: 1,
    progressPct: deedSigned ? 100 : 0,
    progressLabel: deedSigned ? '서명 완료' : '서명 대기',
    earnedDetail: deedSigned
      ? state.ownershipDeed.signedAt
        ? `${state.ownershipDeed.signedAt} 서명`
        : '서명 확정'
      : undefined,
    targetTab: 'ownership',
    actionLabel: deedSigned ? '양도서 보기' : '양도서 서명하기',
    artwork: 'deed',
  };

  const pledgeBadge: BadgeStatus = {
    id: 'stewardship_pledge',
    category: 'pledge',
    categoryLabel: '청지기 서약서',
    title: '신실한 청지기 서약',
    subtitle: '5대 성경적 재정 원칙을 삶의 기준으로 삼기로 서약했습니다.',
    requirementText: '청지기 서약서 동의 및 서약 확정',
    earned: pledgeSigned,
    progressCurrent: pledgeSigned ? pledgeTotalClauses : pledgeCheckedCount,
    progressTarget: pledgeTotalClauses,
    progressPct: pledgeSigned
      ? 100
      : Math.round((pledgeCheckedCount / pledgeTotalClauses) * 100),
    progressLabel: pledgeSigned
      ? '서약 완료'
      : `${pledgeCheckedCount}/${pledgeTotalClauses} 항목`,
    earnedDetail: pledgeSigned
      ? state.stewardshipPledge.signedAt
        ? `${state.stewardshipPledge.signedAt} 서약`
        : '서약 확정'
      : undefined,
    targetTab: 'pledge',
    actionLabel: pledgeSigned ? '서약서 보기' : '서약 확정하기',
    artwork: 'pledge',
  };

  const ledgerTiers: {
    id: string;
    days: number;
    title: string;
    subtitle: string;
    artwork: BadgeArtworkKey;
  }[] = [
    {
      id: 'ledger_day_1',
      days: 1,
      title: '첫 기록의 걸음',
      subtitle: '청지기 가계부의 첫날 수입·지출을 정직하게 기록했습니다.',
      artwork: 'ledger_1',
    },
    {
      id: 'ledger_day_7',
      days: 7,
      title: '7일 말씀 절제',
      subtitle: '한 주간 매일 소비와 드림을 돌아보며 기록 습관을 세웠습니다.',
      artwork: 'ledger_7',
    },
    {
      id: 'ledger_day_15',
      days: 15,
      title: '15일 성실의 습관',
      subtitle: '한 달의 절반을 신실하게 기록하며 지출 흐름을 파악했습니다.',
      artwork: 'ledger_15',
    },
    {
      id: 'ledger_day_30',
      days: 30,
      title: '30일 가계부 완주',
      subtitle: '30일 청지기 가계부 챌린지를 온전히 완주했습니다.',
      artwork: 'ledger_30',
    },
  ];

  const ledgerBadges: BadgeStatus[] = ledgerTiers.map((tier) => {
    const clamped = Math.min(tier.days, bestMonthDays);
    const earned = bestMonthDays >= tier.days;
    return {
      id: tier.id,
      category: 'ledger',
      categoryLabel: '30일 가계부',
      title: tier.title,
      subtitle: tier.subtitle,
      requirementText: `한 달 내 ${tier.days}일 이상 가계부 기록`,
      earned,
      progressCurrent: clamped,
      progressTarget: tier.days,
      progressPct: Math.min(100, Math.round((clamped / tier.days) * 100)),
      progressLabel: `${clamped}/${tier.days}일`,
      earnedDetail: earned
        ? bestMonthKey
          ? `${bestMonthKey.replace('-', '.')} 달성`
          : `${tier.days}일 달성`
        : undefined,
      targetTab: 'ledger',
      actionLabel: earned ? '가계부 보기' : '가계부 기록하기',
      artwork: tier.artwork,
    };
  });

  let moneyMapDoneCount = 0;
  let moneyMapTotalCount = 0;
  const stepBadges: BadgeStatus[] = [];

  for (const dest of state.moneyMap) {
    const stepProgress = getMoneyMapStepProgress(dest, state, bestMonthDays);
    moneyMapDoneCount += stepProgress.done;
    moneyMapTotalCount += stepProgress.total;

    const meta = STEP_BADGE_META[dest.step] || {
      title: `${dest.step}단계 · ${dest.title}`,
      subtitle: dest.subtitle,
      artwork: 'map_1' as BadgeArtworkKey,
    };

    stepBadges.push({
      id: `moneymap_step_${dest.step}`,
      category: 'moneymap',
      categoryLabel: '캠퍼스 머니맵',
      title: meta.title,
      subtitle: meta.subtitle,
      requirementText: `머니맵 ${dest.step}단계 ${stepProgress.total}개 과제 완료`,
      earned: stepProgress.isComplete,
      progressCurrent: stepProgress.done,
      progressTarget: stepProgress.total,
      progressPct:
        stepProgress.total > 0
          ? Math.round((stepProgress.done / stepProgress.total) * 100)
          : 0,
      progressLabel: `${stepProgress.done}/${stepProgress.total} 과제`,
      earnedDetail: stepProgress.isComplete ? `STEP ${dest.step} 완수` : undefined,
      targetTab: 'moneymap',
      actionLabel: stepProgress.isComplete ? '단계 확인' : '과제 점검하기',
      artwork: meta.artwork,
    });
  }

  const coreBadges: BadgeStatus[] = [
    ownershipBadge,
    pledgeBadge,
    ...ledgerBadges,
    ...stepBadges,
  ];
  const coreEarnedCount = coreBadges.filter((b) => b.earned).length;
  const allCoreEarned = coreBadges.length > 0 && coreEarnedCount === coreBadges.length;

  const masterBadge: BadgeStatus = {
    id: 'steward_master',
    category: 'master',
    categoryLabel: '청지기 완주',
    title: '온전한 청지기 여정 완주',
    subtitle: '양도서, 서약서, 30일 가계부, 머니맵 5단계까지 모든 여정을 완주했습니다.',
    requirementText: `핵심 배지 ${coreBadges.length}종 모두 획득`,
    earned: allCoreEarned,
    progressCurrent: coreEarnedCount,
    progressTarget: coreBadges.length,
    progressPct:
      coreBadges.length > 0
        ? Math.round((coreEarnedCount / coreBadges.length) * 100)
        : 0,
    progressLabel: `${coreEarnedCount}/${coreBadges.length} 배지`,
    earnedDetail: allCoreEarned ? '전 과정 완주' : undefined,
    targetTab: 'badges',
    actionLabel: allCoreEarned ? '전체 배지 보기' : '여정 확인하기',
    artwork: 'master',
  };

  const badges = [...coreBadges, masterBadge];
  const earnedCount = badges.filter((b) => b.earned).length;
  const totalCount = badges.length;
  const overallPct = totalCount > 0 ? Math.round((earnedCount / totalCount) * 100) : 0;
  const stepBadgesEarned = stepBadges.filter((b) => b.earned).length;

  const medalTier: MedalTier =
    earnedCount >= 12
      ? 'gold'
      : earnedCount >= 8
      ? 'silver'
      : earnedCount >= 4
      ? 'bronze'
      : 'none';

  const medalLabel =
    medalTier === 'gold'
      ? '금메달 등급 (12/12)'
      : medalTier === 'silver'
      ? '은메달 등급'
      : medalTier === 'bronze'
      ? '동메달 등급'
      : '청지기 도전 중';

  const nextMedalHint =
    medalTier === 'gold'
      ? '최고 등급인 금메달을 달성했습니다'
      : medalTier === 'silver'
      ? `금메달(12개)까지 ${12 - earnedCount}개 남음`
      : medalTier === 'bronze'
      ? `은메달(8개)까지 ${8 - earnedCount}개 남음`
      : `동메달(4개)까지 ${4 - earnedCount}개 남음`;

  const nextRecommended = badges
    .filter((b) => !b.earned && b.category !== 'master')
    .sort((a, b) => b.progressPct - a.progressPct)
    .slice(0, 3);

  return {
    badges,
    earnedCount,
    totalCount,
    overallPct,
    medalTier,
    medalLabel,
    nextMedalHint,
    selectedMonthDays,
    bestMonthDays,
    bestMonthKey,
    moneyMapDoneCount,
    moneyMapTotalCount,
    stepBadgesEarned,
    nextRecommended,
  };
}
