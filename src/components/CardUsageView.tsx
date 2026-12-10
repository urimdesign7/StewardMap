import React, { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { CardType, CardUsageEntry, StewardshipAppState } from '../types/stewardship';
import { downloadCSV, formatKRW, formatYM } from '../utils/finance';

interface CardUsageViewProps {
  state: StewardshipAppState;
  onAddCardUsage: (item: Omit<CardUsageEntry, 'id'>) => void;
  onUpdateCardUsage: (item: CardUsageEntry) => void;
  onDeleteCardUsage: (id: string) => void;
}

const DEFAULT_CARD_PRESETS = [
  '국민카드',
  '신한카드',
  '삼성카드',
  '현대카드',
  '롯데카드',
  '우리카드',
  '하나카드',
  '농협카드',
];

const CATEGORY_PRESETS = [
  '월 청구 총액',
  '식비/외식',
  '생활/쇼핑',
  '교통/주유',
  '구독/통신',
  '의료/보험',
  '교육/육아',
  '기타',
];

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftMonth(ym: string, offset: number): string {
  const [yStr, mStr] = ym.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return ym;
  const d = new Date(y, m - 1 + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function shortMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  if (!y || !m) return ym;
  return `${Number(m)}월`;
}

function formatCompactKRW(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 100000000) {
    return `${sign}${(abs / 100000000).toFixed(1)}억`;
  }
  if (abs >= 10000) {
    const man = abs / 10000;
    return `${sign}${man % 1 === 0 ? man.toFixed(0) : man.toFixed(1)}만`;
  }
  return `${sign}${abs.toLocaleString('ko-KR')}`;
}

export const CardUsageView: React.FC<CardUsageViewProps> = ({
  state,
  onAddCardUsage,
  onUpdateCardUsage,
  onDeleteCardUsage,
}) => {
  const cardUsages = state.cardUsages || [];

  // Active month for card dashboard inspection (syncs when top header month changes)
  const [activeMonth, setActiveMonth] = useState<string>(state.selectedMonth);
  useEffect(() => {
    setActiveMonth(state.selectedMonth);
  }, [state.selectedMonth]);

  // Chart & breakdown controls
  const [trendRange, setTrendRange] = useState<6 | 12>(6);
  const [breakdownScope, setBreakdownScope] = useState<'month' | 'period'>('month');
  const [listMode, setListMode] = useState<'month' | 'all' | 'summary'>('month');
  const [typeFilter, setTypeFilter] = useState<'all' | CardType>('all');
  const [cardFilter, setCardFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState<string>(() => getTodayDateString());
  const [month, setMonth] = useState<string>(() => getTodayDateString().slice(0, 7));
  const [cardName, setCardName] = useState<string>('국민카드');
  const [cardType, setCardType] = useState<CardType>('신용카드');
  const [category, setCategory] = useState<string>('월 청구 총액');
  const [description, setDescription] = useState<string>('');
  const [amountStr, setAmountStr] = useState<string>('');
  const [memo, setMemo] = useState<string>('');

  // Filtered by cardType for top-level consistency
  const typeFilteredUsages = useMemo(() => {
    if (typeFilter === 'all') return cardUsages;
    return cardUsages.filter((u) => u.cardType === typeFilter);
  }, [cardUsages, typeFilter]);

  // Known unique card names (existing user cards + default presets)
  const uniqueCardNames = useMemo(() => {
    const existing = Array.from(new Set(cardUsages.map((c) => c.cardName).filter(Boolean)));
    return existing.sort((a, b) => a.localeCompare(b, 'ko'));
  }, [cardUsages]);

  const cardPresetButtons = useMemo(() => {
    const set = new Set<string>([...uniqueCardNames, ...DEFAULT_CARD_PRESETS]);
    return Array.from(set).slice(0, 10);
  }, [uniqueCardNames]);

  // Build trend window ending on activeMonth (6 or 12 months)
  const trendMonths = useMemo(() => {
    const months: string[] = [];
    for (let i = trendRange - 1; i >= 0; i--) {
      months.push(shiftMonth(activeMonth, -i));
    }
    return months;
  }, [activeMonth, trendRange]);

  const monthlyTotalsMap = useMemo(() => {
    const map = new Map<
      string,
      { total: number; credit: number; debit: number; count: number; byCard: Map<string, number> }
    >();
    for (const u of typeFilteredUsages) {
      const m = u.month || u.date.slice(0, 7);
      const entry = map.get(m) || {
        total: 0,
        credit: 0,
        debit: 0,
        count: 0,
        byCard: new Map<string, number>(),
      };
      entry.total += u.amount;
      if (u.cardType === '신용카드') entry.credit += u.amount;
      else entry.debit += u.amount;
      entry.count += 1;
      entry.byCard.set(u.cardName, (entry.byCard.get(u.cardName) || 0) + u.amount);
      map.set(m, entry);
    }
    return map;
  }, [typeFilteredUsages]);

  const trendSeries = useMemo(() => {
    return trendMonths.map((ym) => {
      const stat = monthlyTotalsMap.get(ym);
      return {
        month: ym,
        label: shortMonthLabel(ym),
        yearShort: ym.slice(2, 4),
        total: stat?.total || 0,
        count: stat?.count || 0,
      };
    });
  }, [trendMonths, monthlyTotalsMap]);

  const maxTrendAmount = useMemo(
    () => Math.max(...trendSeries.map((s) => s.total), 100000),
    [trendSeries]
  );

  // KPI calculations
  const activeMonthStat = monthlyTotalsMap.get(activeMonth) || {
    total: 0,
    credit: 0,
    debit: 0,
    count: 0,
    byCard: new Map<string, number>(),
  };
  const prevMonthKey = shiftMonth(activeMonth, -1);
  const prevMonthTotal = monthlyTotalsMap.get(prevMonthKey)?.total || 0;
  const momDiff = activeMonthStat.total - prevMonthTotal;
  const momPct =
    prevMonthTotal > 0 ? ((momDiff / prevMonthTotal) * 100).toFixed(1) : null;

  // Recent 6-month average (over months with recorded spend, or full 6 months if none)
  const recent6Stats = useMemo(() => {
    const months6: string[] = [];
    for (let i = 5; i >= 0; i--) {
      months6.push(shiftMonth(activeMonth, -i));
    }
    const recorded = months6
      .map((m) => monthlyTotalsMap.get(m)?.total || 0)
      .filter((v) => v > 0);
    const sum = recorded.reduce((acc, v) => acc + v, 0);
    return {
      avg: recorded.length > 0 ? Math.round(sum / recorded.length) : 0,
      activeCount: recorded.length,
    };
  }, [activeMonth, monthlyTotalsMap]);

  const trendAvg = useMemo(() => {
    const nonZero = trendSeries.filter((s) => s.total > 0);
    if (nonZero.length === 0) return 0;
    return Math.round(nonZero.reduce((acc, s) => acc + s.total, 0) / nonZero.length);
  }, [trendSeries]);

  // Annual total for activeMonth's year
  const activeYear = activeMonth.slice(0, 4);
  const annualStats = useMemo(() => {
    let total = 0;
    let count = 0;
    const months = new Set<string>();
    for (const u of typeFilteredUsages) {
      const m = u.month || u.date.slice(0, 7);
      if (m.startsWith(activeYear)) {
        total += u.amount;
        count += 1;
        months.add(m);
      }
    }
    return { total, count, monthCount: months.size };
  }, [typeFilteredUsages, activeYear]);

  // Card breakdown (either activeMonth or current trend period)
  const cardBreakdown = useMemo(() => {
    const scopeMonthSet = new Set(trendMonths);
    const items = typeFilteredUsages.filter((u) => {
      const m = u.month || u.date.slice(0, 7);
      return breakdownScope === 'month' ? m === activeMonth : scopeMonthSet.has(m);
    });
    const map = new Map<string, { cardName: string; amount: number; count: number; types: Set<CardType> }>();
    let grandTotal = 0;
    for (const u of items) {
      grandTotal += u.amount;
      const cur = map.get(u.cardName) || {
        cardName: u.cardName,
        amount: 0,
        count: 0,
        types: new Set<CardType>(),
      };
      cur.amount += u.amount;
      cur.count += 1;
      cur.types.add(u.cardType);
      map.set(u.cardName, cur);
    }
    const list = Array.from(map.values())
      .map((item) => ({
        cardName: item.cardName,
        amount: item.amount,
        count: item.count,
        typeLabel: Array.from(item.types).join('·'),
        pct: grandTotal > 0 ? (item.amount / grandTotal) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
    return { list, grandTotal };
  }, [typeFilteredUsages, breakdownScope, activeMonth, trendMonths]);

  const topCardActiveMonth = useMemo(() => {
    let bestName = '';
    let bestAmount = 0;
    for (const [name, amt] of activeMonthStat.byCard.entries()) {
      if (amt > bestAmount) {
        bestName = name;
        bestAmount = amt;
      }
    }
    const pct =
      activeMonthStat.total > 0 ? Math.round((bestAmount / activeMonthStat.total) * 100) : 0;
    return { name: bestName, amount: bestAmount, pct };
  }, [activeMonthStat]);

  // Filtered detailed entries
  const filteredEntries = useMemo(() => {
    return typeFilteredUsages
      .filter((u) => {
        const m = u.month || u.date.slice(0, 7);
        if (listMode === 'month' && m !== activeMonth) return false;
        if (cardFilter !== 'all' && u.cardName !== cardFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const hit =
            u.cardName.toLowerCase().includes(q) ||
            u.category.toLowerCase().includes(q) ||
            u.description.toLowerCase().includes(q) ||
            (u.memo || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [typeFilteredUsages, listMode, activeMonth, cardFilter, searchQuery]);

  const filteredSum = useMemo(
    () => filteredEntries.reduce((acc, u) => acc + u.amount, 0),
    [filteredEntries]
  );

  // Full monthly summary table rows (all recorded months desc)
  const allMonthSummaryRows = useMemo(() => {
    const months = Array.from(monthlyTotalsMap.keys()).sort((a, b) => b.localeCompare(a));
    return months.map((ym) => {
      const stat = monthlyTotalsMap.get(ym)!;
      const prev = monthlyTotalsMap.get(shiftMonth(ym, -1))?.total || 0;
      const diff = stat.total - prev;
      let topCard = '-';
      let topAmt = 0;
      for (const [cName, amt] of stat.byCard.entries()) {
        if (amt > topAmt) {
          topCard = cName;
          topAmt = amt;
        }
      }
      return {
        month: ym,
        total: stat.total,
        credit: stat.credit,
        debit: stat.debit,
        count: stat.count,
        prevTotal: prev,
        diff,
        topCard,
      };
    });
  }, [monthlyTotalsMap]);

  const resetForm = () => {
    const today = getTodayDateString();
    setEditingId(null);
    setDate(today);
    setMonth(today.slice(0, 7));
    setCardName(uniqueCardNames[0] || '국민카드');
    setCardType('신용카드');
    setCategory('월 청구 총액');
    setDescription('');
    setAmountStr('');
    setMemo('');
  };

  const handleOpenCreateForm = () => {
    if (showForm && !editingId) {
      setShowForm(false);
      return;
    }
    resetForm();
    setShowForm(true);
  };

  const handleStartEdit = (item: CardUsageEntry) => {
    setEditingId(item.id);
    setDate(item.date);
    setMonth(item.month || item.date.slice(0, 7));
    setCardName(item.cardName);
    setCardType(item.cardType);
    setCategory(item.category);
    setDescription(item.description);
    setAmountStr(String(item.amount));
    setMemo(item.memo || '');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountStr.replace(/,/g, ''));
    const cleanCard = cardName.trim();
    if (!cleanCard || !numericAmount || numericAmount <= 0) return;

    const finalDescription =
      description.trim() || `${formatYM(month)} ${cleanCard} ${category}`;

    if (editingId) {
      onUpdateCardUsage({
        id: editingId,
        month,
        date,
        cardName: cleanCard,
        cardType,
        category: category.trim() || '월 청구 총액',
        description: finalDescription,
        amount: numericAmount,
        memo: memo.trim() || undefined,
      });
    } else {
      onAddCardUsage({
        month,
        date,
        cardName: cleanCard,
        cardType,
        category: category.trim() || '월 청구 총액',
        description: finalDescription,
        amount: numericAmount,
        memo: memo.trim() || undefined,
      });
    }
    setActiveMonth(month);
    resetForm();
    setShowForm(false);
  };

  const handleExportCSV = () => {
    const headers = ['집계월', '사용/결제일', '카드명', '유형', '구분', '내용', '금액', '메모'];
    const rows = cardUsages
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((u) => [
        u.month,
        u.date,
        u.cardName,
        u.cardType,
        u.category,
        u.description,
        u.amount,
        u.memo || '',
      ]);
    downloadCSV(`청지기_카드사용현황_${activeMonth}.csv`, headers, rows);
  };

  const highestTrendMonth = useMemo(() => {
    const nonZero = trendSeries.filter((s) => s.total > 0);
    if (nonZero.length === 0) return null;
    return nonZero.reduce((best, cur) => (cur.total > best.total ? cur : best), nonZero[0]);
  }, [trendSeries]);

  const lowestTrendMonth = useMemo(() => {
    const nonZero = trendSeries.filter((s) => s.total > 0);
    if (nonZero.length === 0) return null;
    return nonZero.reduce((best, cur) => (cur.total < best.total ? cur : best), nonZero[0]);
  }, [trendSeries]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-emerald-700">
            독립 카드 사용 트래커 · 전체 가계부 수입·지출 합계 미포함
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            카드 사용현황 · 월별 추이
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            전체 재정관리 장부와 분리하여 월별 카드 사용금액과 카드별 비중 추이만 한눈에 관리합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Card Type Segmented Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['all', '신용카드', '체크카드'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? '전체 카드' : t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={cardUsages.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={handleOpenCreateForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showForm && !editingId ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showForm && !editingId ? '입력창 닫기' : '카드 사용 기록'}
          </button>
        </div>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-emerald-300 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {editingId ? '카드 사용 내역 수정' : '새 카드 사용 내역 기록'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                월 청구 총액 한 건으로 기록하거나, 세부 카드 사용 건별로 기록해도 자동으로 월별 합산됩니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              닫기
            </button>
          </div>

          {/* Quick Card Name Presets */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600">카드 빠른 선택</span>
            <div className="flex flex-wrap gap-1.5">
              {cardPresetButtons.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCardName(preset)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    cardName === preset
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                사용/결제일
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setDate(nextDate);
                  if (nextDate.length >= 7) {
                    setMonth(nextDate.slice(0, 7));
                  }
                }}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                집계 기준월
              </label>
              <input
                type="month"
                required
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">카드명</label>
              <input
                type="text"
                required
                maxLength={60}
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                placeholder="예: 국민카드"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">카드 유형</label>
              <select
                value={cardType}
                onChange={(e) => setCardType(e.target.value as CardType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="신용카드">신용카드</option>
                <option value="체크카드">체크카드</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">사용 구분</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {CATEGORY_PRESETS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">금액 (원)</label>
              <input
                type="number"
                required
                min={1}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="850000"
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                내용 (미입력 시 자동 생성)
              </label>
              <input
                type="text"
                maxLength={160}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={`예: ${formatYM(month)} ${cardName || '카드'} 청구액`}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">메모 (선택)</label>
              <input
                type="text"
                maxLength={300}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="예: 고정비 포함, 할부 2/3회차 등"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
              >
                {editingId ? '수정 저장' : '카드 내역 저장'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Active Month Total */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{formatYM(activeMonth)} 카드 사용액</span>
            <CreditCard className="w-4 h-4 text-emerald-700 shrink-0" />
          </div>
          <p className="text-2xl font-bold font-mono-num text-slate-900">
            {formatKRW(activeMonthStat.total)}
          </p>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            {prevMonthTotal > 0 ? (
              <>
                {momDiff > 0 ? (
                  <TrendingUp className="w-3.5 h-3.5 text-red-600 shrink-0" />
                ) : momDiff < 0 ? (
                  <TrendingDown className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                ) : null}
                <span
                  className={`font-mono-num font-medium ${
                    momDiff > 0
                      ? 'text-red-700'
                      : momDiff < 0
                      ? 'text-emerald-700'
                      : 'text-slate-600'
                  }`}
                >
                  전월 대비 {momDiff >= 0 ? '+' : ''}
                  {formatKRW(momDiff)}
                  {momPct !== null ? ` (${momDiff >= 0 ? '+' : ''}${momPct}%)` : ''}
                </span>
              </>
            ) : (
              <span>
                {activeMonthStat.count > 0
                  ? `${activeMonthStat.count}건 기록 · 전월 비교 데이터 없음`
                  : '기록된 카드 내역 없음'}
              </span>
            )}
          </div>
        </div>

        {/* KPI 2: 6-Month Average */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-slate-500">최근 6개월 월평균</div>
          <p className="text-2xl font-bold font-mono-num text-slate-900">
            {formatKRW(recent6Stats.avg)}
          </p>
          <p className="text-xs text-slate-500">
            {recent6Stats.activeCount > 0
              ? `최근 6개월 중 ${recent6Stats.activeCount}개월 기록 기준`
              : '최근 6개월 기록 없음'}
          </p>
        </div>

        {/* KPI 3: Annual Total */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-slate-500">{activeYear}년 누적 사용액</div>
          <p className="text-2xl font-bold font-mono-num text-slate-900">
            {formatKRW(annualStats.total)}
          </p>
          <p className="text-xs text-slate-500 font-mono-num">
            {annualStats.monthCount}개월 · 총 {annualStats.count}건
          </p>
        </div>

        {/* KPI 4: Top Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-slate-500">
            {formatYM(activeMonth)} 최다 사용 카드
          </div>
          <p className="text-2xl font-bold text-slate-900 truncate">
            {topCardActiveMonth.name || '기록 없음'}
          </p>
          <p className="text-xs text-slate-500 font-mono-num">
            {topCardActiveMonth.amount > 0
              ? `${formatKRW(topCardActiveMonth.amount)} · 전체의 ${topCardActiveMonth.pct}%`
              : '이달 카드 사용을 기록해 보세요'}
          </p>
        </div>
      </div>

      {/* Main Analytics Split: Monthly Trend Chart (8 cols) + Per-Card Breakdown (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Monthly Trend Bar Chart */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">월별 카드 사용 추이</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                막대를 클릭하면 해당 월의 카드별 비중과 상세 내역을 바로 확인할 수 있습니다.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setTrendRange(6)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  trendRange === 6
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                최근 6개월
              </button>
              <button
                type="button"
                onClick={() => setTrendRange(12)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  trendRange === 12
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                최근 12개월
              </button>
            </div>
          </div>

          {/* Interactive SVG Monthly Trend Chart */}
          <div className="w-full overflow-x-auto">
            {(() => {
              const svgW = 720;
              const svgH = 244;
              const padTop = 28;
              const padBottom = 42;
              const padX = 18;
              const plotH = svgH - padTop - padBottom;
              const plotW = svgW - padX * 2;
              const slotW = plotW / trendSeries.length;
              const barW = Math.min(44, Math.max(20, slotW * 0.56));
              const avgY =
                trendAvg > 0
                  ? padTop + plotH - Math.min(plotH, Math.max(8, (trendAvg / maxTrendAmount) * plotH))
                  : null;

              return (
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  role="img"
                  aria-label="월별 카드 사용 추이 차트"
                  className="w-full h-60 select-none"
                >
                  {/* Baseline & Mid Gridlines */}
                  <line
                    x1={padX}
                    y1={padTop + plotH}
                    x2={svgW - padX}
                    y2={padTop + plotH}
                    stroke="#e2e8f0"
                    strokeWidth={1}
                  />
                  <line
                    x1={padX}
                    y1={padTop + plotH / 2}
                    x2={svgW - padX}
                    y2={padTop + plotH / 2}
                    stroke="#f1f5f9"
                    strokeWidth={1}
                  />

                  {/* Bars */}
                  {trendSeries.map((bar, idx) => {
                    const isSelected = bar.month === activeMonth;
                    const isOverAvg = trendAvg > 0 && bar.total > trendAvg;
                    const cx = padX + slotW * idx + slotW / 2;
                    const barH =
                      bar.total > 0
                        ? Math.max(8, Math.round((bar.total / maxTrendAmount) * plotH))
                        : 3;
                    const y = padTop + plotH - barH;
                    const fill =
                      bar.total === 0
                        ? '#e2e8f0'
                        : isSelected
                        ? '#047857'
                        : isOverAvg
                        ? '#475569'
                        : '#cbd5e1';

                    return (
                      <g
                        key={bar.month}
                        onClick={() => {
                          setActiveMonth(bar.month);
                          if (listMode === 'summary') setListMode('month');
                        }}
                        className="cursor-pointer group"
                      >
                        <title>{`${formatYM(bar.month)}: ${formatKRW(bar.total)} (${bar.count}건)`}</title>
                        {/* Invisible full-column click target */}
                        <rect
                          x={padX + slotW * idx}
                          y={0}
                          width={slotW}
                          height={svgH}
                          fill="transparent"
                        />
                        {/* Value Label */}
                        <text
                          x={cx}
                          y={Math.max(14, y - 7)}
                          textAnchor="middle"
                          className={`text-[11px] font-mono-num ${
                            bar.total === 0
                              ? 'fill-slate-300'
                              : isSelected
                              ? 'fill-emerald-800 font-bold'
                              : 'fill-slate-600'
                          }`}
                        >
                          {bar.total > 0 ? formatCompactKRW(bar.total) : '-'}
                        </text>
                        {/* Bar Rect */}
                        <rect
                          x={cx - barW / 2}
                          y={y}
                          width={barW}
                          height={barH}
                          rx={5}
                          fill={fill}
                        />
                        {/* Month & Year Labels */}
                        <text
                          x={cx}
                          y={padTop + plotH + 18}
                          textAnchor="middle"
                          className={`text-xs font-mono-num ${
                            isSelected ? 'fill-emerald-800 font-bold' : 'fill-slate-600'
                          }`}
                        >
                          {bar.label}
                        </text>
                        <text
                          x={cx}
                          y={padTop + plotH + 33}
                          textAnchor="middle"
                          className="text-[10px] font-mono-num fill-slate-400"
                        >
                          {bar.yearShort}년
                        </text>
                      </g>
                    );
                  })}

                  {/* Dashed Average Line */}
                  {avgY !== null && (
                    <g className="pointer-events-none">
                      <line
                        x1={padX}
                        y1={avgY}
                        x2={svgW - padX}
                        y2={avgY}
                        stroke="#d97706"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                      />
                      <rect
                        x={svgW - padX - 88}
                        y={Math.max(2, avgY - 19)}
                        width={88}
                        height={16}
                        rx={4}
                        fill="#fffbeb"
                      />
                      <text
                        x={svgW - padX - 44}
                        y={Math.max(13, avgY - 8)}
                        textAnchor="middle"
                        className="text-[10px] font-mono-num font-semibold fill-amber-800"
                      >
                        평균 {formatCompactKRW(trendAvg)}
                      </text>
                    </g>
                  )}
                </svg>
              );
            })()}
          </div>

          {/* Chart Summary Strip */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              <span>기준월: <strong className="text-emerald-800 font-mono-num">{formatYM(activeMonth)}</strong></span>
              <span aria-hidden="true">·</span>
              <span>기간 월평균: <strong className="text-slate-800 font-mono-num">{formatKRW(trendAvg)}</strong></span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono-num">
              {highestTrendMonth && (
                <span>
                  최고 {formatYM(highestTrendMonth.month)} {formatKRW(highestTrendMonth.total)}
                </span>
              )}
              {highestTrendMonth && lowestTrendMonth && lowestTrendMonth.month !== highestTrendMonth.month && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    최저 {formatYM(lowestTrendMonth.month)} {formatKRW(lowestTrendMonth.total)}
                  </span>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Per-Card Breakdown Panel */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">카드별 사용 현황</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  카드를 클릭하면 아래 내역이 필터링됩니다.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setBreakdownScope('month')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    breakdownScope === 'month'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  선택 월
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownScope('period')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    breakdownScope === 'period'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {trendRange}개월
                </button>
              </div>
            </div>

            {cardBreakdown.list.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm text-slate-500">
                  {breakdownScope === 'month'
                    ? `${formatYM(activeMonth)} 카드 기록이 없습니다.`
                    : `최근 ${trendRange}개월 카드 기록이 없습니다.`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {cardBreakdown.list.map((c) => {
                  const isActiveCard = cardFilter === c.cardName;
                  return (
                    <button
                      key={c.cardName}
                      type="button"
                      onClick={() => setCardFilter(isActiveCard ? 'all' : c.cardName)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        isActiveCard
                          ? 'border-emerald-700 bg-emerald-50/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {c.cardName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {c.typeLabel} · {c.count}건
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold font-mono-num text-slate-900">
                            {formatKRW(c.amount)}
                          </p>
                          <p className="text-xs font-mono-num text-emerald-700 font-medium">
                            {c.pct.toFixed(1)}%
                          </p>
                        </div>
                      </div>
                      <svg
                        viewBox="0 0 100 6"
                        preserveAspectRatio="none"
                        className="mt-2 h-1.5 w-full rounded-full overflow-hidden"
                        aria-hidden="true"
                      >
                        <rect x="0" y="0" width="100" height="6" rx="3" fill="#f1f5f9" />
                        <rect
                          x="0"
                          y="0"
                          width={Math.min(100, Math.max(2, Math.round(c.pct)))}
                          height="6"
                          rx="3"
                          fill="#047857"
                        />
                      </svg>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {breakdownScope === 'month'
                ? `${formatYM(activeMonth)} 합계`
                : `최근 ${trendRange}개월 합계`}
            </span>
            <span className="font-mono-num font-bold text-slate-900">
              {formatKRW(cardBreakdown.grandTotal)}
            </span>
          </div>
        </section>
      </div>

      {/* Detail Table & Monthly Summary Section */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="max-w-full overflow-x-auto flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setListMode('month')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                listMode === 'month'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {formatYM(activeMonth)} 상세 내역
            </button>
            <button
              type="button"
              onClick={() => setListMode('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                listMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              전체 카드 내역 ({typeFilteredUsages.length})
            </button>
            <button
              type="button"
              onClick={() => setListMode('summary')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                listMode === 'summary'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              월별 집계표 ({allMonthSummaryRows.length})
            </button>
          </div>

          {listMode !== 'summary' && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={cardFilter}
                onChange={(e) => setCardFilter(e.target.value)}
                aria-label="카드 필터"
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="all">모든 카드사</option>
                {uniqueCardNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              <div className="relative flex-1 min-w-[160px] sm:flex-initial">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="카드명, 내용, 메모 검색"
                  className="pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 w-full sm:w-56"
                />
              </div>
            </div>
          )}
        </div>

        {listMode === 'summary' ? (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
              <span className="text-slate-600">
                월별 카드 사용 집계{' '}
                <strong className="font-mono-num text-slate-900">
                  {allMonthSummaryRows.length}개월
                </strong>
              </span>
              <span className="text-slate-500">월 행을 클릭하면 해당 월 상세 내역으로 이동합니다</span>
            </div>

            {allMonthSummaryRows.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <p className="text-sm text-slate-500">아직 기록된 월별 카드 사용 내역이 없습니다.</p>
                <button
                  type="button"
                  onClick={handleOpenCreateForm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  첫 카드 사용 기록하기
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 bg-white">
                      <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">집계월</th>
                      <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">건수</th>
                      <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">신용카드</th>
                      <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">체크카드</th>
                      <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">월 합계</th>
                      <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">전월 대비</th>
                      <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">최다 사용 카드</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allMonthSummaryRows.map((row) => (
                      <tr
                        key={row.month}
                        onClick={() => {
                          setActiveMonth(row.month);
                          setListMode('month');
                        }}
                        className={`hover:bg-slate-50/80 cursor-pointer ${
                          row.month === activeMonth ? 'bg-emerald-50/40' : ''
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                          {formatYM(row.month)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-xs text-slate-600 whitespace-nowrap">
                          {row.count}건
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-xs text-slate-700 whitespace-nowrap">
                          {formatKRW(row.credit)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-xs text-slate-700 whitespace-nowrap">
                          {formatKRW(row.debit)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                          {formatKRW(row.total)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono-num text-xs font-medium whitespace-nowrap ${
                            row.prevTotal === 0
                              ? 'text-slate-400'
                              : row.diff > 0
                              ? 'text-red-700'
                              : row.diff < 0
                              ? 'text-emerald-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {row.prevTotal === 0
                            ? '-'
                            : `${row.diff >= 0 ? '+' : ''}${formatKRW(row.diff)}`}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {row.topCard}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-600">
                <span>
                  조회 내역{' '}
                  <strong className="font-mono-num text-slate-900">
                    {filteredEntries.length}건
                  </strong>
                </span>
                {cardFilter !== 'all' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => setCardFilter('all')}
                      className="text-emerald-700 hover:underline cursor-pointer"
                    >
                      {cardFilter} 필터 해제
                    </button>
                  </>
                )}
              </div>
              <span className="font-mono-num font-semibold text-slate-900">
                합계 {formatKRW(filteredSum)}
              </span>
            </div>

            {filteredEntries.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  {listMode === 'month'
                    ? `${formatYM(activeMonth)}에 기록된 카드 사용 내역이 없습니다.`
                    : '조건에 맞는 카드 사용 내역이 없습니다.'}
                </p>
                <button
                  type="button"
                  onClick={handleOpenCreateForm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  카드 사용 기록하기
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 bg-white">
                      <th className="py-2.5 pl-4 pr-3 text-left font-medium whitespace-nowrap">
                        집계월 / 일자
                      </th>
                      <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">
                        카드명
                      </th>
                      <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">
                        구분
                      </th>
                      <th className="py-2.5 px-3 min-w-[220px] w-full text-left font-medium whitespace-nowrap">
                        내용 및 메모
                      </th>
                      <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                        사용 금액
                      </th>
                      <th className="py-2.5 pl-3 pr-4 text-right font-medium whitespace-nowrap">
                        관리
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEntries.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pl-4 pr-3 text-xs font-mono-num whitespace-nowrap">
                          <span className="text-slate-900 font-medium">{item.month}</span>
                          <span className="text-slate-400"> · {item.date}</span>
                        </td>
                        <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                          <span className="font-semibold text-slate-900">{item.cardName}</span>
                          <span className="text-slate-400"> · {item.cardType}</span>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {item.category}
                        </td>
                        <td className="py-2.5 px-3 min-w-[220px]">
                          <p className="text-slate-900 font-medium break-keep leading-snug">
                            {item.description}
                          </p>
                          {item.memo && (
                            <p className="text-xs text-slate-400 mt-0.5 break-keep leading-snug">
                              {item.memo}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                          {formatKRW(item.amount)}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            className="p-1.5 text-slate-400 hover:text-slate-800 cursor-pointer"
                            title="수정"
                            aria-label={`${item.description} 수정`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCardUsage(item.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="삭제"
                            aria-label={`${item.description} 삭제`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
