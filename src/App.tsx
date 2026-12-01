import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Compass,
  Download,
  FileSignature,
  LayoutDashboard,
  Menu,
  PiggyBank,
  Plus,
  Presentation,
  ReceiptText,
  RotateCcw,
  ScrollText,
  Snowflake,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BudgetView } from './components/BudgetView';
import { DashboardView } from './components/DashboardView';
import { DebtSnowballView } from './components/DebtSnowballView';
import { LedgerView } from './components/LedgerView';
import { MoneyMapView } from './components/MoneyMapView';
import { OwnershipDeedView } from './components/OwnershipDeedView';
import { PledgeView } from './components/PledgeView';
import { ProposalPptView } from './components/ProposalPptView';
import { ScriptureView } from './components/ScriptureView';
import { createEmptyState, createSampleState } from './data/defaults';
import {
  AccountCategory,
  BudgetAdjustmentItem,
  DebtItem,
  LedgerEntry,
  MoneyMapDestination,
  OwnershipDeedState,
  StewardshipAppState,
  StewardshipPledgeState,
  TabKey,
  VerseMemo,
} from './types/stewardship';
import { formatYM } from './utils/finance';

const STORAGE_KEY = 'biblical_stewardship_ledger_v1';

const NAV_ITEMS: {
  key: TabKey;
  label: string;
  group: '재정 관리' | '청지기 결단 및 말씀' | '제안서 및 산출물';
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'dashboard', label: '청지기 재정 현황', group: '재정 관리', icon: LayoutDashboard },
  { key: 'moneymap', label: '캠퍼스 머니맵 관리', group: '재정 관리', icon: Compass },
  { key: 'ledger', label: '30일 가계부 · 계정과목', group: '재정 관리', icon: ReceiptText },
  { key: 'budget', label: '월간 예산 · 조정 리스트', group: '재정 관리', icon: PiggyBank },
  { key: 'debt', label: '부채목록 · 눈덩이 전략', group: '재정 관리', icon: Snowflake },
  { key: 'ownership', label: '소유권 양도서', group: '청지기 결단 및 말씀', icon: FileSignature },
  { key: 'pledge', label: '청지기 서약서', group: '청지기 결단 및 말씀', icon: ScrollText },
  { key: 'scripture', label: '재정관련 말씀', group: '청지기 결단 및 말씀', icon: BookOpen },
  { key: 'proposal', label: '개발 제안서 PPT', group: '제안서 및 산출물', icon: Presentation },
];

function loadInitialState(): StewardshipAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSampleState();
    const parsed = JSON.parse(raw) as StewardshipAppState;
    if (!parsed || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.entries)) {
      return createSampleState();
    }
    return parsed;
  } catch {
    return createSampleState();
  }
}

export default function App() {
  const [state, setState] = useState<StewardshipAppState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [ledgerOpenFormOnVisit, setLedgerOpenFormOnVisit] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingSampleRestore, setPendingSampleRestore] = useState(false);
  const [initialSetupOpen, setInitialSetupOpen] = useState(false);
  const [initialSetupMonth, setInitialSetupMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues silently
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  // Unique days recorded in selected month
  const recordedDaysCount = useMemo(() => {
    const days = new Set<string>();
    for (const e of state.entries) {
      if (e.date.startsWith(state.selectedMonth)) {
        days.add(e.date);
      }
    }
    return days.size;
  }, [state.entries, state.selectedMonth]);

  const handleNavigate = (tab: TabKey) => {
    setLedgerOpenFormOnVisit(false);
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleQuickAddEntry = () => {
    setLedgerOpenFormOnVisit(true);
    setActiveTab('ledger');
    setMobileMenuOpen(false);
  };

  // Ledger handlers
  const handleAddEntry = (entry: Omit<LedgerEntry, 'id'>) => {
    setState((prev) => ({
      ...prev,
      entries: [{ ...entry, id: `entry-${Date.now()}` }, ...prev.entries],
    }));
    showToast('가계부 내역이 기록되었습니다.');
  };

  const handleUpdateEntry = (entry: LedgerEntry) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => (e.id === entry.id ? entry : e)),
    }));
    showToast('가계부 내역이 수정되었습니다.');
  };

  const handleDeleteEntry = (id: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
    }));
  };

  // Account handlers
  const handleAddAccount = (account: Omit<AccountCategory, 'id' | 'order'>) => {
    setState((prev) => {
      const maxOrder = prev.accounts.reduce((m, a) => Math.max(m, a.order), 60);
      return {
        ...prev,
        accounts: [
          ...prev.accounts,
          { ...account, id: `acct-${Date.now()}`, order: maxOrder + 1 },
        ],
      };
    });
    showToast('새 계정과목이 등록되었습니다.');
  };

  const handleUpdateAccount = (account: AccountCategory) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === account.id ? account : a)),
    }));
  };

  const handleDeleteAccount = (id: string) => {
    setState((prev) => {
      const nextBudgets: Record<string, Record<string, number>> = {};
      for (const [month, monthMap] of Object.entries(prev.budgets)) {
        const rest = { ...monthMap };
        delete rest[id];
        nextBudgets[month] = rest;
      }

      return {
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
        entries: prev.entries.filter((e) => e.accountId !== id),
        budgets: nextBudgets,
        adjustments: prev.adjustments.filter((adj) => adj.accountId !== id),
      };
    });
    showToast('계정과목과 관련 자료가 모두 삭제되었습니다.');
  };

  // Budget handlers
  const handleUpdateBudgetCell = (month: string, accountId: string, amount: number) => {
    setState((prev) => ({
      ...prev,
      budgets: {
        ...prev.budgets,
        [month]: {
          ...(prev.budgets[month] || {}),
          [accountId]: amount,
        },
      },
    }));
  };

  const handleCopyPreviousBudget = (targetMonth: string) => {
    setState((prev) => {
      const existingMonths = Object.keys(prev.budgets).filter(
        (m) => m !== targetMonth && Object.values(prev.budgets[m] || {}).some((v) => v > 0)
      );
      const sourceMonth = existingMonths.sort().reverse()[0];
      const source = sourceMonth
        ? prev.budgets[sourceMonth]
        : createSampleState().budgets['2026-11'];

      return {
        ...prev,
        budgets: {
          ...prev.budgets,
          [targetMonth]: { ...source },
        },
      };
    });
    showToast(`${formatYM(targetMonth)} 예산표에 기준 예산을 불러왔습니다.`);
  };

  const handleAddAdjustment = (item: Omit<BudgetAdjustmentItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      adjustments: [{ ...item, id: `adj-${Date.now()}` }, ...prev.adjustments],
    }));
    showToast('예산 조정 실행 항목이 추가되었습니다.');
  };

  const handleToggleAdjustmentApply = (id: string) => {
    setState((prev) => {
      const target = prev.adjustments.find((a) => a.id === id);
      if (!target) return prev;
      const nextApplied = !target.applied;
      const nextBudgetAmount = nextApplied ? target.targetAmount : target.currentAmount;

      return {
        ...prev,
        adjustments: prev.adjustments.map((a) =>
          a.id === id ? { ...a, applied: nextApplied } : a
        ),
        budgets: {
          ...prev.budgets,
          [target.month]: {
            ...(prev.budgets[target.month] || {}),
            [target.accountId]: nextBudgetAmount,
          },
        },
      };
    });
  };

  const handleDeleteAdjustment = (id: string) => {
    setState((prev) => ({
      ...prev,
      adjustments: prev.adjustments.filter((a) => a.id !== id),
    }));
  };

  // Debt handlers
  const handleAddDebt = (debt: Omit<DebtItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      debts: [...prev.debts, { ...debt, id: `debt-${Date.now()}` }],
    }));
    showToast('부채 항목이 등록되었습니다.');
  };

  const handleUpdateDebt = (debt: DebtItem) => {
    setState((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => (d.id === debt.id ? debt : d)),
    }));
    showToast('부채 정보가 수정되었습니다.');
  };

  const handleDeleteDebt = (id: string) => {
    setState((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== id),
    }));
  };

  const handleRecordDebtPayment = (id: string, payAmount: number) => {
    setState((prev) => {
      const debt = prev.debts.find((d) => d.id === id);
      if (!debt) return prev;
      const newBalance = Math.max(0, debt.balance - payAmount);
      const actualPaid = Math.min(debt.balance, payAmount);
      const paymentEntry: LedgerEntry = {
        id: `entry-debt-${Date.now()}`,
        date: `${prev.selectedMonth}-24`,
        group: 'debt',
        accountId: 'debt-snowball',
        description: `${debt.creditor} 부채 상환 반영`,
        amount: actualPaid,
        paymentMethod: '계좌이체',
        memo: `잔액 ${newBalance.toLocaleString('ko-KR')}원 남음`,
      };
      return {
        ...prev,
        debts: prev.debts.map((d) => (d.id === id ? { ...d, balance: newBalance } : d)),
        entries: actualPaid > 0 ? [paymentEntry, ...prev.entries] : prev.entries,
      };
    });
    showToast('상환액이 대출잔액과 가계부에 반영되었습니다.');
  };

  // Money Map, Deed, Pledge, Scripture handlers
  const handleUpdateMoneyMap = (moneyMap: MoneyMapDestination[]) => {
    setState((prev) => ({ ...prev, moneyMap }));
  };

  const handleUpdateDeed = (ownershipDeed: OwnershipDeedState) => {
    setState((prev) => ({ ...prev, ownershipDeed }));
  };

  const handleUpdatePledge = (stewardshipPledge: StewardshipPledgeState) => {
    setState((prev) => ({ ...prev, stewardshipPledge }));
  };

  const handleUpdateVerseMemo = (verseId: string, memo: VerseMemo) => {
    setState((prev) => ({
      ...prev,
      verseMemos: {
        ...prev.verseMemos,
        [verseId]: memo,
      },
    }));
  };

  // Backup JSON export & import
  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `청지기_재정관리_백업_${state.selectedMonth}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('전체 데이터 백업(JSON)을 저장했습니다.');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StewardshipAppState;
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.entries)) {
          setState(parsed);
          showToast('백업 파일에서 데이터를 복원했습니다.');
        } else {
          showToast('올바른 청지기 가계부 백업 파일이 아닙니다.');
        }
      } catch {
        showToast('파일을 읽는 중 오류가 발생했습니다.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const openInitialSetup = () => {
    const now = new Date();
    setInitialSetupMonth(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    );
    setMobileMenuOpen(false);
    setPendingSampleRestore(false);
    setInitialSetupOpen(true);
  };

  const executeInitialSetup = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access issues
    }
    const fresh = createEmptyState(initialSetupMonth);
    setState(fresh);
    setInitialSetupOpen(false);
    setLedgerOpenFormOnVisit(false);
    setActiveTab('dashboard');
    showToast(`초기세팅 완료: 모든 데이터가 삭제되고 ${formatYM(fresh.selectedMonth)} 새 가계부가 시작되었습니다.`);
  };

  const executeSampleRestore = () => {
    setState(createSampleState());
    setPendingSampleRestore(false);
    showToast('예시 데이터로 복원되었습니다.');
  };

  const currentNavMeta = NAV_ITEMS.find((n) => n.key === activeTab)!;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 no-print">
        <div className="h-16 px-5 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="text-left cursor-pointer"
          >
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap block">
              청지기 재정관리
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto">
          {(['재정 관리', '청지기 결단 및 말씀', '제안서 및 산출물'] as const).map((groupName) => (
            <div key={groupName} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold text-slate-400 tracking-wide mb-2">
                {groupName}
              </p>
              {NAV_ITEMS.filter((i) => i.group === groupName).map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavigate(item.key)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Data Backup & Reset Footer inside Sidebar */}
        <div className="p-4 border-t border-slate-200 space-y-2 bg-slate-50/70">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-100 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              백업 저장
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-100 cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              불러오기
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportBackup}
            className="hidden"
          />

          <button
            type="button"
            onClick={openInitialSetup}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-red-200 text-red-700 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            초기세팅 (전체 삭제)
          </button>

          {pendingSampleRestore ? (
            <div className="p-2.5 bg-white border border-amber-300 rounded-lg space-y-2 text-xs">
              <p className="text-slate-700 font-medium">기본 예시 데이터로 되돌릴까요?</p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={executeSampleRestore}
                  className="flex-1 py-1 bg-slate-900 text-white rounded font-medium cursor-pointer"
                >
                  확인
                </button>
                <button
                  type="button"
                  onClick={() => setPendingSampleRestore(false)}
                  className="flex-1 py-1 bg-slate-100 text-slate-700 rounded cursor-pointer"
                >
                  취소
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-end text-[11px] text-slate-500 pt-0.5">
              <button
                type="button"
                onClick={() => setPendingSampleRestore(true)}
                className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                예시 데이터 복원
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
              <span className="font-bold text-slate-900">청지기 재정관리</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavigate(item.key)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="flex-1 py-2 text-xs font-medium bg-slate-100 rounded-lg cursor-pointer"
              >
                백업 저장
              </button>
              <button
                type="button"
                onClick={openInitialSetup}
                className="flex-1 py-2 text-xs font-semibold bg-red-50 text-red-700 border border-red-200 rounded-lg cursor-pointer"
              >
                초기세팅
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Context Breadcrumb + Month Selector & 1 Primary Action */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="메뉴 열기"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                {currentNavMeta.group}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">{currentNavMeta.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500 hidden sm:block" />
              <input
                type="month"
                value={state.selectedMonth}
                onChange={(e) => {
                  if (e.target.value) {
                    setState((prev) => ({ ...prev, selectedMonth: e.target.value }));
                  }
                }}
                className="text-xs font-mono-num font-medium text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                aria-label="관리 연월 선택"
              />
            </div>

            <button
              type="button"
              onClick={openInitialSetup}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>초기세팅</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('proposal')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'proposal'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Presentation className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">제안서 PPT</span>
            </button>

            <button
              type="button"
              onClick={handleQuickAddEntry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>내역 기록</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              onNavigate={handleNavigate}
              onQuickAddEntry={handleQuickAddEntry}
              recordedDaysCount={recordedDaysCount}
            />
          )}

          {activeTab === 'moneymap' && (
            <MoneyMapView
              state={state}
              recordedDaysCount={recordedDaysCount}
              onUpdateMoneyMap={handleUpdateMoneyMap}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'ledger' && (
            <LedgerView
              state={state}
              onAddEntry={handleAddEntry}
              onUpdateEntry={handleUpdateEntry}
              onDeleteEntry={handleDeleteEntry}
              onAddAccount={handleAddAccount}
              onUpdateAccount={handleUpdateAccount}
              onDeleteAccount={handleDeleteAccount}
              initialShowForm={ledgerOpenFormOnVisit}
            />
          )}

          {activeTab === 'budget' && (
            <BudgetView
              state={state}
              onUpdateBudgetCell={handleUpdateBudgetCell}
              onCopyPreviousBudget={handleCopyPreviousBudget}
              onAddAdjustment={handleAddAdjustment}
              onToggleAdjustmentApply={handleToggleAdjustmentApply}
              onDeleteAdjustment={handleDeleteAdjustment}
            />
          )}

          {activeTab === 'debt' && (
            <DebtSnowballView
              state={state}
              onAddDebt={handleAddDebt}
              onUpdateDebt={handleUpdateDebt}
              onDeleteDebt={handleDeleteDebt}
              onRecordPayment={handleRecordDebtPayment}
              onChangeSnowballExtra={(amount) =>
                setState((prev) => ({ ...prev, snowballExtraMonthly: amount }))
              }
              onChangeSnowballMode={(mode) =>
                setState((prev) => ({ ...prev, snowballMode: mode }))
              }
            />
          )}

          {activeTab === 'ownership' && (
            <OwnershipDeedView
              deed={state.ownershipDeed}
              onUpdateDeed={handleUpdateDeed}
            />
          )}

          {activeTab === 'pledge' && (
            <PledgeView
              pledge={state.stewardshipPledge}
              onUpdatePledge={handleUpdatePledge}
            />
          )}

          {activeTab === 'scripture' && (
            <ScriptureView
              verseMemos={state.verseMemos}
              onUpdateVerseMemo={handleUpdateVerseMemo}
            />
          )}

          {activeTab === 'proposal' && (
            <ProposalPptView
              state={state}
              recordedDaysCount={recordedDaysCount}
            />
          )}
        </main>
      </div>

      {/* Initial Setup (Full Data Wipe) Confirmation Modal */}
      {initialSetupOpen && (() => {
        const budgetMonthCount = Object.values(state.budgets).filter((monthObj) =>
          Object.values(monthObj).some((v) => v > 0)
        ).length;
        const memoCount = Object.values(state.verseMemos).filter(
          (m) => m.bookmarked || m.note.trim().length > 0
        ).length;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 no-print">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="initial-setup-title"
              className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 shadow-xl"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-red-50 text-red-700 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 id="initial-setup-title" className="text-base font-bold text-slate-900">
                    가계부 초기세팅 (모든 데이터 삭제)
                  </h3>
                  <p className="text-xs text-slate-500">
                    가계부를 처음부터 새로 시작하기 위해 현재 저장된 모든 데이터를 삭제합니다.
                  </p>
                </div>
              </div>

              <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 space-y-2 text-xs text-red-900">
                <p className="font-semibold">
                  주의: 삭제된 데이터는 복구할 수 없습니다. 기본 계정과목 구조만 유지되며 아래 자료가 모두 초기화됩니다.
                </p>
                <ul className="space-y-1 text-red-800 font-mono-num">
                  <li>· 가계부 수입/지출 내역: {state.entries.length}건</li>
                  <li>· 월간 예산 편성 데이터: {budgetMonthCount}개월</li>
                  <li>· 예산 조정 리스트: {state.adjustments.length}건</li>
                  <li>· 개인 부채목록: {state.debts.length}건</li>
                  <li>· 소유권 양도서 · 청지기 서약서 · 머니맵 체크 · 말씀 메모({memoCount}건)</li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="initial-setup-month"
                  className="block text-xs font-semibold text-slate-700"
                >
                  새 가계부 시작 연월
                </label>
                <input
                  id="initial-setup-month"
                  type="month"
                  value={initialSetupMonth}
                  onChange={(e) => {
                    if (e.target.value) setInitialSetupMonth(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  삭제 전 백업 저장
                </button>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setInitialSetupOpen(false)}
                    className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={executeInitialSetup}
                    className="px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800 cursor-pointer"
                  >
                    모든 데이터 삭제 및 초기세팅
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Transient Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg no-print">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
