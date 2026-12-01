/**
 * Phase 0 Payload-First Security TDD Test Specification
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected (PERMISSION_DENIED)
 * when executed against the Firestore Rules Emulator with firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: { uid: string; email: string; email_verified: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-Tenant PII Read',
    actor: { uid: 'userB', email: 'b@example.com', email_verified: true },
    operation: 'get',
    path: 'users/userA',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant Subcollection List Scraping',
    actor: { uid: 'userB', email: 'b@example.com', email_verified: true },
    operation: 'list',
    path: 'users/userA/entries',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Create',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'users/userA/entries/entry-1',
    payload: {
      ownerId: 'userB',
      date: '2026-12-01',
      group: 'living',
      accountId: 'liv-food',
      description: 'Spoofed owner',
      amount: 10000,
      paymentMethod: '체크카드',
      memo: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Profile Create',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'users/userA',
    payload: {
      uid: 'userA',
      displayName: 'Steward',
      email: 'a@example.com',
      photoURL: '',
      selectedMonth: '2026-12',
      snowballExtraMonthly: 0,
      snowballMode: 'snowball',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified Email Write Attempt',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: false },
    operation: 'create',
    path: 'users/userA/debts/debt-1',
    payload: {
      ownerId: 'userA',
      creditor: 'Bank',
      debtType: 'Loan',
      balance: 1000000,
      monthlyPayment: 100000,
      interestRate: 4.5,
      customPriority: 1,
      memo: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphan Subcollection Write Without Parent User Doc',
    actor: { uid: 'orphanUser', email: 'o@example.com', email_verified: true },
    operation: 'create',
    path: 'users/orphanUser/entries/entry-1',
    payload: {
      ownerId: 'orphanUser',
      date: '2026-12-01',
      group: 'living',
      accountId: 'liv-food',
      description: 'Orphan write',
      amount: 5000,
      paymentMethod: '현금',
      memo: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID Poisoning via Oversized/Invalid Document ID',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: `users/userA/entries/${'x'.repeat(150)}`,
    payload: {
      ownerId: 'userA',
      date: '2026-12-01',
      group: 'living',
      accountId: 'liv-food',
      description: 'Poison ID',
      amount: 5000,
      paymentMethod: '현금',
      memo: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable Field Tampering (createdAt)',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'users/userA/entries/entry-1',
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery on Create',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'users/userA/debts/debt-2',
    payload: {
      ownerId: 'userA',
      creditor: 'Bank',
      debtType: 'Loan',
      balance: 1000000,
      monthlyPayment: 100000,
      interestRate: 4.5,
      customPriority: 1,
      memo: '',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value Poisoning on Whitelisted Update Field',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'users/userA/entries/entry-1',
    payload: {
      amount: -999999,
      description: 'A'.repeat(400),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded Array Exhaustion on Ownership Deed',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'users/userA/covenants/ownership',
    payload: {
      assets: Array.from({ length: 60 }, (_, i) => ({
        id: `a-${i}`,
        category: 'cat',
        itemName: 'item',
        estimatedNote: 'note',
      })),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Invalid Enum Injection on Account Category',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'users/userA/accounts/acct-bad',
    payload: {
      ownerId: 'userA',
      group: 'invalid_group',
      name: 'Bad',
      description: 'Bad',
      isDefault: false,
      isActive: true,
      order: 1,
    },
    expected: 'PERMISSION_DENIED',
  },
];
