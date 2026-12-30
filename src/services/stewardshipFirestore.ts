import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_MONEY_MAP,
  DEFAULT_OWNERSHIP_DEED,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_STEWARDSHIP_PLEDGE,
} from '../data/defaults';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AccountCategory,
  BudgetAdjustmentItem,
  CardType,
  CardUsageEntry,
  DebtItem,
  LedgerEntry,
  MajorGroupKey,
  ManagedUserRecord,
  MoneyMapDestination,
  MoneyMapMilestone,
  OwnershipDeedState,
  PaymentMethod,
  PaymentMethodItem,
  RepaymentPolicy,
  StewardshipAppState,
  StewardshipPledgeState,
  UserAccountStatus,
  UserAuthProvider,
  UserFeedbackRecord,
  UserFeedbackStatus,
  VerseMemo,
} from '../types/stewardship';

const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MONTH_REGEX = /^[0-9]{4}-[0-9]{2}$/;
const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

const VALID_GROUPS: MajorGroupKey[] = ['income', 'giving', 'tax', 'savings', 'debt', 'living'];
const VALID_PAYMENTS: PaymentMethod[] = ['계좌이체', '체크카드', '현금', '자동이체', '신용카드'];
const VALID_CARD_TYPES: CardType[] = ['신용카드', '체크카드'];
const VALID_PRIORITIES: ('높음' | '보통' | '낮음')[] = ['높음', '보통', '낮음'];
const VALID_SNOWBALL_MODES: ('snowball' | 'avalanche' | 'manual')[] = [
  'snowball',
  'avalanche',
  'manual',
];
const VALID_REPAYMENT_POLICIES: RepaymentPolicy[] = ['monthly', 'interest_only', 'whenever'];

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (cleaned.length >= 1 && ID_REGEX.test(cleaned)) return cleaned;
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampStr(val: string | undefined | null, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampRequiredStr(val: string | undefined | null, maxLen: number, fallback: string): string {
  const trimmed = clampStr(val, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function clampNum(val: number, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function sanitizeMonth(raw: string | undefined): string {
  if (raw && MONTH_REGEX.test(raw)) return raw;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function sanitizeDate(raw: string | undefined): string {
  if (raw && DATE_REGEX.test(raw)) return raw;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function sanitizeOptionalDate(raw: string | undefined): string {
  if (!raw) return '';
  return DATE_REGEX.test(raw) ? raw : '';
}

function sanitizeAllocations(alloc: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  const keys = Object.keys(alloc).slice(0, 200);
  for (const k of keys) {
    const safeKey = sanitizeId(k, 'acct');
    out[safeKey] = clampNum(alloc[k] ?? 0, 0, 100000000000);
  }
  return out;
}

function buildAccountCreatePayload(uid: string, a: AccountCategory) {
  return {
    ownerId: uid,
    group: VALID_GROUPS.includes(a.group) ? a.group : 'living',
    name: clampRequiredStr(a.name, 60, '계정과목'),
    description: clampStr(a.description, 200),
    isDefault: Boolean(a.isDefault),
    isActive: Boolean(a.isActive),
    order: clampNum(a.order, 0, 10000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildPaymentMethodCreatePayload(uid: string, pm: PaymentMethodItem) {
  return {
    ownerId: uid,
    group: VALID_PAYMENTS.includes(pm.group) ? pm.group : '체크카드',
    name: clampRequiredStr(pm.name, 60, '결제수단'),
    description: clampStr(pm.description, 200),
    isDefault: Boolean(pm.isDefault),
    isActive: Boolean(pm.isActive),
    order: clampNum(pm.order, 0, 10000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildEntryCreatePayload(uid: string, e: LedgerEntry) {
  return {
    ownerId: uid,
    date: sanitizeDate(e.date),
    group: VALID_GROUPS.includes(e.group) ? e.group : 'living',
    accountId: sanitizeId(e.accountId, 'acct'),
    description: clampRequiredStr(e.description, 160, '내역'),
    amount: clampNum(e.amount, 1, 100000000000),
    paymentMethod: VALID_PAYMENTS.includes(e.paymentMethod) ? e.paymentMethod : '체크카드',
    paymentMethodId: e.paymentMethodId ? sanitizeId(e.paymentMethodId, 'pm') : '',
    memo: clampStr(e.memo, 300),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildAdjustmentCreatePayload(uid: string, adj: BudgetAdjustmentItem) {
  return {
    ownerId: uid,
    month: sanitizeMonth(adj.month),
    accountId: sanitizeId(adj.accountId, 'acct'),
    currentAmount: clampNum(adj.currentAmount, 0, 100000000000),
    targetAmount: clampNum(adj.targetAmount, 0, 100000000000),
    actionPlan: clampRequiredStr(adj.actionPlan, 300, '예산 조정'),
    priority: VALID_PRIORITIES.includes(adj.priority) ? adj.priority : '보통',
    applied: Boolean(adj.applied),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildDebtCreatePayload(uid: string, d: DebtItem) {
  const policy: RepaymentPolicy = VALID_REPAYMENT_POLICIES.includes(d.repaymentPolicy ?? 'monthly')
    ? (d.repaymentPolicy ?? 'monthly')
    : 'monthly';
  return {
    ownerId: uid,
    creditor: clampRequiredStr(d.creditor, 80, '채권자'),
    debtType: clampStr(d.debtType, 60),
    repaymentPolicy: policy,
    balance: clampNum(d.balance, 0, 100000000000),
    monthlyPayment:
      policy === 'whenever'
        ? 0
        : policy === 'interest_only'
        ? clampNum(d.monthlyPayment, 0, 10000000000)
        : clampNum(d.monthlyPayment, 1, 10000000000),
    interestRate: clampNum(d.interestRate, 0, 100),
    customPriority: clampNum(d.customPriority, 1, 1000),
    dueDate: sanitizeOptionalDate(d.dueDate),
    memo: clampStr(d.memo, 300),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildMoneyMapCreatePayload(uid: string, dest: MoneyMapDestination) {
  return {
    ownerId: uid,
    step: clampNum(dest.step, 1, 10),
    title: clampRequiredStr(dest.title, 100, `목적지 ${dest.step}`),
    subtitle: clampStr(dest.subtitle, 200),
    scriptureRef: clampStr(dest.scriptureRef, 100),
    notes: clampStr(dest.notes, 2000),
    milestones: dest.milestones.slice(0, 30).map((m) => ({
      id: sanitizeId(m.id, 'mm'),
      title: clampRequiredStr(m.title, 120, '실천 과제'),
      description: clampStr(m.description, 240),
      completed: Boolean(m.completed),
      ...(m.autoRule && m.autoRule !== 'ledger_30_days' ? { autoRule: m.autoRule } : {}),
    })),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildOwnershipCreatePayload(uid: string, deed: OwnershipDeedState) {
  return {
    ownerId: uid,
    grantorName: clampStr(deed.grantorName, 80),
    spouseOrWitness: clampStr(deed.spouseOrWitness, 80),
    date: sanitizeOptionalDate(deed.date),
    assets: deed.assets.slice(0, 50).map((a) => ({
      id: sanitizeId(a.id, 'asset'),
      category: clampStr(a.category, 60),
      itemName: clampStr(a.itemName, 120),
      estimatedNote: clampStr(a.estimatedNote, 200),
    })),
    prayer: clampStr(deed.prayer, 2000),
    signed: Boolean(deed.signed),
    signedAt: sanitizeOptionalDate(deed.signedAt),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildPledgeCreatePayload(uid: string, pledge: StewardshipPledgeState) {
  return {
    ownerId: uid,
    pledgerName: clampStr(pledge.pledgerName, 80),
    witnessName: clampStr(pledge.witnessName, 80),
    date: sanitizeOptionalDate(pledge.date),
    clauses: pledge.clauses.slice(0, 20).map((c) => ({
      id: sanitizeId(c.id, 'pl'),
      title: clampRequiredStr(c.title, 100, '서약 조항'),
      body: clampStr(c.body, 400),
      checked: Boolean(c.checked),
    })),
    customPledge: clampStr(pledge.customPledge, 1000),
    signed: Boolean(pledge.signed),
    signedAt: sanitizeOptionalDate(pledge.signedAt),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildCardUsageCreatePayload(uid: string, item: CardUsageEntry) {
  const safeDate = sanitizeDate(item.date);
  const safeMonth = MONTH_REGEX.test(item.month) ? item.month : safeDate.slice(0, 7);
  return {
    ownerId: uid,
    month: safeMonth,
    date: safeDate,
    cardName: clampRequiredStr(item.cardName, 60, '카드'),
    cardType: VALID_CARD_TYPES.includes(item.cardType) ? item.cardType : '신용카드',
    category: clampRequiredStr(item.category, 40, '월 청구 총액'),
    description: clampRequiredStr(item.description, 160, '카드 사용'),
    amount: clampNum(item.amount, 1, 100000000000),
    memo: clampStr(item.memo, 300),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

async function seedSubcollectionsFromState(uid: string, initialState: StewardshipAppState) {
  type Op = { ref: ReturnType<typeof doc>; data: Record<string, unknown> };
  const ops: Op[] = [];

  for (const a of initialState.accounts) {
    const id = sanitizeId(a.id, 'acct');
    ops.push({
      ref: doc(db, 'users', uid, 'accounts', id),
      data: buildAccountCreatePayload(uid, a),
    });
  }

  for (const pm of initialState.paymentMethods || DEFAULT_PAYMENT_METHODS) {
    const id = sanitizeId(pm.id, 'pm');
    ops.push({
      ref: doc(db, 'users', uid, 'paymentMethods', id),
      data: buildPaymentMethodCreatePayload(uid, pm),
    });
  }

  for (const e of initialState.entries) {
    const id = sanitizeId(e.id, 'entry');
    ops.push({
      ref: doc(db, 'users', uid, 'entries', id),
      data: buildEntryCreatePayload(uid, e),
    });
  }

  for (const [monthKey, alloc] of Object.entries(initialState.budgets)) {
    const monthId = sanitizeMonth(monthKey);
    ops.push({
      ref: doc(db, 'users', uid, 'budgets', monthId),
      data: {
        ownerId: uid,
        month: monthId,
        allocations: sanitizeAllocations(alloc),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  for (const adj of initialState.adjustments) {
    const id = sanitizeId(adj.id, 'adj');
    ops.push({
      ref: doc(db, 'users', uid, 'adjustments', id),
      data: buildAdjustmentCreatePayload(uid, adj),
    });
  }

  for (const d of initialState.debts) {
    const id = sanitizeId(d.id, 'debt');
    ops.push({
      ref: doc(db, 'users', uid, 'debts', id),
      data: buildDebtCreatePayload(uid, d),
    });
  }

  for (const c of initialState.cardUsages || []) {
    const id = sanitizeId(c.id, 'card');
    ops.push({
      ref: doc(db, 'users', uid, 'cardUsages', id),
      data: buildCardUsageCreatePayload(uid, c),
    });
  }

  for (const dest of initialState.moneyMap) {
    const stepId = `step-${clampNum(dest.step, 1, 10)}`;
    ops.push({
      ref: doc(db, 'users', uid, 'moneyMapSteps', stepId),
      data: buildMoneyMapCreatePayload(uid, dest),
    });
  }

  ops.push({
    ref: doc(db, 'users', uid, 'covenants', 'ownership'),
    data: buildOwnershipCreatePayload(uid, initialState.ownershipDeed),
  });

  ops.push({
    ref: doc(db, 'users', uid, 'covenants', 'pledge'),
    data: buildPledgeCreatePayload(uid, initialState.stewardshipPledge),
  });

  for (const [verseKey, memo] of Object.entries(initialState.verseMemos)) {
    const verseId = sanitizeId(verseKey, 'v');
    ops.push({
      ref: doc(db, 'users', uid, 'verseMemos', verseId),
      data: {
        ownerId: uid,
        verseId,
        bookmarked: Boolean(memo.bookmarked),
        note: clampStr(memo.note, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  // Commit in chunks of 400 to respect Firestore batch limit (500)
  for (let i = 0; i < ops.length; i += 400) {
    const chunk = ops.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(op.ref, op.data);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }
}

function detectAuthProvider(user: User): UserAuthProvider {
  return user.providerData.some((p) => p.providerId === 'google.com') ? 'google' : 'password';
}

function toIsoTimestamp(val: unknown): string | null {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return null;
    }
  }
  return null;
}

export async function ensureUserCloudInitialized(
  user: User,
  localFallbackState: StewardshipAppState
): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const authProvider = detectAuthProvider(user);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!snap.exists()) {
    try {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: clampStr(user.displayName, 120),
        email: clampStr(user.email, 200),
        photoURL: clampStr(user.photoURL, 500),
        selectedMonth: sanitizeMonth(localFallbackState.selectedMonth),
        snowballExtraMonthly: clampNum(localFallbackState.snowballExtraMonthly, 0, 1000000000),
        snowballMode: VALID_SNOWBALL_MODES.includes(localFallbackState.snowballMode)
          ? localFallbackState.snowballMode
          : 'snowball',
        authProvider,
        status: 'active',
        adminMemo: '',
        lastLoginAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
    await seedSubcollectionsFromState(user.uid, localFallbackState);
  } else {
    try {
      await updateDoc(userRef, {
        displayName: clampStr(user.displayName, 120),
        email: clampStr(user.email, 200),
        photoURL: clampStr(user.photoURL, 500),
        authProvider,
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }

    // Backfill default paymentMethods once for pre-existing user profiles
    const pmColPath = `users/${user.uid}/paymentMethods`;
    try {
      const existingPmSnap = await getDocs(
        query(collection(db, 'users', user.uid, 'paymentMethods'), where('ownerId', '==', user.uid), limit(1))
      );
      if (existingPmSnap.empty) {
        const batch = writeBatch(db);
        const seedItems =
          localFallbackState.paymentMethods && localFallbackState.paymentMethods.length > 0
            ? localFallbackState.paymentMethods
            : DEFAULT_PAYMENT_METHODS;
        for (const pm of seedItems) {
          const id = sanitizeId(pm.id, 'pm');
          batch.set(
            doc(db, 'users', user.uid, 'paymentMethods', id),
            buildPaymentMethodCreatePayload(user.uid, pm)
          );
        }
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, pmColPath);
    }
  }
}

export async function cloudCheckAdminGrant(uid: string): Promise<boolean> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeUserLedger(
  uid: string,
  onStateChange: (nextState: StewardshipAppState) => void,
  onLoaded: () => void,
  onError: (err: Error) => void,
  onProfileMetaChange?: (meta: { status: UserAccountStatus }) => void
): () => void {
  let latest: StewardshipAppState = {
    selectedMonth: sanitizeMonth(undefined),
    accounts: DEFAULT_ACCOUNTS,
    paymentMethods: DEFAULT_PAYMENT_METHODS,
    entries: [],
    budgets: {},
    adjustments: [],
    debts: [],
    cardUsages: [],
    snowballExtraMonthly: 0,
    snowballMode: 'snowball',
    moneyMap: DEFAULT_MONEY_MAP,
    ownershipDeed: DEFAULT_OWNERSHIP_DEED,
    stewardshipPledge: DEFAULT_STEWARDSHIP_PLEDGE,
    verseMemos: {},
  };

  let readyFlags = {
    profile: false,
    accounts: false,
    paymentMethods: false,
    entries: false,
    budgets: false,
    adjustments: false,
    debts: false,
    cardUsages: false,
    moneyMap: false,
    ownership: false,
    pledge: false,
    verseMemos: false,
  };
  let notifiedLoaded = false;

  const emit = () => {
    onStateChange({ ...latest });
    if (!notifiedLoaded && Object.values(readyFlags).every(Boolean)) {
      notifiedLoaded = true;
      onLoaded();
    }
  };

  const unsubs: (() => void)[] = [];

  const handleSnapErr = (path: string, op: OperationType) => (error: unknown) => {
    try {
      handleFirestoreError(error, op, path);
    } catch (wrapped) {
      onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  // 1. User Profile
  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          latest = {
            ...latest,
            selectedMonth: sanitizeMonth(d.selectedMonth),
            snowballExtraMonthly: clampNum(d.snowballExtraMonthly ?? 0, 0, 1000000000),
            snowballMode: VALID_SNOWBALL_MODES.includes(d.snowballMode)
              ? d.snowballMode
              : 'snowball',
          };
          if (onProfileMetaChange) {
            onProfileMetaChange({
              status: d.status === 'suspended' ? 'suspended' : 'active',
            });
          }
        }
        readyFlags.profile = true;
        emit();
      },
      handleSnapErr(`users/${uid}`, OperationType.GET)
    )
  );

  // 2. Accounts
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'accounts'), where('ownerId', '==', uid)),
      (snap) => {
        latest = {
          ...latest,
          accounts: snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                group: d.group as MajorGroupKey,
                name: String(d.name ?? ''),
                description: String(d.description ?? ''),
                isDefault: Boolean(d.isDefault),
                isActive: Boolean(d.isActive),
                order: Number(d.order ?? 0),
              };
            })
            .sort((a, b) => a.order - b.order),
        };
        readyFlags.accounts = true;
        emit();
      },
      handleSnapErr(`users/${uid}/accounts`, OperationType.LIST)
    )
  );

  // 2.5 Payment Methods
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'paymentMethods'), where('ownerId', '==', uid)),
      (snap) => {
        latest = {
          ...latest,
          paymentMethods: snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                group: (VALID_PAYMENTS.includes(d.group as PaymentMethod)
                  ? d.group
                  : '체크카드') as PaymentMethod,
                name: String(d.name ?? ''),
                description: String(d.description ?? ''),
                isDefault: Boolean(d.isDefault),
                isActive: Boolean(d.isActive),
                order: Number(d.order ?? 0),
              };
            })
            .sort((a, b) => a.order - b.order),
        };
        readyFlags.paymentMethods = true;
        emit();
      },
      handleSnapErr(`users/${uid}/paymentMethods`, OperationType.LIST)
    )
  );

  // 3. Entries
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'entries'), where('ownerId', '==', uid)),
      (snap) => {
        latest = {
          ...latest,
          entries: snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                date: String(d.date ?? ''),
                group: d.group as MajorGroupKey,
                accountId: String(d.accountId ?? ''),
                description: String(d.description ?? ''),
                amount: Number(d.amount ?? 0),
                paymentMethod: d.paymentMethod as PaymentMethod,
                paymentMethodId: d.paymentMethodId ? String(d.paymentMethodId) : undefined,
                memo: d.memo ? String(d.memo) : undefined,
              };
            })
            .sort((a, b) => b.date.localeCompare(a.date)),
        };
        readyFlags.entries = true;
        emit();
      },
      handleSnapErr(`users/${uid}/entries`, OperationType.LIST)
    )
  );

  // 4. Budgets
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'budgets'), where('ownerId', '==', uid)),
      (snap) => {
        const budgets: Record<string, Record<string, number>> = {};
        for (const docSnap of snap.docs) {
          const d = docSnap.data();
          budgets[docSnap.id] = (d.allocations as Record<string, number>) || {};
        }
        latest = { ...latest, budgets };
        readyFlags.budgets = true;
        emit();
      },
      handleSnapErr(`users/${uid}/budgets`, OperationType.LIST)
    )
  );

  // 5. Adjustments
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'adjustments'), where('ownerId', '==', uid)),
      (snap) => {
        latest = {
          ...latest,
          adjustments: snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              month: String(d.month ?? ''),
              accountId: String(d.accountId ?? ''),
              currentAmount: Number(d.currentAmount ?? 0),
              targetAmount: Number(d.targetAmount ?? 0),
              actionPlan: String(d.actionPlan ?? ''),
              priority: d.priority as '높음' | '보통' | '낮음',
              applied: Boolean(d.applied),
            };
          }),
        };
        readyFlags.adjustments = true;
        emit();
      },
      handleSnapErr(`users/${uid}/adjustments`, OperationType.LIST)
    )
  );

  // 6. Debts
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'debts'), where('ownerId', '==', uid)),
      (snap) => {
        latest = {
          ...latest,
          debts: snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              creditor: String(d.creditor ?? ''),
              debtType: String(d.debtType ?? ''),
              repaymentPolicy:
                d.repaymentPolicy === 'whenever'
                  ? 'whenever'
                  : d.repaymentPolicy === 'interest_only'
                  ? 'interest_only'
                  : 'monthly',
              balance: Number(d.balance ?? 0),
              monthlyPayment: Number(d.monthlyPayment ?? 0),
              interestRate: Number(d.interestRate ?? 0),
              customPriority: Number(d.customPriority ?? 1),
              dueDate: d.dueDate ? sanitizeOptionalDate(String(d.dueDate)) : undefined,
              memo: d.memo ? String(d.memo) : undefined,
            };
          }),
        };
        readyFlags.debts = true;
        emit();
      },
      handleSnapErr(`users/${uid}/debts`, OperationType.LIST)
    )
  );

  // 7. Money Map Steps
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'moneyMapSteps'), where('ownerId', '==', uid)),
      (snap) => {
        const steps = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              step: Number(d.step ?? 1),
              title: String(d.title ?? ''),
              subtitle: String(d.subtitle ?? ''),
              scriptureRef: String(d.scriptureRef ?? ''),
              notes: String(d.notes ?? ''),
              milestones: Array.isArray(d.milestones)
                ? (d.milestones as MoneyMapMilestone[]).map((m) =>
                    m && m.autoRule === 'ledger_30_days'
                      ? { ...m, autoRule: undefined }
                      : m
                  )
                : [],
            } as MoneyMapDestination;
          })
          .sort((a, b) => a.step - b.step);
        latest = { ...latest, moneyMap: steps.length > 0 ? steps : DEFAULT_MONEY_MAP };
        readyFlags.moneyMap = true;
        emit();
      },
      handleSnapErr(`users/${uid}/moneyMapSteps`, OperationType.LIST)
    )
  );

  // 8. Covenants: Ownership
  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'covenants', 'ownership'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          latest = {
            ...latest,
            ownershipDeed: {
              grantorName: String(d.grantorName ?? ''),
              spouseOrWitness: String(d.spouseOrWitness ?? ''),
              date: String(d.date ?? ''),
              assets: Array.isArray(d.assets) ? d.assets : [],
              prayer: String(d.prayer ?? ''),
              signed: Boolean(d.signed),
              signedAt: String(d.signedAt ?? ''),
            },
          };
        }
        readyFlags.ownership = true;
        emit();
      },
      handleSnapErr(`users/${uid}/covenants/ownership`, OperationType.GET)
    )
  );

  // 9. Covenants: Pledge
  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'covenants', 'pledge'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          latest = {
            ...latest,
            stewardshipPledge: {
              pledgerName: String(d.pledgerName ?? ''),
              witnessName: String(d.witnessName ?? ''),
              date: String(d.date ?? ''),
              clauses: Array.isArray(d.clauses) ? d.clauses : [],
              customPledge: String(d.customPledge ?? ''),
              signed: Boolean(d.signed),
              signedAt: String(d.signedAt ?? ''),
            },
          };
        }
        readyFlags.pledge = true;
        emit();
      },
      handleSnapErr(`users/${uid}/covenants/pledge`, OperationType.GET)
    )
  );

  // 10. Verse Memos
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'verseMemos'), where('ownerId', '==', uid)),
      (snap) => {
        const memos: Record<string, VerseMemo> = {};
        for (const docSnap of snap.docs) {
          const d = docSnap.data();
          memos[docSnap.id] = {
            bookmarked: Boolean(d.bookmarked),
            note: String(d.note ?? ''),
          };
        }
        latest = { ...latest, verseMemos: memos };
        readyFlags.verseMemos = true;
        emit();
      },
      handleSnapErr(`users/${uid}/verseMemos`, OperationType.LIST)
    )
  );

  // 11. Standalone Card Usages (strictly excluded from main ledger totals)
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'cardUsages'), where('ownerId', '==', uid)),
      (snap) => {
        latest = {
          ...latest,
          cardUsages: snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              const safeDate = String(d.date ?? '');
              const safeMonth =
                typeof d.month === 'string' && MONTH_REGEX.test(d.month)
                  ? d.month
                  : safeDate.slice(0, 7);
              return {
                id: docSnap.id,
                month: safeMonth,
                date: safeDate,
                cardName: String(d.cardName ?? ''),
                cardType: d.cardType === '체크카드' ? '체크카드' : '신용카드',
                category: String(d.category ?? '월 청구 총액'),
                description: String(d.description ?? ''),
                amount: Number(d.amount ?? 0),
                memo: d.memo ? String(d.memo) : undefined,
              } as CardUsageEntry;
            })
            .sort((a, b) => b.date.localeCompare(a.date)),
        };
        readyFlags.cardUsages = true;
        emit();
      },
      handleSnapErr(`users/${uid}/cardUsages`, OperationType.LIST)
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

// --- Cloud Mutation Helpers ---

export async function cloudUpdateProfileSettings(
  uid: string,
  partial: Partial<Pick<StewardshipAppState, 'selectedMonth' | 'snowballExtraMonthly' | 'snowballMode'>>
) {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (partial.selectedMonth !== undefined) {
    payload.selectedMonth = sanitizeMonth(partial.selectedMonth);
  }
  if (partial.snowballExtraMonthly !== undefined) {
    payload.snowballExtraMonthly = clampNum(partial.snowballExtraMonthly, 0, 1000000000);
  }
  if (partial.snowballMode !== undefined) {
    payload.snowballMode = VALID_SNOWBALL_MODES.includes(partial.snowballMode)
      ? partial.snowballMode
      : 'snowball';
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudAddEntry(uid: string, entry: Omit<LedgerEntry, 'id'>) {
  const id = sanitizeId(`entry-${Date.now()}`, 'entry');
  const path = `users/${uid}/entries/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'entries', id), buildEntryCreatePayload(uid, { ...entry, id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudAddEntriesBatch(uid: string, entries: Omit<LedgerEntry, 'id'>[]) {
  if (entries.length === 0) return;
  const baseTs = Date.now();
  const path = `users/${uid}/entries`;
  try {
    const CHUNK_SIZE = 400;
    for (let start = 0; start < entries.length; start += CHUNK_SIZE) {
      const chunk = entries.slice(start, start + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((entry, offset) => {
        const idx = start + offset;
        const id = sanitizeId(`entry-${baseTs}-${idx}`, 'entry');
        batch.set(
          doc(db, 'users', uid, 'entries', id),
          buildEntryCreatePayload(uid, { ...entry, id })
        );
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateEntry(uid: string, entry: LedgerEntry) {
  const id = sanitizeId(entry.id, 'entry');
  const path = `users/${uid}/entries/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'entries', id), {
      date: sanitizeDate(entry.date),
      group: VALID_GROUPS.includes(entry.group) ? entry.group : 'living',
      accountId: sanitizeId(entry.accountId, 'acct'),
      description: clampRequiredStr(entry.description, 160, '내역'),
      amount: clampNum(entry.amount, 1, 100000000000),
      paymentMethod: VALID_PAYMENTS.includes(entry.paymentMethod) ? entry.paymentMethod : '체크카드',
      paymentMethodId: entry.paymentMethodId ? sanitizeId(entry.paymentMethodId, 'pm') : '',
      memo: clampStr(entry.memo, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteEntry(uid: string, entryId: string) {
  const path = `users/${uid}/entries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'entries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudAddAccount(
  uid: string,
  account: Omit<AccountCategory, 'id' | 'order'>,
  nextOrder: number
) {
  const id = sanitizeId(`acct-${Date.now()}`, 'acct');
  const path = `users/${uid}/accounts/${id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'accounts', id),
      buildAccountCreatePayload(uid, { ...account, id, order: nextOrder })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateAccount(uid: string, account: AccountCategory) {
  const path = `users/${uid}/accounts/${account.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'accounts', account.id), {
      group: VALID_GROUPS.includes(account.group) ? account.group : 'living',
      name: clampRequiredStr(account.name, 60, '계정과목'),
      description: clampStr(account.description, 200),
      isDefault: Boolean(account.isDefault),
      isActive: Boolean(account.isActive),
      order: clampNum(account.order, 0, 10000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteAccountCascade(
  uid: string,
  accountId: string,
  currentState: StewardshipAppState
) {
  const path = `users/${uid}/accounts/${accountId}`;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'accounts', accountId));

  for (const e of currentState.entries) {
    if (e.accountId === accountId) {
      batch.delete(doc(db, 'users', uid, 'entries', e.id));
    }
  }
  for (const adj of currentState.adjustments) {
    if (adj.accountId === accountId) {
      batch.delete(doc(db, 'users', uid, 'adjustments', adj.id));
    }
  }
  for (const [month, alloc] of Object.entries(currentState.budgets)) {
    if (accountId in alloc) {
      const nextAlloc = { ...alloc };
      delete nextAlloc[accountId];
      batch.update(doc(db, 'users', uid, 'budgets', month), {
        allocations: sanitizeAllocations(nextAlloc),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudAddPaymentMethod(
  uid: string,
  item: Omit<PaymentMethodItem, 'id' | 'order'>,
  nextOrder: number
) {
  const id = sanitizeId(`pm-${Date.now()}`, 'pm');
  const path = `users/${uid}/paymentMethods/${id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'paymentMethods', id),
      buildPaymentMethodCreatePayload(uid, { ...item, id, order: nextOrder })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdatePaymentMethod(uid: string, item: PaymentMethodItem) {
  const id = sanitizeId(item.id, 'pm');
  const path = `users/${uid}/paymentMethods/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'paymentMethods', id), {
      group: VALID_PAYMENTS.includes(item.group) ? item.group : '체크카드',
      name: clampRequiredStr(item.name, 60, '결제수단'),
      description: clampStr(item.description, 200),
      isDefault: Boolean(item.isDefault),
      isActive: Boolean(item.isActive),
      order: clampNum(item.order, 0, 10000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeletePaymentMethod(
  uid: string,
  paymentMethodId: string,
  currentState: StewardshipAppState
) {
  const safePmId = sanitizeId(paymentMethodId, 'pm');
  const path = `users/${uid}/paymentMethods/${safePmId}`;

  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
    (b) => b.delete(doc(db, 'users', uid, 'paymentMethods', safePmId)),
  ];

  for (const e of currentState.entries) {
    if (e.paymentMethodId === safePmId) {
      ops.push((b) =>
        b.update(doc(db, 'users', uid, 'entries', sanitizeId(e.id, 'entry')), {
          paymentMethodId: '',
          updatedAt: serverTimestamp(),
        })
      );
    }
  }

  try {
    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const apply of chunk) apply(batch);
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudUpsertBudgetMonth(
  uid: string,
  month: string,
  allocations: Record<string, number>
) {
  const monthId = sanitizeMonth(month);
  const path = `users/${uid}/budgets/${monthId}`;
  const ref = doc(db, 'users', uid, 'budgets', monthId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        allocations: sanitizeAllocations(allocations),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        month: monthId,
        allocations: sanitizeAllocations(allocations),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudAddAdjustment(uid: string, item: Omit<BudgetAdjustmentItem, 'id'>) {
  const id = sanitizeId(`adj-${Date.now()}`, 'adj');
  const path = `users/${uid}/adjustments/${id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'adjustments', id),
      buildAdjustmentCreatePayload(uid, { ...item, id })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudToggleAdjustmentApply(
  uid: string,
  adj: BudgetAdjustmentItem,
  nextApplied: boolean,
  nextMonthAllocations: Record<string, number>
) {
  const path = `users/${uid}/adjustments/${adj.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'adjustments', adj.id), {
      applied: nextApplied,
      updatedAt: serverTimestamp(),
    });
    await cloudUpsertBudgetMonth(uid, adj.month, nextMonthAllocations);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteAdjustment(uid: string, id: string) {
  const path = `users/${uid}/adjustments/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'adjustments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudAddDebt(uid: string, debt: Omit<DebtItem, 'id'>) {
  const id = sanitizeId(`debt-${Date.now()}`, 'debt');
  const path = `users/${uid}/debts/${id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'debts', id),
      buildDebtCreatePayload(uid, { ...debt, id })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateDebt(uid: string, debt: DebtItem) {
  const path = `users/${uid}/debts/${debt.id}`;
  const policy: RepaymentPolicy = VALID_REPAYMENT_POLICIES.includes(
    debt.repaymentPolicy ?? 'monthly'
  )
    ? (debt.repaymentPolicy ?? 'monthly')
    : 'monthly';
  try {
    await updateDoc(doc(db, 'users', uid, 'debts', debt.id), {
      creditor: clampRequiredStr(debt.creditor, 80, '채권자'),
      debtType: clampStr(debt.debtType, 60),
      repaymentPolicy: policy,
      balance: clampNum(debt.balance, 0, 100000000000),
      monthlyPayment:
        policy === 'whenever'
          ? 0
          : policy === 'interest_only'
          ? clampNum(debt.monthlyPayment, 0, 10000000000)
          : clampNum(debt.monthlyPayment, 1, 10000000000),
      interestRate: clampNum(debt.interestRate, 0, 100),
      customPriority: clampNum(debt.customPriority, 1, 1000),
      dueDate: sanitizeOptionalDate(debt.dueDate),
      memo: clampStr(debt.memo, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteDebt(uid: string, id: string) {
  const path = `users/${uid}/debts/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'debts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudRecordDebtPayment(
  uid: string,
  debt: DebtItem,
  payAmount: number,
  selectedMonth: string,
  options?: { interestOnly?: boolean; recordInLedger?: boolean }
) {
  const now = new Date();
  const currentYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const todayInMonth =
    selectedMonth === currentYM
      ? `${currentYM}-${String(now.getDate()).padStart(2, '0')}`
      : `${selectedMonth}-24`;

  if (options?.interestOnly) {
    const interestPaid = clampNum(payAmount, 1, 10000000000);
    await cloudAddEntry(uid, {
      date: sanitizeDate(todayInMonth),
      group: 'debt',
      accountId: 'debt-minimum',
      description: `${debt.creditor} 월 이자 납부`,
      amount: interestPaid,
      paymentMethod: '자동이체',
      memo: `원금 ${debt.balance.toLocaleString('ko-KR')}원 유지 · 이자만 납부`,
    });
    return;
  }

  const newBalance = Math.max(0, debt.balance - payAmount);
  const actualPaid = Math.min(debt.balance, payAmount);
  const path = `users/${uid}/debts/${debt.id}`;
  const isAdHoc = debt.repaymentPolicy === 'whenever';
  const isInterestOnlyDebt = debt.repaymentPolicy === 'interest_only';
  const shouldRecordInLedger = options?.recordInLedger !== false;

  try {
    await updateDoc(doc(db, 'users', uid, 'debts', debt.id), {
      balance: clampNum(newBalance, 0, 100000000000),
      updatedAt: serverTimestamp(),
    });
    if (shouldRecordInLedger && actualPaid > 0) {
      await cloudAddEntry(uid, {
        date: sanitizeDate(todayInMonth),
        group: 'debt',
        accountId: 'debt-snowball',
        description: isAdHoc
          ? `${debt.creditor} 수시 상환 반영`
          : isInterestOnlyDebt
          ? `${debt.creditor} 원금 상환 반영`
          : `${debt.creditor} 부채 상환 반영`,
        amount: actualPaid,
        paymentMethod: '계좌이체',
        memo:
          newBalance === 0
            ? '전액 완납'
            : `잔액 ${newBalance.toLocaleString('ko-KR')}원 남음`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudAddDebtRepaymentFromLedger(
  uid: string,
  entry: Omit<LedgerEntry, 'id'>,
  debt: DebtItem
) {
  const newBalance = Math.max(0, debt.balance - entry.amount);
  const path = `users/${uid}/debts/${debt.id}`;
  try {
    await cloudAddEntry(uid, entry);
    await updateDoc(doc(db, 'users', uid, 'debts', debt.id), {
      balance: clampNum(newBalance, 0, 100000000000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudSaveMoneyMap(uid: string, destinations: MoneyMapDestination[]) {
  for (const dest of destinations) {
    const stepId = `step-${clampNum(dest.step, 1, 10)}`;
    const path = `users/${uid}/moneyMapSteps/${stepId}`;
    const ref = doc(db, 'users', uid, 'moneyMapSteps', stepId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const built = buildMoneyMapCreatePayload(uid, dest);
        await updateDoc(ref, {
          title: built.title,
          subtitle: built.subtitle,
          scriptureRef: built.scriptureRef,
          notes: built.notes,
          milestones: built.milestones,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, buildMoneyMapCreatePayload(uid, dest));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function cloudSaveOwnershipDeed(uid: string, deed: OwnershipDeedState) {
  const path = `users/${uid}/covenants/ownership`;
  const ref = doc(db, 'users', uid, 'covenants', 'ownership');
  try {
    const snap = await getDoc(ref);
    const built = buildOwnershipCreatePayload(uid, deed);
    if (snap.exists()) {
      await updateDoc(ref, {
        grantorName: built.grantorName,
        spouseOrWitness: built.spouseOrWitness,
        date: built.date,
        assets: built.assets,
        prayer: built.prayer,
        signed: built.signed,
        signedAt: built.signedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, built);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudSaveStewardshipPledge(uid: string, pledge: StewardshipPledgeState) {
  const path = `users/${uid}/covenants/pledge`;
  const ref = doc(db, 'users', uid, 'covenants', 'pledge');
  try {
    const snap = await getDoc(ref);
    const built = buildPledgeCreatePayload(uid, pledge);
    if (snap.exists()) {
      await updateDoc(ref, {
        pledgerName: built.pledgerName,
        witnessName: built.witnessName,
        date: built.date,
        clauses: built.clauses,
        customPledge: built.customPledge,
        signed: built.signed,
        signedAt: built.signedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, built);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudSaveVerseMemo(uid: string, verseKey: string, memo: VerseMemo) {
  const verseId = sanitizeId(verseKey, 'v');
  const path = `users/${uid}/verseMemos/${verseId}`;
  const ref = doc(db, 'users', uid, 'verseMemos', verseId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        bookmarked: Boolean(memo.bookmarked),
        note: clampStr(memo.note, 1000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        verseId,
        bookmarked: Boolean(memo.bookmarked),
        note: clampStr(memo.note, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudAddCardUsage(uid: string, item: Omit<CardUsageEntry, 'id'>) {
  const id = sanitizeId(`card-${Date.now()}`, 'card');
  const path = `users/${uid}/cardUsages/${id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'cardUsages', id),
      buildCardUsageCreatePayload(uid, { ...item, id })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateCardUsage(uid: string, item: CardUsageEntry) {
  const id = sanitizeId(item.id, 'card');
  const path = `users/${uid}/cardUsages/${id}`;
  const safeDate = sanitizeDate(item.date);
  const safeMonth = MONTH_REGEX.test(item.month) ? item.month : safeDate.slice(0, 7);
  try {
    await updateDoc(doc(db, 'users', uid, 'cardUsages', id), {
      month: safeMonth,
      date: safeDate,
      cardName: clampRequiredStr(item.cardName, 60, '카드'),
      cardType: VALID_CARD_TYPES.includes(item.cardType) ? item.cardType : '신용카드',
      category: clampRequiredStr(item.category, 40, '월 청구 총액'),
      description: clampRequiredStr(item.description, 160, '카드 사용'),
      amount: clampNum(item.amount, 1, 100000000000),
      memo: clampStr(item.memo, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteCardUsage(uid: string, id: string) {
  const path = `users/${uid}/cardUsages/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cardUsages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudReplaceAllUserData(uid: string, nextState: StewardshipAppState) {
  const subcollections = [
    'accounts',
    'paymentMethods',
    'entries',
    'budgets',
    'adjustments',
    'debts',
    'cardUsages',
    'moneyMapSteps',
    'verseMemos',
  ];

  // Delete all existing subcollection docs
  const refsToDelete: ReturnType<typeof doc>[] = [];
  for (const sub of subcollections) {
    const colPath = `users/${uid}/${sub}`;
    try {
      const snap = await getDocs(
        query(collection(db, 'users', uid, sub), where('ownerId', '==', uid))
      );
      for (const d of snap.docs) {
        refsToDelete.push(d.ref);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  }

  for (const covId of ['ownership', 'pledge']) {
    const ref = doc(db, 'users', uid, 'covenants', covId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) refsToDelete.push(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}/covenants/${covId}`);
    }
  }

  for (let i = 0; i < refsToDelete.length; i += 400) {
    const chunk = refsToDelete.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const r of chunk) batch.delete(r);
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
    }
  }

  // Update profile preferences
  await cloudUpdateProfileSettings(uid, {
    selectedMonth: nextState.selectedMonth,
    snowballExtraMonthly: nextState.snowballExtraMonthly,
    snowballMode: nextState.snowballMode,
  });

  // Re-seed all subcollections cleanly
  await seedSubcollectionsFromState(uid, nextState);
}

// --- Admin User Management Helpers ---

export async function cloudFetchManagedUsers(): Promise<ManagedUserRecord[]> {
  let usersSnap;
  let adminsSnap;
  try {
    [usersSnap, adminsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'admins'), limit(200))),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  const grantedAdminIds = new Set<string>(adminsSnap.docs.map((d) => d.id));

  return usersSnap.docs
    .map((docSnap) => {
      const d = docSnap.data();
      const uid = String(d.uid ?? docSnap.id);
      const email = String(d.email ?? '');
      const authProvider: UserAuthProvider =
        d.authProvider === 'google' || d.authProvider === 'password'
          ? d.authProvider
          : String(d.photoURL ?? '').includes('googleusercontent.com')
            ? 'google'
            : 'password';
      const status: UserAccountStatus = d.status === 'suspended' ? 'suspended' : 'active';
      const isGrantedAdmin = grantedAdminIds.has(uid);
      const isEffectiveAdmin =
        authProvider === 'google' ||
        email.trim().toLowerCase() === 'urimdesign7@gmail.com' ||
        isGrantedAdmin;

      return {
        uid,
        displayName: String(d.displayName ?? ''),
        email,
        photoURL: String(d.photoURL ?? ''),
        authProvider,
        status,
        adminMemo: String(d.adminMemo ?? ''),
        joinedDate: d.joinedDate ? sanitizeOptionalDate(String(d.joinedDate)) : '',
        selectedMonth: sanitizeMonth(d.selectedMonth),
        isGrantedAdmin,
        isEffectiveAdmin,
        createdAt: toIsoTimestamp(d.createdAt),
        lastLoginAt: toIsoTimestamp(d.lastLoginAt),
        updatedAt: toIsoTimestamp(d.updatedAt),
      } as ManagedUserRecord;
    })
    .sort((a, b) => {
      const aTime = a.lastLoginAt || a.updatedAt || a.createdAt || '';
      const bTime = b.lastLoginAt || b.updatedAt || b.createdAt || '';
      return bTime.localeCompare(aTime);
    });
}

export async function cloudAdminUpdateUser(
  targetUid: string,
  updates: {
    displayName?: string;
    status?: UserAccountStatus;
    adminMemo?: string;
    joinedDate?: string;
  }
): Promise<void> {
  const safeUid = sanitizeId(targetUid, 'user');
  const path = `users/${safeUid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.displayName !== undefined) {
    payload.displayName = clampStr(updates.displayName, 120);
  }
  if (updates.status !== undefined) {
    payload.status = updates.status === 'suspended' ? 'suspended' : 'active';
  }
  if (updates.adminMemo !== undefined) {
    payload.adminMemo = clampStr(updates.adminMemo, 300);
  }
  if (updates.joinedDate !== undefined) {
    payload.joinedDate = sanitizeOptionalDate(updates.joinedDate.trim());
  }
  try {
    await updateDoc(doc(db, 'users', safeUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudAdminSetAdminGrant(
  targetUser: { uid: string; email: string; displayName: string },
  grantedByUid: string,
  grant: boolean
): Promise<void> {
  const safeUid = sanitizeId(targetUser.uid, 'user');
  const path = `admins/${safeUid}`;
  try {
    if (grant) {
      await setDoc(doc(db, 'admins', safeUid), {
        uid: safeUid,
        email: clampStr(targetUser.email, 200),
        displayName: clampStr(targetUser.displayName, 120),
        grantedBy: sanitizeId(grantedByUid, 'admin'),
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'admins', safeUid));
    }
  } catch (error) {
    handleFirestoreError(error, grant ? OperationType.CREATE : OperationType.DELETE, path);
  }
}

export async function cloudAdminDeleteUserProfile(targetUid: string): Promise<void> {
  const safeUid = sanitizeId(targetUid, 'user');
  const path = `users/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid));
    // Also clean up any admin grant document if it exists
    const adminRef = doc(db, 'admins', safeUid);
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      await deleteDoc(adminRef);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Trial Feedback Helpers (recipient: urimdesign7@gmail.com) ---

export const FEEDBACK_RECIPIENT_EMAIL = 'urimdesign7@gmail.com';

export async function cloudSubmitFeedback(params: {
  uid: string;
  senderName: string;
  senderEmail: string;
  message: string;
}): Promise<string> {
  const safeUid = sanitizeId(params.uid, 'user');
  const trimmedMsg = clampStr(params.message, 1500);
  if (!trimmedMsg) {
    throw new Error('피드백 내용을 입력해 주세요.');
  }
  const feedbackId = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `feedbacks/${feedbackId}`;
  try {
    await setDoc(doc(db, 'feedbacks', feedbackId), {
      ownerId: safeUid,
      senderName: clampStr(params.senderName, 120),
      senderEmail: clampStr(params.senderEmail, 200),
      recipientEmail: FEEDBACK_RECIPIENT_EMAIL,
      message: trimmedMsg,
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return feedbackId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudFetchFeedbacks(): Promise<UserFeedbackRecord[]> {
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'feedbacks'), limit(200)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'feedbacks');
  }

  return snap.docs
    .map((docSnap) => {
      const d = docSnap.data();
      const status: UserFeedbackStatus = d.status === 'reviewed' ? 'reviewed' : 'new';
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId ?? ''),
        senderName: String(d.senderName ?? ''),
        senderEmail: String(d.senderEmail ?? ''),
        recipientEmail: String(d.recipientEmail ?? FEEDBACK_RECIPIENT_EMAIL),
        message: String(d.message ?? ''),
        status,
        createdAt: toIsoTimestamp(d.createdAt),
        updatedAt: toIsoTimestamp(d.updatedAt),
      } as UserFeedbackRecord;
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function cloudAdminUpdateFeedbackStatus(
  feedbackId: string,
  status: UserFeedbackStatus
): Promise<void> {
  const safeId = sanitizeId(feedbackId, 'fb');
  const path = `feedbacks/${safeId}`;
  try {
    await updateDoc(doc(db, 'feedbacks', safeId), {
      status: status === 'reviewed' ? 'reviewed' : 'new',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudAdminDeleteFeedback(feedbackId: string): Promise<void> {
  const safeId = sanitizeId(feedbackId, 'fb');
  const path = `feedbacks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'feedbacks', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

