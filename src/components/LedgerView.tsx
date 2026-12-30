import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  MAJOR_GROUP_META,
  MAJOR_GROUP_ORDER,
  PAYMENT_METHOD_META,
  PAYMENT_METHOD_ORDER,
} from '../data/defaults';
import {
  AccountCategory,
  LedgerEntry,
  MajorGroupKey,
  PaymentMethod,
  PaymentMethodItem,
  StewardshipAppState,
  TabKey,
} from '../types/stewardship';
import { evaluateAccountBadges } from '../utils/badges';
import {
  addMonthsToDate,
  downloadCSV,
  formatKRW,
  formatYM,
  generateRecurringDates,
  getDaysInMonth,
  RecurringFrequency,
} from '../utils/finance';
import { BadgeEmblem } from './BadgeEmblem';
import { CardExcelImportModal } from './CardExcelImportModal';
import { exportStewardshipLedgerExcel } from '../utils/exportStewardshipLedgerExcel';

interface LedgerViewProps {
  state: StewardshipAppState;
  onAddEntry: (entry: Omit<LedgerEntry, 'id'>, linkedDebtId?: string) => void;
  onAddEntriesBatch?: (entries: Omit<LedgerEntry, 'id'>[]) => void;
  onUpdateEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
  onAddAccount: (account: Omit<AccountCategory, 'id' | 'order'>) => void;
  onUpdateAccount: (account: AccountCategory) => void;
  onDeleteAccount: (id: string) => void;
  onAddPaymentMethod: (item: Omit<PaymentMethodItem, 'id' | 'order'>) => void;
  onUpdatePaymentMethod: (item: PaymentMethodItem) => void;
  onDeletePaymentMethod: (id: string) => void;
  initialShowForm?: boolean;
  prefillAmountRequest?: { amount: number; nonce: number } | null;
  onNavigate?: (tab: TabKey) => void;
  onSelectMonth?: (month: string) => void;
}

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  state,
  onAddEntry,
  onAddEntriesBatch,
  onUpdateEntry,
  onDeleteEntry,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
  onAddPaymentMethod,
  onUpdatePaymentMethod,
  onDeletePaymentMethod,
  initialShowForm = false,
  prefillAmountRequest = null,
  onNavigate,
  onSelectMonth,
}) => {
  const [subTab, setSubTab] = useState<'ledger' | 'accounts' | 'paymentMethods'>('ledger');
  const [groupFilter, setGroupFilter] = useState<'all' | MajorGroupKey>('all');
  const [selectedDayFilter, setSelectedDayFilter] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [showForm, setShowForm] = useState(initialShowForm);
  const [showExcelImport, setShowExcelImport] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState<string>(() => getTodayDateString());

  useEffect(() => {
    if (initialShowForm) {
      setSubTab('ledger');
      setDate(getTodayDateString());
      setShowForm(true);
    }
  }, [initialShowForm]);

  useEffect(() => {
    setDate(getTodayDateString());
    setSelectedDayFilter(null);
  }, [state.selectedMonth]);
  const [group, setGroup] = useState<MajorGroupKey>('living');
  const [accountId, setAccountId] = useState<string>('liv-food');
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('체크카드');
  const [paymentMethodId, setPaymentMethodId] = useState<string>('');
  const [memo, setMemo] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [repeatFrequency, setRepeatFrequency] = useState<RecurringFrequency>('monthly');
  const [repeatEndDate, setRepeatEndDate] = useState<string>(() =>
    addMonthsToDate(getTodayDateString(), 11)
  );
  const [linkedDebtId, setLinkedDebtId] = useState<string>('');

  useEffect(() => {
    if (prefillAmountRequest && prefillAmountRequest.amount > 0) {
      setSubTab('ledger');
      setShowForm(true);
      setAmountStr(String(Math.round(prefillAmountRequest.amount)));
    }
  }, [prefillAmountRequest]);

  // Account management state
  const [newAcctGroup, setNewAcctGroup] = useState<MajorGroupKey>('living');
  const [newAcctName, setNewAcctName] = useState('');
  const [newAcctDesc, setNewAcctDesc] = useState('');
  const [editingAcctId, setEditingAcctId] = useState<string | null>(null);
  const [editingAcctName, setEditingAcctName] = useState('');
  const [editingAcctDesc, setEditingAcctDesc] = useState('');
  const [pendingDeleteAcct, setPendingDeleteAcct] = useState<AccountCategory | null>(null);

  // Payment method management state
  const [newPmGroup, setNewPmGroup] = useState<PaymentMethod>('체크카드');
  const [newPmName, setNewPmName] = useState('');
  const [newPmDesc, setNewPmDesc] = useState('');
  const [editingPmId, setEditingPmId] = useState<string | null>(null);
  const [editingPmName, setEditingPmName] = useState('');
  const [editingPmDesc, setEditingPmDesc] = useState('');
  const [pendingDeletePm, setPendingDeletePm] = useState<PaymentMethodItem | null>(null);

  const activeAccounts = useMemo(
    () => state.accounts.filter((a) => a.isActive).sort((a, b) => a.order - b.order),
    [state.accounts]
  );

  const activePaymentMethods = useMemo(
    () =>
      (state.paymentMethods || [])
        .filter((pm) => pm.isActive)
        .sort((a, b) => a.order - b.order),
    [state.paymentMethods]
  );

  const activeDebts = useMemo(
    () => state.debts.filter((d) => d.balance > 0),
    [state.debts]
  );

  useEffect(() => {
    const groupAccts = activeAccounts.filter((a) => a.group === group);
    if (groupAccts.length > 0 && !groupAccts.some((a) => a.id === accountId)) {
      setAccountId(groupAccts[0].id);
    } else if (groupAccts.length === 0 && accountId !== '') {
      setAccountId('');
    }
  }, [activeAccounts, group, accountId]);

  const paymentMethodMap = useMemo(
    () => new Map((state.paymentMethods || []).map((pm) => [pm.id, pm])),
    [state.paymentMethods]
  );

  useEffect(() => {
    const groupPms = activePaymentMethods.filter((pm) => pm.group === paymentMethod);
    if (editingId) {
      // Keep the edited entry's existing paymentMethodId if it still exists in the same primary group
      if (paymentMethodId && paymentMethodMap.get(paymentMethodId)?.group === paymentMethod) {
        return;
      }
    }
    if (groupPms.length > 0) {
      if (!groupPms.some((pm) => pm.id === paymentMethodId)) {
        setPaymentMethodId(groupPms[0].id);
      }
    } else if (paymentMethodId !== '') {
      setPaymentMethodId('');
    }
  }, [activePaymentMethods, paymentMethod, paymentMethodId, editingId, paymentMethodMap]);

  const accountMap = useMemo(
    () => new Map(state.accounts.map((a) => [a.id, a])),
    [state.accounts]
  );

  const monthEntries = useMemo(
    () => state.entries.filter((e) => e.date.startsWith(state.selectedMonth)),
    [state.entries, state.selectedMonth]
  );

  const otherMonthsWithEntries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of state.entries) {
      const ym = e.date.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(ym) && ym !== state.selectedMonth) {
        counts.set(ym, (counts.get(ym) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 12);
  }, [state.entries, state.selectedMonth]);

  const daysInMonth = useMemo(
    () => getDaysInMonth(state.selectedMonth),
    [state.selectedMonth]
  );

  // Per-month daily matrix calculation (28/29/30/31 days)
  const dayStats = useMemo(() => {
    const map = new Map<number, { count: number; expense: number; income: number }>();
    for (let d = 1; d <= daysInMonth; d++) {
      map.set(d, { count: 0, expense: 0, income: 0 });
    }
    for (const entry of monthEntries) {
      const dayNum = Number(entry.date.split('-')[2]);
      const clamped = dayNum >= 1 && dayNum <= daysInMonth ? dayNum : daysInMonth;
      const prev = map.get(clamped) || { count: 0, expense: 0, income: 0 };
      prev.count += 1;
      if (entry.group === 'income') prev.income += entry.amount;
      else prev.expense += entry.amount;
      map.set(clamped, prev);
    }
    return map;
  }, [monthEntries, daysInMonth]);

  const recordedDays = Array.from(dayStats.values()).filter((s) => s.count > 0).length;
  const badgeSummary = useMemo(() => evaluateAccountBadges(state), [state]);
  const ledgerMilestoneBadges = useMemo(
    () => badgeSummary.badges.filter((b) => b.category === 'ledger'),
    [badgeSummary.badges]
  );

  const filteredEntries = useMemo(() => {
    return monthEntries
      .filter((e) => {
        if (groupFilter !== 'all' && e.group !== groupFilter) return false;
        if (selectedDayFilter !== null) {
          const d = Number(e.date.split('-')[2]);
          if (d !== selectedDayFilter) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const acctName = accountMap.get(e.accountId)?.name.toLowerCase() || '';
          const pmSubName = e.paymentMethodId
            ? (paymentMethodMap.get(e.paymentMethodId)?.name || '').toLowerCase()
            : '';
          const hit =
            e.description.toLowerCase().includes(q) ||
            acctName.includes(q) ||
            e.paymentMethod.toLowerCase().includes(q) ||
            pmSubName.includes(q) ||
            (e.memo || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [monthEntries, groupFilter, selectedDayFilter, searchQuery, accountMap, paymentMethodMap]);

  const handleGroupChange = (nextGroup: MajorGroupKey) => {
    setGroup(nextGroup);
    if (nextGroup !== 'debt') {
      setLinkedDebtId('');
    }
    const firstAcct = activeAccounts.find((a) => a.group === nextGroup);
    if (firstAcct) setAccountId(firstAcct.id);
  };

  const handlePaymentMethodChange = (nextMethod: PaymentMethod) => {
    setPaymentMethod(nextMethod);
    const firstPm = activePaymentMethods.find((pm) => pm.group === nextMethod);
    setPaymentMethodId(firstPm?.id || '');
  };

  const recurringDates = useMemo(() => {
    if (!isRecurring || editingId) return [];
    return generateRecurringDates(date, repeatEndDate, repeatFrequency, 60);
  }, [isRecurring, editingId, date, repeatEndDate, repeatFrequency]);

  const resetForm = () => {
    const today = getTodayDateString();
    setEditingId(null);
    setDate(today);
    setGroup('living');
    const firstLiving = activeAccounts.find((a) => a.group === 'living');
    setAccountId(firstLiving?.id || '');
    setDescription('');
    setAmountStr('');
    setPaymentMethod('체크카드');
    const firstCheckPm = activePaymentMethods.find((pm) => pm.group === '체크카드');
    setPaymentMethodId(firstCheckPm?.id || '');
    setMemo('');
    setIsRecurring(false);
    setRepeatFrequency('monthly');
    setRepeatEndDate(addMonthsToDate(today, 11));
    setLinkedDebtId('');
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountStr.replace(/,/g, ''));
    if (!description.trim() || !numericAmount || numericAmount <= 0 || !accountId) return;

    const resolvedPmId = paymentMethodId || undefined;

    if (editingId) {
      onUpdateEntry({
        id: editingId,
        date,
        group,
        accountId,
        description: description.trim(),
        amount: numericAmount,
        paymentMethod,
        paymentMethodId: resolvedPmId,
        memo: memo.trim() || undefined,
      });
    } else if (isRecurring) {
      if (recurringDates.length === 0) return;
      const baseMemo = memo.trim();
      const entriesToCreate: Omit<LedgerEntry, 'id'>[] = recurringDates.map((d, idx) => ({
        date: d,
        group,
        accountId,
        description: description.trim(),
        amount: numericAmount,
        paymentMethod,
        paymentMethodId: resolvedPmId,
        memo:
          baseMemo ||
          (recurringDates.length > 1
            ? `반복 입력 (${idx + 1}/${recurringDates.length})`
            : undefined),
      }));
      if (onAddEntriesBatch) {
        onAddEntriesBatch(entriesToCreate);
      } else {
        for (const item of entriesToCreate) {
          onAddEntry(item);
        }
      }
    } else {
      onAddEntry(
        {
          date,
          group,
          accountId,
          description: description.trim(),
          amount: numericAmount,
          paymentMethod,
          paymentMethodId: resolvedPmId,
          memo: memo.trim() || undefined,
        },
        group === 'debt' && linkedDebtId ? linkedDebtId : undefined
      );
    }
    resetForm();
    setShowForm(false);
  };

  const startEditEntry = (entry: LedgerEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setGroup(entry.group);
    setAccountId(entry.accountId);
    setDescription(entry.description);
    setAmountStr(String(entry.amount));
    setPaymentMethod(entry.paymentMethod);
    setPaymentMethodId(entry.paymentMethodId || '');
    setMemo(entry.memo || '');
    setIsRecurring(false);
    setShowForm(true);
  };

  const handleExportCSV = () => {
    const headers = ['날짜', '대분류', '계정과목', '적요', '결제수단', '금액', '메모'];
    const rows = filteredEntries.map((e) => {
      const pmItem = e.paymentMethodId ? paymentMethodMap.get(e.paymentMethodId) : undefined;
      const pmLabel = pmItem ? `${e.paymentMethod} (${pmItem.name})` : e.paymentMethod;
      return [
        e.date,
        MAJOR_GROUP_META[e.group].label,
        accountMap.get(e.accountId)?.name || '',
        e.description,
        pmLabel,
        e.group === 'income' ? e.amount : -e.amount,
        e.memo || '',
      ];
    });
    downloadCSV(`청지기_가계부_${state.selectedMonth}.csv`, headers, rows);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAcctName.trim()) return;
    onAddAccount({
      group: newAcctGroup,
      name: newAcctName.trim(),
      description: newAcctDesc.trim() || '사용자 추가 계정과목',
      isDefault: false,
      isActive: true,
    });
    setNewAcctName('');
    setNewAcctDesc('');
  };

  const startEditAccount = (acct: AccountCategory) => {
    setEditingAcctId(acct.id);
    setEditingAcctName(acct.name);
    setEditingAcctDesc(acct.description);
  };

  const saveEditAccount = (acct: AccountCategory) => {
    if (!editingAcctName.trim()) return;
    onUpdateAccount({
      ...acct,
      name: editingAcctName.trim(),
      description: editingAcctDesc.trim(),
    });
    setEditingAcctId(null);
  };

  const handleCreatePaymentMethod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPmName.trim()) return;
    onAddPaymentMethod({
      group: newPmGroup,
      name: newPmName.trim(),
      description: newPmDesc.trim() || `${newPmGroup} 사용자 등록 수단`,
      isDefault: false,
      isActive: true,
    });
    setNewPmName('');
    setNewPmDesc('');
  };

  const startEditPaymentMethod = (pm: PaymentMethodItem) => {
    setEditingPmId(pm.id);
    setEditingPmName(pm.name);
    setEditingPmDesc(pm.description);
  };

  const saveEditPaymentMethod = (pm: PaymentMethodItem) => {
    if (!editingPmName.trim()) return;
    onUpdatePaymentMethod({
      ...pm,
      name: editingPmName.trim(),
      description: editingPmDesc.trim(),
    });
    setEditingPmId(null);
  };

  const filteredIncomeSum = filteredEntries
    .filter((e) => e.group === 'income')
    .reduce((acc, e) => acc + e.amount, 0);
  const filteredOutflowSum = filteredEntries
    .filter((e) => e.group !== 'income')
    .reduce((acc, e) => acc + e.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header + Sub-Tab Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            30일 청지기 가계부 및 계정과목 관리
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            수입 · 드림/나눔 · 세금/공제 · 저축/투자 · 부채상환 · 10대 생활비 계정과목으로 30일 기록을 실천합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => exportStewardshipLedgerExcel(state)}
            title="사진 서식(1~31일 × 6대 영역·생활비 과목)으로 엑셀(.xlsx) 내보내기"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>30일 가계부 엑셀출력</span>
          </button>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('ledger')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'ledger'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              30일 가계부 장부
            </button>
            <button
              type="button"
              onClick={() => setSubTab('accounts')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'accounts'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              계정과목 관리 ({state.accounts.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('paymentMethods')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'paymentMethods'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              결제수단 관리 ({(state.paymentMethods || []).length})
            </button>
          </div>
        </div>
      </div>

      {subTab === 'ledger' ? (
        <div className="space-y-6">
          {/* 30-Day Stewardship Challenge Strip */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {formatYM(state.selectedMonth)} · 월간 가계부 기록 현황 ({daysInMonth}일)
                </h3>
                <p className="text-xs text-slate-500">
                  날짜 칸을 클릭하면 해당 날짜 내역만 필터링하거나 바로 새 내역을 입력할 수 있습니다.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <div
                  className="inline-flex items-center gap-1"
                  aria-label="가계부 기록 메달 현황"
                >
                  {ledgerMilestoneBadges.map((badge) => (
                    <button
                      key={badge.id}
                      type="button"
                      onClick={() => onNavigate?.('badges')}
                      title={`${badge.title} · ${
                        badge.earned
                          ? badge.earnedDetail || '획득 완료'
                          : `${badge.progressLabel} 진행`
                      }`}
                      className="cursor-pointer transition-transform hover:scale-105 shrink-0"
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
                <span className="font-mono-num font-semibold text-emerald-700 whitespace-nowrap">
                  {recordedDays} / {daysInMonth}일 기록 완료
                </span>
                {selectedDayFilter !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedDayFilter(null)}
                    className="text-slate-600 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
                  >
                    전체 날짜 보기
                  </button>
                )}
              </div>
            </div>

            <div
              className={`grid grid-cols-6 gap-1.5 ${
                daysInMonth >= 31
                  ? 'sm:grid-cols-[repeat(16,minmax(0,1fr))]'
                  : daysInMonth <= 28
                  ? 'sm:grid-cols-[repeat(14,minmax(0,1fr))]'
                  : 'sm:grid-cols-[repeat(15,minmax(0,1fr))]'
              }`}
            >
              {Array.from({ length: daysInMonth }, (_, idx) => idx + 1).map((dayNum) => {
                const stat = dayStats.get(dayNum)!;
                const hasEntry = stat.count > 0;
                const isSelected = selectedDayFilter === dayNum;
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => {
                      setSelectedDayFilter(isSelected ? null : dayNum);
                      setDate(`${state.selectedMonth}-${String(dayNum).padStart(2, '0')}`);
                    }}
                    title={`${dayNum}일: ${stat.count}건 기록`}
                    className={`h-10 rounded-lg border text-xs font-mono-num flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-emerald-700 bg-emerald-700 text-white font-semibold'
                        : hasEntry
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900 font-medium'
                        : 'border-slate-200 bg-slate-50 text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <span>{dayNum}</span>
                    {hasEntry && (
                      <span className="text-[10px] leading-none opacity-80">{stat.count}건</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toolbar & Quick-Add Toggle */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  groupFilter === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                전체
              </button>
              {MAJOR_GROUP_ORDER.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    groupFilter === g
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {MAJOR_GROUP_META[g].label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="적요, 계정과목, 결제수단 검색"
                  className="pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 w-48 sm:w-56"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowExcelImport(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-emerald-300 text-emerald-800 rounded-lg hover:bg-emerald-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                엑셀 자동분개
              </button>
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  if (showForm && editingId) {
                    resetForm();
                  } else if (!showForm && selectedDayFilter === null) {
                    setDate(getTodayDateString());
                  }
                  setShowForm(!showForm);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {showForm ? '입력창 닫기' : '내역 기록하기'}
              </button>
            </div>
          </div>

          {/* Entry Add/Edit Form */}
          {showForm && (
            <form
              onSubmit={handleSubmitEntry}
              className="bg-white border border-emerald-300 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">
                  {editingId ? '가계부 내역 수정' : '새 청지기 가계부 내역 입력'}
                </h4>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setShowForm(false);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    수정 취소
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    결제수단 (주항목)
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => handlePaymentMethodChange(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {PAYMENT_METHOD_ORDER.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    세부 결제수단 · 계좌
                  </label>
                  {(() => {
                    const groupSubMethods = activePaymentMethods.filter(
                      (pm) => pm.group === paymentMethod
                    );
                    const editingInactiveItem =
                      paymentMethodId &&
                      !groupSubMethods.some((pm) => pm.id === paymentMethodId)
                        ? paymentMethodMap.get(paymentMethodId)
                        : undefined;
                    const showEditedInactive =
                      editingInactiveItem && editingInactiveItem.group === paymentMethod;
                    return (
                      <select
                        value={paymentMethodId}
                        onChange={(e) => setPaymentMethodId(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      >
                        <option value="">기본 ({paymentMethod})</option>
                        {showEditedInactive && editingInactiveItem && (
                          <option value={editingInactiveItem.id}>
                            {editingInactiveItem.name} (비활성)
                          </option>
                        )}
                        {groupSubMethods.map((pm) => (
                          <option key={pm.id} value={pm.id}>
                            {pm.name}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">날짜</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">대분류</label>
                  <select
                    value={group}
                    onChange={(e) => handleGroupChange(e.target.value as MajorGroupKey)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {MAJOR_GROUP_ORDER.map((g) => (
                      <option key={g} value={g}>
                        {MAJOR_GROUP_META[g].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">계정과목</label>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {activeAccounts
                      .filter((a) => a.group === group)
                      .map((acct) => (
                        <option key={acct.id} value={acct.id}>
                          {acct.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div className="sm:col-span-2 lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">적요 (내용)</label>
                  <input
                    type="text"
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="예: 주간 식재료 장보기, 11월 십일조"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">금액 (원)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    placeholder="50000"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">메모 (선택)</label>
                  <input
                    type="text"
                    value={memo}
                    onChange={(e) => setMemo(e.target.value)}
                    placeholder="필요 시 참고 메모"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={isRecurring && !editingId && recurringDates.length === 0}
                    className="w-full sm:w-auto px-5 py-2 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    {editingId
                      ? '수정 저장'
                      : isRecurring && recurringDates.length > 0
                      ? `${recurringDates.length}건 반복 기록`
                      : '장부에 기록'}
                  </button>
                </div>
              </div>

              {!editingId && !isRecurring && group === 'debt' && activeDebts.length > 0 && (() => {
                const selectedDebt = activeDebts.find((d) => d.id === linkedDebtId);
                const numericAmount = Number(amountStr.replace(/,/g, '')) || 0;
                return (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3.5 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <label className="text-xs font-semibold text-amber-900">
                        개인 부채목록 남은 잔액 자동 차감 (선택)
                      </label>
                      <span className="text-[11px] text-amber-700">
                        연동할 부채를 선택하면 가계부 저장과 동시에 남은 잔액이 차감됩니다.
                      </span>
                    </div>
                    <select
                      value={linkedDebtId}
                      onChange={(e) => setLinkedDebtId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <option value="">연동 안 함 (가계부만 기록 · 이자만 납부 등)</option>
                      {activeDebts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.creditor} ({d.debtType}) · 현재 남은 잔액 {formatKRW(d.balance)}
                        </option>
                      ))}
                    </select>
                    {selectedDebt && numericAmount > 0 && (
                      <p className="text-xs font-medium text-emerald-800 font-mono-num">
                        반영 후 예상 남은 잔액: {formatKRW(selectedDebt.balance)} →{' '}
                        {formatKRW(Math.max(0, selectedDebt.balance - numericAmount))}
                      </p>
                    )}
                  </div>
                );
              })()}

              {!editingId && (
                <div className="border-t border-slate-100 pt-3.5 space-y-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIsRecurring(checked);
                        if (checked && (!repeatEndDate || repeatEndDate < date)) {
                          setRepeatEndDate(addMonthsToDate(date, 11));
                        }
                      }}
                      className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                    />
                    <Repeat className="w-3.5 h-3.5 text-emerald-700" />
                    <span>고정 지출·수입 반복 입력 (보험료, 월세, 통신비 등)</span>
                  </label>

                  {isRecurring && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            반복 주기
                          </label>
                          <select
                            value={repeatFrequency}
                            onChange={(e) =>
                              setRepeatFrequency(e.target.value as RecurringFrequency)
                            }
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          >
                            <option value="monthly">매월 같은 날</option>
                            <option value="weekly">매주 같은 요일</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            언제까지 (반복 종료일)
                          </label>
                          <input
                            type="date"
                            required={isRecurring}
                            min={date}
                            value={repeatEndDate}
                            onChange={(e) => setRepeatEndDate(e.target.value)}
                            className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            { label: '3개월', months: 2 },
                            { label: '6개월', months: 5 },
                            { label: '1년', months: 11 },
                          ].map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => setRepeatEndDate(addMonthsToDate(date, preset.months))}
                              className="px-2.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {recurringDates.length === 0 ? (
                        <p className="text-xs font-medium text-red-700">
                          반복 종료일은 시작 날짜({date})와 같거나 이후 날짜여야 합니다.
                        </p>
                      ) : (
                        <p className="text-xs text-slate-600 font-mono-num">
                          <strong className="text-emerald-800">{recurringDates[0]}</strong>부터{' '}
                          <strong className="text-emerald-800">
                            {recurringDates[recurringDates.length - 1]}
                          </strong>
                          까지 총{' '}
                          <strong className="text-emerald-800">{recurringDates.length}건</strong>이
                          자동 입력됩니다. (최대 60건)
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </form>
          )}

          {/* Filtered Summary + Ledger Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-slate-600">
                조회 내역 <strong className="font-mono-num text-slate-900">{filteredEntries.length}건</strong>
              </span>
              <div className="flex items-center gap-4 font-mono-num">
                <span className="text-emerald-700">수입 합계 +{formatKRW(filteredIncomeSum)}</span>
                <span className="text-slate-800">지출·배정 합계 -{formatKRW(filteredOutflowSum)}</span>
              </div>
            </div>

            {filteredEntries.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  {formatYM(state.selectedMonth)}에 조건에 맞는 가계부 기록이 없습니다.
                </p>
                {onSelectMonth && otherMonthsWithEntries.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">
                      다른 월에 저장된 내역 {state.entries.length}건이 있습니다. 클릭해 바로 이동하세요:
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {otherMonthsWithEntries.map(([ym, cnt]) => (
                        <button
                          key={ym}
                          type="button"
                          onClick={() => onSelectMonth(ym)}
                          className="px-2.5 py-1.5 text-xs font-medium bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg hover:bg-emerald-100 cursor-pointer font-mono-num"
                        >
                          {formatYM(ym)} ({cnt}건)
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 bg-white">
                      <th className="py-2.5 px-4 text-left font-medium">날짜</th>
                      <th className="py-2.5 px-4 text-left font-medium">대분류</th>
                      <th className="py-2.5 px-4 text-left font-medium">계정과목</th>
                      <th className="py-2.5 px-4 text-left font-medium">적요 및 메모</th>
                      <th className="py-2.5 px-4 text-left font-medium">결제수단</th>
                      <th className="py-2.5 px-4 text-right font-medium">금액</th>
                      <th className="py-2.5 px-4 text-right font-medium">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEntries.map((entry) => {
                      const acct = accountMap.get(entry.accountId);
                      const isIncome = entry.group === 'income';
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 text-xs text-slate-500 font-mono-num whitespace-nowrap">
                            {entry.date}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                            <span className={MAJOR_GROUP_META[entry.group].accentClass}>
                              {MAJOR_GROUP_META[entry.group].label}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                            {acct?.name || '삭제된 과목'}
                          </td>
                          <td className="py-2.5 px-4">
                            <p className="text-slate-900 font-medium">{entry.description}</p>
                            {entry.memo && (
                              <p className="text-xs text-slate-400 mt-0.5">{entry.memo}</p>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {(() => {
                              const pmItem = entry.paymentMethodId
                                ? paymentMethodMap.get(entry.paymentMethodId)
                                : undefined;
                              return pmItem ? (
                                <div>
                                  <p className="font-medium text-slate-800">{pmItem.name}</p>
                                  <p className="text-[11px] text-slate-400">{entry.paymentMethod}</p>
                                </div>
                              ) : (
                                <span>{entry.paymentMethod}</span>
                              );
                            })()}
                          </td>
                          <td
                            className={`py-2.5 px-4 text-right font-mono-num font-semibold whitespace-nowrap ${
                              isIncome ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {isIncome ? '+' : '-'}
                            {formatKRW(entry.amount)}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => startEditEntry(entry)}
                              className="p-1.5 text-slate-400 hover:text-slate-800 cursor-pointer"
                              title="수정"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteEntry(entry.id)}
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
        </div>
      ) : subTab === 'accounts' ? (
        /* 계정과목 관리 Tab */
        <div className="space-y-6">
          {/* Add New Account Form */}
          <form
            onSubmit={handleCreateAccount}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-slate-900">새 계정과목 추가</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={newAcctGroup}
                onChange={(e) => setNewAcctGroup(e.target.value as MajorGroupKey)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {MAJOR_GROUP_ORDER.map((g) => (
                  <option key={g} value={g}>
                    {MAJOR_GROUP_META[g].label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={newAcctName}
                onChange={(e) => setNewAcctName(e.target.value)}
                placeholder="새 계정과목 이름 (예: 부모님 용돈)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <input
                type="text"
                value={newAcctDesc}
                onChange={(e) => setNewAcctDesc(e.target.value)}
                placeholder="과목 설명 (예: 매월 정기 효도비)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                계정과목 등록
              </button>
            </div>
          </form>

          {/* Grouped Accounts Directory */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {MAJOR_GROUP_ORDER.map((g) => {
              const meta = MAJOR_GROUP_META[g];
              const list = state.accounts
                .filter((a) => a.group === g)
                .sort((a, b) => a.order - b.order);

              return (
                <div
                  key={g}
                  className={`bg-white border border-slate-200 rounded-xl p-5 ${
                    g === 'living' ? 'lg:col-span-2' : ''
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-3">
                    <div>
                      <h4 className={`text-base font-bold ${meta.accentClass}`}>{meta.label}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">{meta.description}</p>
                    </div>
                    <span className="text-xs font-mono-num text-slate-500">
                      {list.filter((a) => a.isActive).length} / {list.length} 활성
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {list.map((acct) => {
                      const isEditing = editingAcctId === acct.id;
                      return (
                        <div
                          key={acct.id}
                          className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          {isEditing ? (
                            <div className="flex-1 flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={editingAcctName}
                                onChange={(e) => setEditingAcctName(e.target.value)}
                                className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
                              />
                              <input
                                type="text"
                                value={editingAcctDesc}
                                onChange={(e) => setEditingAcctDesc(e.target.value)}
                                className="flex-1 px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
                              />
                              <button
                                type="button"
                                onClick={() => saveEditAccount(acct)}
                                className="px-3 py-1.5 bg-emerald-700 text-white text-xs rounded-md cursor-pointer"
                              >
                                저장
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingAcctId(null)}
                                className="px-3 py-1.5 bg-slate-100 text-slate-700 text-xs rounded-md cursor-pointer"
                              >
                                취소
                              </button>
                            </div>
                          ) : (
                            <>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`text-sm font-medium ${
                                      acct.isActive
                                        ? 'text-slate-900'
                                        : 'text-slate-400 line-through'
                                    }`}
                                  >
                                    {acct.name}
                                  </span>
                                  <span className="text-xs text-slate-400">
                                    {acct.isDefault ? '기본' : '사용자 추가'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5">{acct.description}</p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateAccount({ ...acct, isActive: !acct.isActive })
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                                    acct.isActive
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                      : 'border-slate-200 bg-slate-50 text-slate-500'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  {acct.isActive ? '사용중' : '비활성'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => startEditAccount(acct)}
                                  className="p-1.5 text-slate-400 hover:text-slate-800 cursor-pointer"
                                  title="이름/설명 수정"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteAcct(acct)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                                  title="계정과목 삭제"
                                  aria-label={`${acct.name} 삭제`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* 결제수단 관리 Tab */
        <div className="space-y-6">
          {/* Add New Payment Method Form */}
          <form
            onSubmit={handleCreatePaymentMethod}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h3 className="text-sm font-semibold text-slate-900">새 결제수단 · 계좌 추가</h3>
              <span className="text-xs text-slate-500">
                체크카드·계좌이체·자동이체·신용카드·현금을 주항목으로 두고 세부 카드명이나 은행 계좌를 등록하세요.
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={newPmGroup}
                onChange={(e) => setNewPmGroup(e.target.value as PaymentMethod)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {PAYMENT_METHOD_ORDER.map((pm) => (
                  <option key={pm} value={pm}>
                    {PAYMENT_METHOD_META[pm].label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                maxLength={60}
                value={newPmName}
                onChange={(e) => setNewPmName(e.target.value)}
                placeholder={`예: ${PAYMENT_METHOD_META[newPmGroup].exampleName}`}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <input
                type="text"
                maxLength={200}
                value={newPmDesc}
                onChange={(e) => setNewPmDesc(e.target.value)}
                placeholder={PAYMENT_METHOD_META[newPmGroup].exampleDesc}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                결제수단 등록
              </button>
            </div>
          </form>

          {/* Grouped Payment Methods Directory */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {PAYMENT_METHOD_ORDER.map((pmGroup, idx) => {
              const meta = PAYMENT_METHOD_META[pmGroup];
              const list = (state.paymentMethods || [])
                .filter((pm) => pm.group === pmGroup)
                .sort((a, b) => a.order - b.order);

              return (
                <div
                  key={pmGroup}
                  className={`bg-white border border-slate-200 rounded-xl p-5 ${
                    idx === PAYMENT_METHOD_ORDER.length - 1 &&
                    PAYMENT_METHOD_ORDER.length % 2 === 1
                      ? 'lg:col-span-2'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-3">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">{meta.label}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">{meta.description}</p>
                    </div>
                    <span className="text-xs font-mono-num text-slate-500">
                      {list.filter((item) => item.isActive).length} / {list.length} 활성
                    </span>
                  </div>

                  {list.length === 0 ? (
                    <p className="py-4 text-xs text-slate-400">
                      등록된 세부 {meta.label} 항목이 없습니다. 위 입력창에서 추가해 보세요.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {list.map((pmItem) => {
                        const isEditing = editingPmId === pmItem.id;
                        return (
                          <div
                            key={pmItem.id}
                            className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            {isEditing ? (
                              <div className="flex-1 flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  maxLength={60}
                                  value={editingPmName}
                                  onChange={(e) => setEditingPmName(e.target.value)}
                                  className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
                                />
                                <input
                                  type="text"
                                  maxLength={200}
                                  value={editingPmDesc}
                                  onChange={(e) => setEditingPmDesc(e.target.value)}
                                  className="flex-1 px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
                                />
                                <button
                                  type="button"
                                  onClick={() => saveEditPaymentMethod(pmItem)}
                                  className="px-3 py-1.5 bg-emerald-700 text-white text-xs rounded-md cursor-pointer"
                                >
                                  저장
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPmId(null)}
                                  className="px-3 py-1.5 bg-slate-100 text-slate-700 text-xs rounded-md cursor-pointer"
                                >
                                  취소
                                </button>
                              </div>
                            ) : (
                              <>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`text-sm font-medium ${
                                        pmItem.isActive
                                          ? 'text-slate-900'
                                          : 'text-slate-400 line-through'
                                      }`}
                                    >
                                      {pmItem.name}
                                    </span>
                                    <span className="text-xs text-slate-400">
                                      {pmItem.isDefault ? '기본' : '사용자 추가'}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-500 mt-0.5">
                                    {pmItem.description}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdatePaymentMethod({
                                        ...pmItem,
                                        isActive: !pmItem.isActive,
                                      })
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                                      pmItem.isActive
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                        : 'border-slate-200 bg-slate-50 text-slate-500'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    {pmItem.isActive ? '사용중' : '비활성'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEditPaymentMethod(pmItem)}
                                    className="p-1.5 text-slate-400 hover:text-slate-800 cursor-pointer"
                                    title="이름/설명 수정"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeletePm(pmItem)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                                    title="결제수단 삭제"
                                    aria-label={`${pmItem.name} 삭제`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Account Deletion Warning & Confirmation Modal */}
      {pendingDeleteAcct && (() => {
        const entryCount = state.entries.filter((e) => e.accountId === pendingDeleteAcct.id).length;
        const budgetMonthsCount = Object.values(state.budgets).filter(
          (m) => (m[pendingDeleteAcct.id] || 0) > 0
        ).length;
        const adjustmentCount = state.adjustments.filter(
          (adj) => adj.accountId === pendingDeleteAcct.id
        ).length;
        const hasLinkedData = entryCount > 0 || budgetMonthsCount > 0 || adjustmentCount > 0;
        const isInUse = pendingDeleteAcct.isActive || hasLinkedData;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-account-title"
              className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    isInUse ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 id="delete-account-title" className="text-base font-bold text-slate-900">
                    ‘{pendingDeleteAcct.name}’ 계정과목 삭제
                  </h4>
                  <p className="text-xs text-slate-500">
                    {MAJOR_GROUP_META[pendingDeleteAcct.group].label} ·{' '}
                    {pendingDeleteAcct.isActive ? '현재 사용중' : '비활성 상태'}
                  </p>
                </div>
              </div>

              {isInUse ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 space-y-2 text-xs text-red-900">
                  <p className="font-semibold">
                    경고: 현재 사용 중인 계정과목입니다. 삭제 시 해당 계정과목과 관련된 모든 자료도 함께 삭제됩니다.
                  </p>
                  <ul className="space-y-1 text-red-800 font-mono-num">
                    <li>· 연결된 가계부 내역: {entryCount}건</li>
                    <li>· 편성된 월간 예산: {budgetMonthsCount}개월</li>
                    <li>· 예산 조정 리스트 항목: {adjustmentCount}건</li>
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  이 계정과목을 삭제하시겠습니까? 삭제 후에는 되돌릴 수 없습니다.
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingDeleteAcct(null)}
                  className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAccount(pendingDeleteAcct.id);
                    setPendingDeleteAcct(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800 cursor-pointer"
                >
                  {hasLinkedData ? '관련 자료 포함 모두 삭제' : '계정과목 삭제'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Payment Method Deletion Confirmation Modal */}
      {pendingDeletePm && (() => {
        const linkedCount = state.entries.filter(
          (e) => e.paymentMethodId === pendingDeletePm.id
        ).length;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-pm-title"
              className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg shrink-0 bg-amber-50 text-amber-700">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 id="delete-pm-title" className="text-base font-bold text-slate-900">
                    ‘{pendingDeletePm.name}’ 결제수단 삭제
                  </h4>
                  <p className="text-xs text-slate-500">
                    주항목: {pendingDeletePm.group} ·{' '}
                    {pendingDeletePm.isActive ? '현재 사용중' : '비활성 상태'}
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5 text-xs text-slate-700">
                {linkedCount > 0 ? (
                  <p>
                    이 세부 결제수단으로 기록된 내역이{' '}
                    <strong className="font-mono-num text-slate-900">{linkedCount}건</strong>{' '}
                    있습니다. 삭제해도 기존 가계부 내역의 금액과 주항목(
                    <strong>{pendingDeletePm.group}</strong>)은 그대로 보존되며, 세부 연결만 해제됩니다.
                  </p>
                ) : (
                  <p>이 결제수단을 삭제하시겠습니까? 삭제 후에는 되돌릴 수 없습니다.</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingDeletePm(null)}
                  className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeletePaymentMethod(pendingDeletePm.id);
                    setPendingDeletePm(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800 cursor-pointer"
                >
                  결제수단 삭제
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {showExcelImport && (
        <CardExcelImportModal
          accounts={state.accounts}
          paymentMethods={state.paymentMethods}
          existingEntries={state.entries}
          onImportEntries={(entries) => {
            setSelectedDayFilter(null);
            setGroupFilter('all');
            setSearchQuery('');
            if (onAddEntriesBatch) {
              onAddEntriesBatch(entries);
            } else {
              for (const item of entries) {
                onAddEntry(item);
              }
            }
          }}
          onClose={() => setShowExcelImport(false)}
        />
      )}
    </div>
  );
};
