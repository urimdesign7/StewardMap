export type MajorGroupKey =
  | 'income'
  | 'giving'
  | 'tax'
  | 'savings'
  | 'debt'
  | 'living';

export type PaymentMethod = '계좌이체' | '체크카드' | '현금' | '자동이체' | '신용카드';

export type TabKey =
  | 'dashboard'
  | 'moneymap'
  | 'ledger'
  | 'budget'
  | 'debt'
  | 'cards'
  | 'ownership'
  | 'pledge'
  | 'badges'
  | 'scripture'
  | 'users';

export interface AccountCategory {
  id: string;
  group: MajorGroupKey;
  name: string;
  description: string;
  isDefault: boolean;
  isActive: boolean;
  order: number;
}

export interface PaymentMethodItem {
  id: string;
  group: PaymentMethod;
  name: string;
  description: string;
  isDefault: boolean;
  isActive: boolean;
  order: number;
}

export interface LedgerEntry {
  id: string;
  date: string; // YYYY-MM-DD
  group: MajorGroupKey;
  accountId: string;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentMethodId?: string;
  memo?: string;
}

export interface BudgetAdjustmentItem {
  id: string;
  month: string; // YYYY-MM
  accountId: string;
  currentAmount: number;
  targetAmount: number;
  actionPlan: string;
  priority: '높음' | '보통' | '낮음';
  applied: boolean;
}

export type RepaymentPolicy = 'monthly' | 'interest_only' | 'whenever';

export interface DebtItem {
  id: string;
  creditor: string; // 채권자
  debtType: string; // 대출/부채 종류
  repaymentPolicy?: RepaymentPolicy; // 상환 정책: 매월 원리금 | 매월 이자만 | 수시 상환
  balance: number; // 대출잔액
  monthlyPayment: number; // 월상환액 (이자만 납부 시 월 납부 이자, 수시 상환 시 0)
  interestRate: number; // 연 이자율 (%)
  customPriority: number; // 사용자 지정 순위
  dueDate?: string; // 약정 상환 기한 / 만기일 (YYYY-MM-DD)
  memo?: string;
}

export interface MoneyMapMilestone {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  autoRule?: 'deed_signed' | 'pledge_signed' | 'ledger_30_days' | 'budget_created' | 'no_debt';
}

export interface MoneyMapDestination {
  step: number;
  title: string;
  subtitle: string;
  scriptureRef: string;
  notes: string;
  milestones: MoneyMapMilestone[];
}

export interface OwnershipAsset {
  id: string;
  category: string;
  itemName: string;
  estimatedNote: string;
}

export interface OwnershipDeedState {
  grantorName: string;
  spouseOrWitness: string;
  date: string;
  assets: OwnershipAsset[];
  prayer: string;
  signed: boolean;
  signedAt: string;
}

export interface PledgeClause {
  id: string;
  title: string;
  body: string;
  checked: boolean;
}

export interface StewardshipPledgeState {
  pledgerName: string;
  witnessName: string;
  date: string;
  clauses: PledgeClause[];
  customPledge: string;
  signed: boolean;
  signedAt: string;
}

export type VerseTopic =
  | '전체'
  | '소유권과 청지기'
  | '드림과 나눔'
  | '부채와 보증'
  | '예산과 근면'
  | '자족과 우선순위';

export interface BibleVerse {
  id: string;
  reference: string;
  topic: Exclude<VerseTopic, '전체'>;
  text: string;
  principle: string;
}

export interface VerseMemo {
  bookmarked: boolean;
  note: string;
}

export type CardType = '신용카드' | '체크카드';

export interface CardUsageEntry {
  id: string;
  month: string; // YYYY-MM (집계 기준 월)
  date: string; // YYYY-MM-DD (사용일 또는 결제일)
  cardName: string; // 카드명 (예: 국민카드, 신한카드)
  cardType: CardType; // 신용카드 | 체크카드
  category: string; // 사용 구분 (예: 월 청구 총액, 식비/외식 등)
  description: string; // 내용/적요
  amount: number; // 사용 금액 (원)
  memo?: string;
}

export interface StewardshipAppState {
  selectedMonth: string; // YYYY-MM
  accounts: AccountCategory[];
  paymentMethods: PaymentMethodItem[];
  entries: LedgerEntry[];
  // budgets[YYYY-MM][accountId] = planned amount
  budgets: Record<string, Record<string, number>>;
  adjustments: BudgetAdjustmentItem[];
  debts: DebtItem[];
  cardUsages: CardUsageEntry[];
  snowballExtraMonthly: number;
  snowballMode: 'snowball' | 'avalanche' | 'manual';
  moneyMap: MoneyMapDestination[];
  ownershipDeed: OwnershipDeedState;
  stewardshipPledge: StewardshipPledgeState;
  verseMemos: Record<string, VerseMemo>;
}

export type UserAccountStatus = 'active' | 'suspended';
export type UserAuthProvider = 'google' | 'password';

export interface ManagedUserRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  authProvider: UserAuthProvider;
  status: UserAccountStatus;
  adminMemo: string;
  joinedDate: string;
  selectedMonth: string;
  isGrantedAdmin: boolean;
  isEffectiveAdmin: boolean;
  createdAt: string | null;
  lastLoginAt: string | null;
  updatedAt: string | null;
}

export type UserFeedbackStatus = 'new' | 'reviewed';

export interface UserFeedbackRecord {
  id: string;
  ownerId: string;
  senderName: string;
  senderEmail: string;
  recipientEmail: string;
  message: string;
  status: UserFeedbackStatus;
  createdAt: string | null;
  updatedAt: string | null;
}

