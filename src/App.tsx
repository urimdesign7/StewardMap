import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  Ban,
  BookOpen,
  Calculator,
  Calendar,
  ChevronDown,
  Compass,
  CreditCard,
  Download,
  FileSignature,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PiggyBank,
  Plus,
  ReceiptText,
  RotateCcw,
  ScrollText,
  Send,
  Snowflake,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { BadgesView } from './components/BadgesView';
import { BadgeUnlockModal } from './components/BadgeUnlockModal';
import { BudgetView } from './components/BudgetView';
import { CalculatorModal } from './components/CalculatorModal';
import { CardUsageView } from './components/CardUsageView';
import { DashboardView } from './components/DashboardView';
import { DebtSnowballView } from './components/DebtSnowballView';
import { EmailVerificationView } from './components/EmailVerificationView';
import { LedgerView } from './components/LedgerView';
import { LoginView } from './components/LoginView';
import { MoneyMapView } from './components/MoneyMapView';
import { OwnershipDeedView } from './components/OwnershipDeedView';
import { PledgeView } from './components/PledgeView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ScriptureView } from './components/ScriptureView';
import { UserManagementView } from './components/UserManagementView';
import { createEmptyState, createSampleState, DEFAULT_PAYMENT_METHODS } from './data/defaults';
import { auth, googleProvider } from './firebase';
import {
  cloudAddAccount,
  cloudAddAdjustment,
  cloudAddCardUsage,
  cloudAddDebt,
  cloudAddDebtRepaymentFromLedger,
  cloudAddEntriesBatch,
  cloudAddEntry,
  cloudAddPaymentMethod,
  cloudCheckAdminGrant,
  cloudDeleteAccountCascade,
  cloudDeleteAdjustment,
  cloudDeleteCardUsage,
  cloudDeleteDebt,
  cloudDeleteEntry,
  cloudDeletePaymentMethod,
  cloudRecordDebtPayment,
  cloudReplaceAllUserData,
  cloudSaveMoneyMap,
  cloudSaveOwnershipDeed,
  cloudSaveStewardshipPledge,
  cloudSaveVerseMemo,
  cloudSubmitFeedback,
  cloudToggleAdjustmentApply,
  cloudUpdateAccount,
  cloudUpdateCardUsage,
  cloudUpdateDebt,
  cloudUpdateEntry,
  cloudUpdatePaymentMethod,
  cloudUpdateProfileSettings,
  cloudUpsertBudgetMonth,
  ensureUserCloudInitialized,
  FEEDBACK_RECIPIENT_EMAIL,
  subscribeUserLedger,
} from './services/stewardshipFirestore';
import {
  AccountCategory,
  BudgetAdjustmentItem,
  CardUsageEntry,
  DebtItem,
  LedgerEntry,
  MoneyMapDestination,
  OwnershipDeedState,
  PaymentMethodItem,
  StewardshipAppState,
  StewardshipPledgeState,
  TabKey,
  UserAccountStatus,
  VerseMemo,
} from './types/stewardship';
import { BadgeStatus, evaluateAccountBadges } from './utils/badges';
import { formatYM } from './utils/finance';

type NavGroupKey =
  | '재정 관리'
  | '별도 카드 관리'
  | '청지기 결단 및 말씀'
  | '관리자 메뉴';

const NAV_GROUPS: NavGroupKey[] = [
  '재정 관리',
  '별도 카드 관리',
  '청지기 결단 및 말씀',
  '관리자 메뉴',
];

const NAV_ITEMS: {
  key: TabKey;
  label: string;
  group: NavGroupKey;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}[] = [
  { key: 'dashboard', label: '청지기 재정 현황', group: '재정 관리', icon: LayoutDashboard },
  { key: 'moneymap', label: '캠퍼스 머니맵 관리', group: '재정 관리', icon: Compass },
  { key: 'ledger', label: '30일 가계부 · 계정과목', group: '재정 관리', icon: ReceiptText },
  { key: 'budget', label: '월간 예산 · 조정 리스트', group: '재정 관리', icon: PiggyBank },
  { key: 'debt', label: '부채목록 · 눈덩이 전략', group: '재정 관리', icon: Snowflake },
  { key: 'cards', label: '카드 사용현황 · 월별 추이', group: '별도 카드 관리', icon: CreditCard },
  { key: 'ownership', label: '소유권 양도서', group: '청지기 결단 및 말씀', icon: FileSignature },
  { key: 'pledge', label: '청지기 서약서', group: '청지기 결단 및 말씀', icon: ScrollText },
  { key: 'badges', label: '청지기 배지 · 보상', group: '청지기 결단 및 말씀', icon: Award },
  { key: 'scripture', label: '재정관련 말씀', group: '청지기 결단 및 말씀', icon: BookOpen },
  { key: 'users', label: '사용자 관리', group: '관리자 메뉴', icon: Users, adminOnly: true },
];

function isUrimdayEmail(email: string | null | undefined): boolean {
  const normalized = (email || '').trim().toLowerCase();
  const [localPart = '', domain = ''] = normalized.split('@');
  return localPart === 'urimday' || domain === 'urimday' || domain.startsWith('urimday.');
}

function isGoogleAdminUser(firebaseUser: User): boolean {
  return firebaseUser.providerData.some((provider) => provider.providerId === 'google.com');
}

function getKoreanAuthErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Google 로그인 창이 닫혔습니다. 다시 시도해 주세요.';
  }
  if (code === 'auth/popup-blocked') {
    return '브라우저에서 로그인 팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return '이전 로그인 요청이 취소되었습니다. 다시 버튼을 눌러 주세요.';
  }
  if (code === 'auth/unauthorized-domain') {
    return '현재 도메인이 인증 허용 목록에 등록되어 있지 않습니다.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Firebase 콘솔에서 이메일/비밀번호 로그인 기능이 아직 활성화되지 않았습니다. 관리자(Firebase 콘솔 > Authentication > Sign-in method)에서 이메일/비밀번호 공급업체를 활성화해 주세요.';
  }
  if (code === 'auth/email-already-in-use') {
    return '이미 가입된 이메일 주소입니다. 이메일 로그인을 이용하거나 비밀번호 찾기를 진행해 주세요.';
  }
  if (code === 'auth/invalid-email') {
    return '올바른 이메일 주소 형식이 아닙니다.';
  }
  if (code === 'auth/weak-password') {
    return '비밀번호는 6자 이상으로 설정해 주세요.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/user-not-found' ||
    code === 'auth/wrong-password'
  ) {
    return '이메일 또는 비밀번호가 올바르지 않습니다.';
  }
  if (code === 'auth/user-disabled') {
    return '비활성화된 계정입니다. 관리자에게 문의해 주세요.';
  }
  if (code === 'auth/too-many-requests') {
    return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
  }
  if (code === 'auth/network-request-failed') {
    return '네트워크 연결을 확인한 뒤 다시 시도해 주세요.';
  }
  return '인증 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isGrantedAdmin, setIsGrantedAdmin] = useState(false);
  const [accountStatus, setAccountStatus] = useState<UserAccountStatus>('active');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  const [state, setState] = useState<StewardshipAppState>(() => createEmptyState());
  const stateRef = useRef<StewardshipAppState>(state);
  stateRef.current = state;

  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [ledgerOpenFormOnVisit, setLedgerOpenFormOnVisit] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [prefillAmountRequest, setPrefillAmountRequest] = useState<{
    amount: number;
    nonce: number;
  } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [pendingSampleRestore, setPendingSampleRestore] = useState(false);
  const [initialSetupOpen, setInitialSetupOpen] = useState(false);
  const [initialSetupMonth, setInitialSetupMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [trialNoticeOpen, setTrialNoticeOpen] = useState(false);
  const [feedbackMemo, setFeedbackMemo] = useState('');
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [badgeCelebrationQueue, setBadgeCelebrationQueue] = useState<BadgeStatus[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const badgeSeededUidRef = useRef<string | null>(null);
  const shownBadgeIdsRef = useRef<Set<string>>(new Set());

  const clearPendingDebounces = () => {
    for (const timer of Object.values(debounceTimersRef.current)) {
      clearTimeout(timer);
    }
    debounceTimersRef.current = {};
  };

  useEffect(() => {
    return () => {
      clearPendingDebounces();
    };
  }, []);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!trialNoticeOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTrialNoticeOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [trialNoticeOpen]);

  // Firebase Authentication state listener
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      clearPendingDebounces();
      setUser(firebaseUser);
      setIsEmailVerified(Boolean(firebaseUser?.emailVerified));
      setAuthReady(true);
      if (firebaseUser) {
        setAuthError(null);
      } else {
        setIsGrantedAdmin(false);
        setAccountStatus('active');
        setState(createEmptyState());
      }
    });
    return () => unsubscribeAuth();
  }, []);

  // Firestore real-time cloud subscription (exclusive data source, verified users only)
  useEffect(() => {
    if (!user || !isEmailVerified) {
      setCloudLoading(false);
      return;
    }

    let cancelled = false;
    let unsubscribeLedger: (() => void) | null = null;
    setCloudLoading(true);

    (async () => {
      try {
        await ensureUserCloudInitialized(user, createSampleState());
        if (cancelled) return;
        const grantedAdmin = await cloudCheckAdminGrant(user.uid).catch(() => false);
        if (cancelled) return;
        setIsGrantedAdmin(grantedAdmin);
        unsubscribeLedger = subscribeUserLedger(
          user.uid,
          (nextState) => {
            if (!cancelled) setState(nextState);
          },
          () => {
            if (!cancelled) setCloudLoading(false);
          },
          (err) => {
            if (!cancelled) {
              setCloudLoading(false);
              setFatalError(err);
            }
          },
          (meta) => {
            if (!cancelled) setAccountStatus(meta.status);
          }
        );
      } catch (err) {
        if (!cancelled) {
          setCloudLoading(false);
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    })();

    return () => {
      cancelled = true;
      clearPendingDebounces();
      if (unsubscribeLedger) unsubscribeLedger();
    };
  }, [user, isEmailVerified]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const runCloud = (fn: () => Promise<void>) => {
    fn().catch((err) => {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    });
  };

  const scheduleCloud = (key: string, fn: () => Promise<void>, delayMs = 450) => {
    if (debounceTimersRef.current[key]) {
      clearTimeout(debounceTimersRef.current[key]);
    }
    debounceTimersRef.current[key] = setTimeout(() => {
      delete debounceTimersRef.current[key];
      runCloud(fn);
    }, delayMs);
  };

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('관리자(Google) 계정으로 로그인되었습니다.');
    } catch (err) {
      setAuthError(getKoreanAuthErrorMessage(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setIsSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      setIsEmailVerified(Boolean(cred.user.emailVerified));
      if (cred.user.emailVerified) {
        showToast('이메일 계정으로 로그인되었습니다.');
      }
    } catch (err) {
      setAuthError(getKoreanAuthErrorMessage(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEmailSignUp = async (name: string, email: string, password: string) => {
    setIsSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await sendEmailVerification(cred.user);
      setUser(auth.currentUser);
      setIsEmailVerified(Boolean(cred.user.emailVerified));
      setAuthNotice('인증 메일을 발송했습니다. 메일함에서 인증 링크를 클릭해 주세요.');
    } catch (err) {
      setAuthError(getKoreanAuthErrorMessage(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handlePasswordReset = async (email: string): Promise<boolean> => {
    setIsSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthNotice(
        `${email} 주소로 비밀번호 재설정 메일을 발송했습니다. 메일함(스팸함 포함)을 확인해 주세요.`
      );
      return true;
    } catch (err) {
      setAuthError(getKoreanAuthErrorMessage(err));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!auth.currentUser) return;
    setIsCheckingVerification(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const verified = Boolean(auth.currentUser.emailVerified);
      setUser(auth.currentUser);
      setIsEmailVerified(verified);
      if (verified) {
        showToast('이메일 인증이 완료되었습니다. 청지기 가계부를 시작합니다.');
      } else {
        setAuthError(
          '아직 이메일 인증이 확인되지 않았습니다. 메일함(스팸함 포함)에서 인증 링크를 클릭한 뒤 다시 확인해 주세요.'
        );
      }
    } catch (err) {
      setAuthError(getKoreanAuthErrorMessage(err));
    } finally {
      setIsCheckingVerification(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setIsResendingVerification(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthNotice('인증 메일을 다시 발송했습니다. 잠시 후 메일함을 확인해 주세요.');
    } catch (err) {
      setAuthError(getKoreanAuthErrorMessage(err));
    } finally {
      setIsResendingVerification(false);
    }
  };

  const handleLogout = async () => {
    clearPendingDebounces();
    setMobileMenuOpen(false);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signOut(auth);
      setIsEmailVerified(false);
      setState(createEmptyState());
      setActiveTab('dashboard');
      showToast('로그아웃되었습니다.');
    } catch {
      showToast('로그아웃 중 오류가 발생했습니다.');
    }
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

  // Evaluate account-scoped stewardship badges
  const badgeSummary = useMemo(() => evaluateAccountBadges(state), [state]);

  const getBadgeStorageKey = (accountUid: string) => `stewardship_seen_badges_${accountUid}`;

  const acknowledgeBadgeIds = (accountUid: string, idsToAck: string[]) => {
    if (idsToAck.length === 0) return;
    for (const id of idsToAck) {
      shownBadgeIdsRef.current.add(id);
    }
    try {
      const storageKey = getBadgeStorageKey(accountUid);
      const raw = window.localStorage.getItem(storageKey);
      const prevSeen: string[] = raw ? (JSON.parse(raw) as string[]) : [];
      const merged = Array.from(new Set([...prevSeen, ...idsToAck]));
      window.localStorage.setItem(storageKey, JSON.stringify(merged));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  };

  useEffect(() => {
    if (!user || !isEmailVerified || cloudLoading) {
      if (!user) {
        badgeSeededUidRef.current = null;
        shownBadgeIdsRef.current.clear();
        setBadgeCelebrationQueue([]);
      }
      return;
    }

    const storageKey = getBadgeStorageKey(user.uid);
    const earnedBadges = badgeSummary.badges.filter((b) => b.earned);
    const earnedIds = earnedBadges.map((b) => b.id);

    try {
      const raw = window.localStorage.getItem(storageKey);
      if (badgeSeededUidRef.current !== user.uid) {
        badgeSeededUidRef.current = user.uid;
        const prevSeen: string[] = raw ? (JSON.parse(raw) as string[]) : [];
        // Append-only merge on initial hydration so already-earned badges never re-trigger
        const merged = Array.from(new Set([...prevSeen, ...earnedIds]));
        window.localStorage.setItem(storageKey, JSON.stringify(merged));
        shownBadgeIdsRef.current = new Set(merged);
        return;
      }

      const prevSeen: string[] = raw ? (JSON.parse(raw) as string[]) : [];
      const seenSet = new Set([...prevSeen, ...shownBadgeIdsRef.current]);
      const newlyEarned = earnedBadges.filter((b) => !seenSet.has(b.id));

      if (newlyEarned.length > 0) {
        for (const badge of newlyEarned) {
          shownBadgeIdsRef.current.add(badge.id);
        }
        setBadgeCelebrationQueue((prev) => {
          const existingIds = new Set(prev.map((item) => item.id));
          const toAdd = newlyEarned.filter((item) => !existingIds.has(item.id));
          return toAdd.length > 0 ? [...prev, ...toAdd] : prev;
        });
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [badgeSummary, cloudLoading, isEmailVerified, user]);

  // Throw async Firestore errors into React ErrorBoundary
  if (fatalError) {
    throw fatalError;
  }

  // Initial auth loading screen
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 gap-3">
        <div className="w-8 h-8 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-slate-600 font-medium">인증 상태를 확인하고 있습니다...</p>
      </div>
    );
  }

  // Strict Login Gate (Firebase Firestore only)
  if (!user) {
    return (
      <LoginView
        onGoogleLogin={handleGoogleLogin}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onPasswordReset={handlePasswordReset}
        isSigningIn={isSigningIn}
        errorMessage={authError}
        noticeMessage={authNotice}
        onClearMessages={() => {
          setAuthError(null);
          setAuthNotice(null);
        }}
      />
    );
  }

  // Email verification gate (required by Firestore security rules for full identical permissions)
  if (!isEmailVerified) {
    return (
      <EmailVerificationView
        userEmail={user.email || ''}
        userName={user.displayName}
        isChecking={isCheckingVerification}
        isResending={isResendingVerification}
        noticeMessage={authNotice}
        errorMessage={authError}
        onCheckVerified={handleCheckEmailVerified}
        onResendEmail={handleResendVerification}
        onLogout={handleLogout}
      />
    );
  }

  // Initial Firestore hydration screen for signed-in user
  if (cloudLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 gap-3">
        <div className="w-8 h-8 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-slate-700 font-semibold">
          {user.displayName ? `${user.displayName}님의` : '내'} 청지기 가계부를 불러오는 중입니다...
        </p>
        <p className="text-xs text-slate-500">Firebase Firestore 데이터베이스와 실시간 동기화를 준비하고 있습니다.</p>
      </div>
    );
  }

  const isAdminAccount =
    isGoogleAdminUser(user) ||
    (user.email || '').trim().toLowerCase() === 'urimdesign7@gmail.com' ||
    isGrantedAdmin;

  // Suspended account gate (admins cannot be locked out of their own console)
  if (accountStatus === 'suspended' && !isAdminAccount) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 space-y-5 text-center">
          <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto">
            <Ban className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-slate-900">이용이 중지된 계정입니다</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              관리자에 의해 <span className="font-semibold text-slate-900">{user.email}</span> 계정의
              서비스 이용이 일시 중지되었습니다. 이용 재개가 필요하시면 관리자에게 문의해 주세요.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>로그아웃</span>
          </button>
        </div>
      </div>
    );
  }

  const uid = user.uid;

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

  const handleApplyCalculatorAmount = (amount: number) => {
    setPrefillAmountRequest({ amount, nonce: Date.now() });
    setLedgerOpenFormOnVisit(true);
    setActiveTab('ledger');
    setMobileMenuOpen(false);
  };

  const handleSelectMonth = (month: string) => {
    setState((prev) => ({ ...prev, selectedMonth: month }));
    runCloud(() => cloudUpdateProfileSettings(uid, { selectedMonth: month }));
  };

  // Ledger handlers (Firestore only)
  const handleAddEntry = (entry: Omit<LedgerEntry, 'id'>, linkedDebtId?: string) => {
    const linkedDebt = linkedDebtId
      ? stateRef.current.debts.find((d) => d.id === linkedDebtId)
      : undefined;
    if (linkedDebt && entry.group === 'debt') {
      runCloud(() => cloudAddDebtRepaymentFromLedger(uid, entry, linkedDebt));
      showToast(`가계부와 '${linkedDebt.creditor}' 남은 잔액에 반영되었습니다.`);
      return;
    }
    runCloud(() => cloudAddEntry(uid, entry));
    showToast('가계부 내역이 Firestore에 저장되었습니다.');
  };

  const handleAddEntriesBatch = (entries: Omit<LedgerEntry, 'id'>[]) => {
    if (entries.length === 0) return;
    runCloud(() => cloudAddEntriesBatch(uid, entries));

    const currMonth = stateRef.current.selectedMonth;
    const importedMonths = Array.from(
      new Set(
        entries
          .map((e) => e.date.slice(0, 7))
          .filter((m) => /^\d{4}-\d{2}$/.test(m))
      )
    ).sort();

    if (importedMonths.length > 0 && !importedMonths.includes(currMonth)) {
      const targetMonth = importedMonths[importedMonths.length - 1];
      handleSelectMonth(targetMonth);
      showToast(
        `가계부 내역 ${entries.length}건을 저장하고 ${formatYM(targetMonth)}로 이동했습니다.`
      );
    } else if (importedMonths.length > 1) {
      showToast(
        `가계부 내역 ${entries.length}건(${importedMonths.length}개 월)이 Firestore에 일괄 저장되었습니다.`
      );
    } else {
      showToast(`가계부 내역 ${entries.length}건이 Firestore에 일괄 저장되었습니다.`);
    }
  };

  const handleUpdateEntry = (entry: LedgerEntry) => {
    runCloud(() => cloudUpdateEntry(uid, entry));
    showToast('가계부 내역이 수정되었습니다.');
  };

  const handleDeleteEntry = (id: string) => {
    runCloud(() => cloudDeleteEntry(uid, id));
  };

  // Account handlers (Firestore only)
  const handleAddAccount = (account: Omit<AccountCategory, 'id' | 'order'>) => {
    const maxOrder = stateRef.current.accounts.reduce((m, a) => Math.max(m, a.order), 60);
    runCloud(() => cloudAddAccount(uid, account, maxOrder + 1));
    showToast('새 계정과목이 등록되었습니다.');
  };

  const handleUpdateAccount = (account: AccountCategory) => {
    runCloud(() => cloudUpdateAccount(uid, account));
  };

  const handleDeleteAccount = (id: string) => {
    const snapshotState = stateRef.current;
    runCloud(() => cloudDeleteAccountCascade(uid, id, snapshotState));
    showToast('계정과목과 관련 자료가 모두 삭제되었습니다.');
  };

  // Payment method handlers (Firestore only)
  const handleAddPaymentMethod = (item: Omit<PaymentMethodItem, 'id' | 'order'>) => {
    const maxOrder = stateRef.current.paymentMethods.reduce((m, pm) => Math.max(m, pm.order), 40);
    runCloud(() => cloudAddPaymentMethod(uid, item, maxOrder + 1));
    showToast('새 결제수단이 등록되었습니다.');
  };

  const handleUpdatePaymentMethod = (item: PaymentMethodItem) => {
    runCloud(() => cloudUpdatePaymentMethod(uid, item));
  };

  const handleDeletePaymentMethod = (id: string) => {
    const snapshotState = stateRef.current;
    runCloud(() => cloudDeletePaymentMethod(uid, id, snapshotState));
    showToast('결제수단이 삭제되었습니다.');
  };

  // Budget handlers (Firestore only)
  const handleUpdateBudgetCell = (month: string, accountId: string, amount: number) => {
    const nextMonthAlloc = {
      ...(stateRef.current.budgets[month] || {}),
      [accountId]: amount,
    };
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
    scheduleCloud(`budget-${month}`, () => cloudUpsertBudgetMonth(uid, month, nextMonthAlloc));
  };

  const handleCopyPreviousBudget = (targetMonth: string) => {
    const prev = stateRef.current;
    const existingMonths = Object.keys(prev.budgets).filter(
      (m) => m !== targetMonth && Object.values(prev.budgets[m] || {}).some((v) => v > 0)
    );
    const sourceMonth = existingMonths.sort().reverse()[0];
    const source = sourceMonth
      ? { ...prev.budgets[sourceMonth] }
      : { ...createSampleState().budgets['2026-11'] };

    runCloud(() => cloudUpsertBudgetMonth(uid, targetMonth, source));
    showToast(`${formatYM(targetMonth)} 예산표에 기준 예산을 불러왔습니다.`);
  };

  const handleAddAdjustment = (item: Omit<BudgetAdjustmentItem, 'id'>) => {
    runCloud(() => cloudAddAdjustment(uid, item));
    showToast('예산 조정 실행 항목이 추가되었습니다.');
  };

  const handleToggleAdjustmentApply = (id: string) => {
    const curr = stateRef.current;
    const target = curr.adjustments.find((a) => a.id === id);
    if (!target) return;
    const nextApplied = !target.applied;
    const nextBudgetAmount = nextApplied ? target.targetAmount : target.currentAmount;
    const nextMonthAlloc = {
      ...(curr.budgets[target.month] || {}),
      [target.accountId]: nextBudgetAmount,
    };

    runCloud(() => cloudToggleAdjustmentApply(uid, target, nextApplied, nextMonthAlloc));
  };

  const handleDeleteAdjustment = (id: string) => {
    runCloud(() => cloudDeleteAdjustment(uid, id));
  };

  // Debt handlers (Firestore only)
  const handleAddDebt = (debt: Omit<DebtItem, 'id'>) => {
    runCloud(() => cloudAddDebt(uid, debt));
    showToast('부채 항목이 등록되었습니다.');
  };

  const handleUpdateDebt = (debt: DebtItem) => {
    runCloud(() => cloudUpdateDebt(uid, debt));
    showToast('부채 정보가 수정되었습니다.');
  };

  const handleDeleteDebt = (id: string) => {
    runCloud(() => cloudDeleteDebt(uid, id));
  };

  const handleRecordDebtPayment = (
    id: string,
    payAmount: number,
    options?: { interestOnly?: boolean; recordInLedger?: boolean }
  ) => {
    const curr = stateRef.current;
    const debt = curr.debts.find((d) => d.id === id);
    if (!debt) return;

    runCloud(() => cloudRecordDebtPayment(uid, debt, payAmount, curr.selectedMonth, options));
    showToast(
      options?.interestOnly
        ? '월 이자 납부 내역이 가계부에 기록되었습니다. (대출 원금 유지)'
        : options?.recordInLedger === false
        ? '개인 부채목록의 남은 잔액에서 상환액이 차감되었습니다.'
        : '상환액이 대출잔액과 가계부에 반영되었습니다.'
    );
  };

  const handleChangeSnowballExtra = (amount: number) => {
    setState((prev) => ({ ...prev, snowballExtraMonthly: amount }));
    scheduleCloud('snowball-extra', () =>
      cloudUpdateProfileSettings(uid, { snowballExtraMonthly: amount })
    );
  };

  const handleChangeSnowballMode = (mode: 'snowball' | 'avalanche' | 'manual') => {
    setState((prev) => ({ ...prev, snowballMode: mode }));
    runCloud(() => cloudUpdateProfileSettings(uid, { snowballMode: mode }));
  };

  // Standalone Card Usage handlers (strictly excluded from main ledger totals)
  const handleAddCardUsage = (item: Omit<CardUsageEntry, 'id'>) => {
    runCloud(() => cloudAddCardUsage(uid, item));
    showToast('카드 사용 내역이 저장되었습니다. (전체 재정 합계 미포함)');
  };

  const handleUpdateCardUsage = (item: CardUsageEntry) => {
    runCloud(() => cloudUpdateCardUsage(uid, item));
    showToast('카드 사용 내역을 수정했습니다.');
  };

  const handleDeleteCardUsage = (id: string) => {
    runCloud(() => cloudDeleteCardUsage(uid, id));
    showToast('카드 사용 내역을 삭제했습니다.');
  };

  // Money Map, Deed, Pledge, Scripture handlers (Firestore only)
  const handleUpdateMoneyMap = (moneyMap: MoneyMapDestination[]) => {
    setState((prev) => ({ ...prev, moneyMap }));
    scheduleCloud('moneymap', () => cloudSaveMoneyMap(uid, moneyMap));
  };

  const handleUpdateDeed = (ownershipDeed: OwnershipDeedState) => {
    setState((prev) => ({ ...prev, ownershipDeed }));
    scheduleCloud('ownership', () => cloudSaveOwnershipDeed(uid, ownershipDeed));
  };

  const handleUpdatePledge = (stewardshipPledge: StewardshipPledgeState) => {
    setState((prev) => ({ ...prev, stewardshipPledge }));
    scheduleCloud('pledge', () => cloudSaveStewardshipPledge(uid, stewardshipPledge));
  };

  const handleUpdateVerseMemo = (verseId: string, memo: VerseMemo) => {
    setState((prev) => ({
      ...prev,
      verseMemos: {
        ...prev.verseMemos,
        [verseId]: memo,
      },
    }));
    scheduleCloud(`verse-${verseId}`, () => cloudSaveVerseMemo(uid, verseId, memo));
  };

  // Backup JSON export & import (writes directly to Firestore)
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
          clearPendingDebounces();
          const normalizedBackup: StewardshipAppState = {
            ...parsed,
            paymentMethods: Array.isArray(parsed.paymentMethods)
              ? parsed.paymentMethods
              : DEFAULT_PAYMENT_METHODS,
          };
          runCloud(() => cloudReplaceAllUserData(uid, normalizedBackup));
          showToast('백업 파일에서 Firestore 데이터를 복원했습니다.');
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
    clearPendingDebounces();
    const fresh = createEmptyState(initialSetupMonth);
    runCloud(() => cloudReplaceAllUserData(uid, fresh));
    setInitialSetupOpen(false);
    setLedgerOpenFormOnVisit(false);
    setActiveTab('dashboard');
    showToast(
      `초기세팅 완료: Firestore 데이터가 모두 초기화되고 ${formatYM(fresh.selectedMonth)} 새 가계부가 시작되었습니다.`
    );
  };

  const closeTrialNotice = () => {
    setTrialNoticeOpen(false);
    setFeedbackError(null);
    setFeedbackSubmitted(false);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = feedbackMemo.trim();
    if (!trimmed) {
      setFeedbackError('피드백 메모를 입력해 주세요.');
      return;
    }
    setIsSendingFeedback(true);
    setFeedbackError(null);
    try {
      await cloudSubmitFeedback({
        uid,
        senderName: user.displayName || '',
        senderEmail: user.email || '',
        message: trimmed,
      });

      setFeedbackMemo('');
      setFeedbackSubmitted(true);
      showToast('피드백이 안전하게 접수되었습니다.');
    } catch {
      setFeedbackError('피드백을 저장하는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsSendingFeedback(false);
    }
  };

  const canRestoreSampleData = isUrimdayEmail(user.email);

  const executeSampleRestore = () => {
    if (!canRestoreSampleData) return;
    clearPendingDebounces();
    const sample = createSampleState();
    runCloud(() => cloudReplaceAllUserData(uid, sample));
    setPendingSampleRestore(false);
    showToast('예시 데이터로 Firestore가 복원되었습니다.');
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdminAccount);
  const visibleGroups = NAV_GROUPS.filter((groupName) =>
    visibleNavItems.some((item) => item.group === groupName)
  );
  const effectiveActiveTab: TabKey =
    activeTab === 'users' && !isAdminAccount
      ? 'dashboard'
      : activeTab;
  const currentNavMeta =
    visibleNavItems.find((n) => n.key === effectiveActiveTab) || visibleNavItems[0];
  const userInitial = (user.displayName || user.email || '청').trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        aria-hidden={sidebarCollapsed}
        className={`hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 z-40 bg-white border-r border-slate-200 transition-transform duration-200 ease-in-out no-print ${
          sidebarCollapsed ? '-translate-x-full pointer-events-none' : 'translate-x-0'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="text-left pl-1 cursor-pointer min-w-0"
          >
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap block truncate">
              청지기 재정관리
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            title="메뉴 접기"
            aria-label="청지기 재정관리 메뉴 접기"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors shrink-0 cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-5 overflow-y-auto">
          {visibleGroups.map((groupName) => {
            const isGroupCollapsed = Boolean(collapsedGroups[groupName]);
            return (
              <div key={groupName} className="space-y-1">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedGroups((prev) => ({ ...prev, [groupName]: !prev[groupName] }))
                  }
                  aria-expanded={!isGroupCollapsed}
                  className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-semibold text-slate-400 hover:text-slate-600 tracking-wide rounded-md transition-colors cursor-pointer"
                >
                  <span>{groupName}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isGroupCollapsed ? '-rotate-90' : 'rotate-0'
                    }`}
                  />
                </button>
                {!isGroupCollapsed &&
                  visibleNavItems
                    .filter((i) => i.group === groupName)
                    .map((item) => {
                      const Icon = item.icon;
                      const isActive = effectiveActiveTab === item.key;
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
                          <span className="truncate flex-1 text-left">{item.label}</span>
                          {item.key === 'badges' && (
                            <span
                              className={`text-[11px] font-mono-num shrink-0 ${
                                isActive ? 'text-emerald-700 font-semibold' : 'text-slate-400'
                              }`}
                            >
                              {badgeSummary.earnedCount}/{badgeSummary.totalCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
              </div>
            );
          })}
        </nav>

        {/* Account & Data Backup Footer inside Sidebar */}
        <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL && !avatarError ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || '사용자 프로필'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-8 h-8 rounded-full border border-slate-200 object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-emerald-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {userInitial}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {user.displayName || '청지기 사용자'}
                  <span className="ml-1.5 text-[10px] font-medium text-emerald-700">
                    {isAdminAccount ? '관리자' : '회원'}
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 truncate">{user.email || ''}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="로그아웃"
              aria-label="로그아웃"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <PWAInstallButton variant="sidebar" />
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

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={openInitialSetup}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-red-200 text-red-700 rounded-md hover:bg-red-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>초기세팅 (전체 삭제)</span>
              </button>

              {canRestoreSampleData && (
                <button
                  type="button"
                  onClick={() => setPendingSampleRestore((prev) => !prev)}
                  title="예시 데이터 복원"
                  aria-label="예시 데이터 복원"
                  className={`p-2 rounded-md border transition-colors shrink-0 cursor-pointer ${
                    pendingSampleRestore
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {canRestoreSampleData && pendingSampleRestore && (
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
            )}
          </div>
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
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = effectiveActiveTab === item.key;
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
                    <span className="flex-1 text-left truncate">{item.label}</span>
                    {item.key === 'badges' && (
                      <span
                        className={`text-[11px] font-mono-num shrink-0 ${
                          isActive ? 'text-emerald-700 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {badgeSummary.earnedCount}/{badgeSummary.totalCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2 min-w-0">
                  {user.photoURL && !avatarError ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || '사용자 프로필'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-7 h-7 rounded-full border border-slate-200 object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-emerald-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {userInitial}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {user.displayName || '청지기 사용자'}
                      <span className="ml-1.5 text-[10px] font-medium text-emerald-700">
                        {isAdminAccount ? '관리자' : '회원'}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{user.email || ''}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  로그아웃
                </button>
              </div>
              <div className="flex gap-2">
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
              <PWAInstallButton variant="sidebar" />
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ease-in-out ${
          sidebarCollapsed ? 'lg:pl-0' : 'lg:pl-64'
        }`}
      >
        {/* Top Bar Contract: Context Breadcrumb + Month Selector & Primary Actions */}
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
            {sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                title="청지기 재정관리 메뉴 펼치기"
                aria-label="청지기 재정관리 메뉴 펼치기"
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 -ml-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PanelLeftOpen className="w-4 h-4 text-slate-600" />
                <span>메뉴 펼치기</span>
              </button>
            )}
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                {currentNavMeta.group}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">{currentNavMeta.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTrialNoticeOpen(true)}
              aria-label="필독 안내 보기"
              title="필독"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-50 hover:border-rose-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500 shrink-0" />
              <span>필독</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('badges')}
              aria-label={`청지기 배지 보기 (${badgeSummary.medalLabel}, ${badgeSummary.earnedCount}/${badgeSummary.totalCount})`}
              title={`${badgeSummary.medalLabel} · ${badgeSummary.earnedCount}/${badgeSummary.totalCount}종 (${badgeSummary.nextMedalHint})`}
              className={`inline-flex items-center justify-center p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                badgeSummary.medalTier === 'gold'
                  ? 'border-yellow-400 bg-yellow-50 text-yellow-600 hover:bg-yellow-100/80'
                  : badgeSummary.medalTier === 'silver'
                  ? 'border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  : badgeSummary.medalTier === 'bronze'
                  ? 'border-[#D9A789] bg-[#FBF0E8] text-[#9A4B1E] hover:bg-[#F5E1D2]'
                  : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Award className="w-4 h-4 shrink-0" />
            </button>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500 hidden sm:block" />
              <input
                type="month"
                value={state.selectedMonth}
                onChange={(e) => {
                  if (e.target.value) {
                    handleSelectMonth(e.target.value);
                  }
                }}
                className="text-xs font-mono-num font-medium text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                aria-label="관리 연월 선택"
              />
            </div>

            <button
              type="button"
              onClick={handleQuickAddEntry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>내역 기록</span>
            </button>

            <button
              type="button"
              onClick={() => setCalculatorOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="계산기 열기"
            >
              <Calculator className="w-3.5 h-3.5 text-emerald-700" />
              <span>계산기</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>로그아웃</span>
            </button>

            <PWAInstallButton variant="header" />
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          {effectiveActiveTab === 'dashboard' && (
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
              onAddEntriesBatch={handleAddEntriesBatch}
              onUpdateEntry={handleUpdateEntry}
              onDeleteEntry={handleDeleteEntry}
              onAddAccount={handleAddAccount}
              onUpdateAccount={handleUpdateAccount}
              onDeleteAccount={handleDeleteAccount}
              onAddPaymentMethod={handleAddPaymentMethod}
              onUpdatePaymentMethod={handleUpdatePaymentMethod}
              onDeletePaymentMethod={handleDeletePaymentMethod}
              initialShowForm={ledgerOpenFormOnVisit}
              prefillAmountRequest={prefillAmountRequest}
              onNavigate={handleNavigate}
              onSelectMonth={handleSelectMonth}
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
              onChangeSnowballExtra={handleChangeSnowballExtra}
              onChangeSnowballMode={handleChangeSnowballMode}
            />
          )}

          {activeTab === 'cards' && (
            <CardUsageView
              state={state}
              onAddCardUsage={handleAddCardUsage}
              onUpdateCardUsage={handleUpdateCardUsage}
              onDeleteCardUsage={handleDeleteCardUsage}
            />
          )}

          {activeTab === 'ownership' && (
            <OwnershipDeedView
              deed={state.ownershipDeed}
              onUpdateDeed={handleUpdateDeed}
              onNavigate={handleNavigate}
              medalTier={badgeSummary.medalTier}
            />
          )}

          {activeTab === 'pledge' && (
            <PledgeView
              pledge={state.stewardshipPledge}
              onUpdatePledge={handleUpdatePledge}
              onNavigate={handleNavigate}
              medalTier={badgeSummary.medalTier}
            />
          )}

          {activeTab === 'badges' && (
            <BadgesView
              state={state}
              accountName={user.displayName || undefined}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'scripture' && (
            <ScriptureView
              verseMemos={state.verseMemos}
              onUpdateVerseMemo={handleUpdateVerseMemo}
            />
          )}

          {effectiveActiveTab === 'users' && isAdminAccount && (
            <UserManagementView currentUserUid={uid} onNotify={showToast} />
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
                    가계부를 처음부터 새로 시작하기 위해 Firebase Firestore에 저장된 본인 계정의 모든 데이터를 삭제합니다.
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
                  <li>· 별도 카드 사용 내역: {(state.cardUsages || []).length}건</li>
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

      {/* Trial Version Notice & Feedback Modal */}
      {trialNoticeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4 bg-slate-900/50 no-print"
          onClick={closeTrialNotice}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="trial-notice-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full max-h-[88dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden shadow-xl"
          >
            {/* Fixed Modal Header */}
            <div className="shrink-0 flex items-start justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200 text-rose-500 flex items-center justify-center shrink-0">
                  <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                </div>
                <div>
                  <h3 id="trial-notice-title" className="text-base font-bold text-slate-900">
                    필독
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">10일간 시범 운영 안내</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeTrialNotice}
                aria-label="필독 닫기"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitFeedback} className="flex-1 min-h-0 flex flex-col">
              {/* Scrollable Notice & Feedback Input Body */}
              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4 space-y-3.5">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 sm:p-4 space-y-2.5">
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed break-keep">
                    본 애플리케이션은 10일간의 시범 운영 버전으로 제공됩니다. 사용 중 보완이 필요한
                    사항이나 추가 기능을 제안해 주시면, 더 완성도 높은 서비스로 발전시키는 데
                    소중히 반영하겠습니다. 정성스러운 의견을 보내주신 분들께는 정식 버전 출시 시
                    1개월 무료 이용 혜택을 드립니다.
                  </p>
                  <hr className="border-slate-200" />
                  <p className="text-xs text-slate-700 leading-relaxed break-keep">
                    현재 표시된 데이터는 예제 자료입니다. 실제 사용 시{' '}
                    <strong className="font-semibold text-red-700">초기세팅</strong> 버튼으로
                    초기화한 뒤 이용해 주세요. 10일 이후에도 데이터를 유지해 계속 사용하시려면
                    피드백 메모에{' '}
                    <strong className="font-semibold text-emerald-700">'계속 사용원함'</strong>을
                    남겨 주시면 상세 안내를 보내드리겠습니다.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <label
                      htmlFor="trial-feedback-memo"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      피드백 메모
                    </label>
                    <span className="text-[11px] text-slate-400 font-mono-num">
                      수신: {FEEDBACK_RECIPIENT_EMAIL}
                    </span>
                  </div>
                  <textarea
                    id="trial-feedback-memo"
                    rows={3}
                    maxLength={1500}
                    value={feedbackMemo}
                    onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })}
                    onChange={(e) => {
                      setFeedbackMemo(e.target.value);
                      if (feedbackError) setFeedbackError(null);
                    }}
                    placeholder="사용 중 불편한 점, 오류, 추가 요청사항 등을 자유롭게 작성해 주세요."
                    className="w-full px-3 py-2.5 text-base sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 resize-none"
                  />
                  <p className="text-[11px] text-slate-400 text-right font-mono-num">
                    {feedbackMemo.length} / 1500
                  </p>
                </div>

                {feedbackError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {feedbackError}
                  </p>
                )}

                {feedbackSubmitted && (
                  <div
                    role="status"
                    className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 text-xs text-emerald-900"
                  >
                    피드백이 안전하게 접수되었습니다. 소중한 의견 감사합니다!
                  </div>
                )}
              </div>

              {/* Pinned Action Footer (Always visible on mobile, even when keyboard opens) */}
              <div className="shrink-0 flex items-center justify-end gap-2 px-4 py-3 sm:px-6 sm:py-3.5 border-t border-slate-200 bg-slate-50/90">
                <button
                  type="button"
                  disabled={isSendingFeedback}
                  onClick={closeTrialNotice}
                  className="px-4 py-2.5 sm:py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  닫기
                </button>
                <button
                  type="submit"
                  disabled={isSendingFeedback}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingFeedback ? '전송 중...' : '피드백 하기'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Badge Unlock Celebration Modal */}
      <BadgeUnlockModal
        badge={badgeCelebrationQueue[0] ?? null}
        medalTier={badgeSummary.medalTier}
        medalLabel={badgeSummary.medalLabel}
        earnedCount={badgeSummary.earnedCount}
        totalCount={badgeSummary.totalCount}
        remainingInQueue={Math.max(0, badgeCelebrationQueue.length - 1)}
        onConfirmClose={() => {
          const current = badgeCelebrationQueue[0];
          if (current) {
            acknowledgeBadgeIds(uid, [current.id]);
          }
          setBadgeCelebrationQueue((prev) => prev.slice(1));
        }}
        onViewAllBadges={() => {
          acknowledgeBadgeIds(
            uid,
            badgeCelebrationQueue.map((item) => item.id)
          );
          setBadgeCelebrationQueue([]);
          handleNavigate('badges');
        }}
      />

      {/* Calculator Popup */}
      <CalculatorModal
        isOpen={calculatorOpen}
        onClose={() => setCalculatorOpen(false)}
        onApplyToEntry={handleApplyCalculatorAmount}
      />

      {/* Transient Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg no-print">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
