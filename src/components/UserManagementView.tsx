import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MessageSquareText,
  Pencil,
  RefreshCw,
  Search,
  Shield,
  ShieldOff,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  cloudAdminDeleteFeedback,
  cloudAdminDeleteUserProfile,
  cloudAdminSetAdminGrant,
  cloudAdminUpdateFeedbackStatus,
  cloudAdminUpdateUser,
  cloudFetchFeedbacks,
  cloudFetchManagedUsers,
} from '../services/stewardshipFirestore';
import { ManagedUserRecord, UserFeedbackRecord } from '../types/stewardship';

type UserFilter = 'all' | 'admin' | 'member' | 'suspended';
type AdminSubTab = 'users' | 'feedbacks';

interface UserManagementViewProps {
  currentUserUid: string;
  onNotify: (message: string) => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

function formatDateOnly(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({
  currentUserUid,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<AdminSubTab>('users');
  const [users, setUsers] = useState<ManagedUserRecord[]>([]);
  const [feedbacks, setFeedbacks] = useState<UserFeedbackRecord[]>([]);
  const [busyFeedbackId, setBusyFeedbackId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [lastDeletedAuthHint, setLastDeletedAuthHint] = useState<{
    email: string;
    displayName: string;
  } | null>(null);

  // Edit modal state
  const [editingUser, setEditingUser] = useState<ManagedUserRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editJoinedDate, setEditJoinedDate] = useState('');
  const [editMemo, setEditMemo] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [list, feedbackList] = await Promise.all([
        cloudFetchManagedUsers(),
        cloudFetchFeedbacks().catch(() => [] as UserFeedbackRecord[]),
      ]);
      setUsers(list);
      setFeedbacks(feedbackList);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? '사용자 목록을 불러오지 못했습니다. 관리자 권한 및 네트워크 상태를 확인해 주세요.'
          : '사용자 목록을 불러오는 중 오류가 발생했습니다.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.status === 'active').length;
    const admins = users.filter((u) => u.isEffectiveAdmin).length;
    const suspended = users.filter((u) => u.status === 'suspended').length;
    const newFeedbacks = feedbacks.filter((f) => f.status === 'new').length;
    return { total, active, admins, suspended, newFeedbacks };
  }, [users, feedbacks]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'admin' && !u.isEffectiveAdmin) return false;
      if (filter === 'member' && u.isEffectiveAdmin) return false;
      if (filter === 'suspended' && u.status !== 'suspended') return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.adminMemo.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, filter, searchQuery]);

  const openEditModal = (target: ManagedUserRecord) => {
    const defaultJoined = formatDateOnly(target.createdAt);
    setEditingUser(target);
    setEditName(target.displayName);
    setEditJoinedDate(target.joinedDate || (defaultJoined === '-' ? '' : defaultJoined));
    setEditMemo(target.adminMemo);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setIsSavingEdit(true);
    const nextJoinedDate = editJoinedDate.trim();
    try {
      await cloudAdminUpdateUser(editingUser.uid, {
        displayName: editName.trim(),
        joinedDate: nextJoinedDate,
        adminMemo: editMemo.trim(),
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === editingUser.uid
            ? {
                ...u,
                displayName: editName.trim(),
                joinedDate: nextJoinedDate,
                adminMemo: editMemo.trim(),
              }
            : u
        )
      );
      setEditingUser(null);
      onNotify('사용자 정보를 수정했습니다.');
    } catch {
      setErrorMsg('사용자 정보를 저장하는 중 오류가 발생했습니다.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleToggleStatus = async (target: ManagedUserRecord) => {
    if (target.uid === currentUserUid) return;
    const nextStatus = target.status === 'suspended' ? 'active' : 'suspended';
    setBusyUid(target.uid);
    setErrorMsg(null);
    try {
      await cloudAdminUpdateUser(target.uid, { status: nextStatus });
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, status: nextStatus } : u))
      );
      onNotify(
        nextStatus === 'suspended'
          ? `${target.displayName || target.email} 계정을 이용 중지 처리했습니다.`
          : `${target.displayName || target.email} 계정을 다시 활성화했습니다.`
      );
    } catch {
      setErrorMsg('계정 상태를 변경하는 중 오류가 발생했습니다.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleAdminGrant = async (target: ManagedUserRecord) => {
    if (target.uid === currentUserUid) return;
    const nextGrant = !target.isGrantedAdmin;
    setBusyUid(target.uid);
    setErrorMsg(null);
    try {
      await cloudAdminSetAdminGrant(
        {
          uid: target.uid,
          email: target.email,
          displayName: target.displayName,
        },
        currentUserUid,
        nextGrant
      );
      setUsers((prev) =>
        prev.map((u) => {
          if (u.uid !== target.uid) return u;
          const isEffectiveAdmin =
            u.authProvider === 'google' ||
            u.email.trim().toLowerCase() === 'urimdesign7@gmail.com' ||
            nextGrant;
          return {
            ...u,
            isGrantedAdmin: nextGrant,
            isEffectiveAdmin,
          };
        })
      );
      onNotify(
        nextGrant
          ? `${target.displayName || target.email}님에게 관리자 권한을 부여했습니다.`
          : `${target.displayName || target.email}님의 관리자 권한을 해제했습니다.`
      );
    } catch {
      setErrorMsg('관리자 권한 변경 중 오류가 발생했습니다.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteProfile = async (target: ManagedUserRecord) => {
    if (target.uid === currentUserUid) return;
    setBusyUid(target.uid);
    setErrorMsg(null);
    try {
      await cloudAdminDeleteUserProfile(target.uid);
      setUsers((prev) => prev.filter((u) => u.uid !== target.uid));
      setConfirmDeleteUid(null);
      if (target.email) {
        setLastDeletedAuthHint({
          email: target.email,
          displayName: target.displayName || target.email,
        });
      }
      onNotify(`${target.displayName || target.email} 프로필 기록을 삭제했습니다.`);
    } catch {
      setErrorMsg('사용자 프로필을 삭제하는 중 오류가 발생했습니다.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleFeedbackStatus = async (item: UserFeedbackRecord) => {
    const nextStatus = item.status === 'reviewed' ? 'new' : 'reviewed';
    setBusyFeedbackId(item.id);
    setErrorMsg(null);
    try {
      await cloudAdminUpdateFeedbackStatus(item.id, nextStatus);
      setFeedbacks((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, status: nextStatus } : f))
      );
      onNotify(
        nextStatus === 'reviewed' ? '피드백을 확인 완료 처리했습니다.' : '피드백을 미확인 상태로 변경했습니다.'
      );
    } catch {
      setErrorMsg('피드백 상태를 변경하는 중 오류가 발생했습니다.');
    } finally {
      setBusyFeedbackId(null);
    }
  };

  const handleDeleteFeedback = async (item: UserFeedbackRecord) => {
    setBusyFeedbackId(item.id);
    setErrorMsg(null);
    try {
      await cloudAdminDeleteFeedback(item.id);
      setFeedbacks((prev) => prev.filter((f) => f.id !== item.id));
      onNotify('피드백을 삭제했습니다.');
    } catch {
      setErrorMsg('피드백을 삭제하는 중 오류가 발생했습니다.');
    } finally {
      setBusyFeedbackId(null);
    }
  };

  const firebaseAuthConsoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/users`;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-emerald-700 tracking-wide">관리자 전용</p>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight text-balance">
            사용자 관리
          </h2>
          <p className="text-sm text-slate-600">
            가입된 전체 사용자의 접속 현황, 관리자 권한, 계정 활성화 상태 및 관리 메모를
            확인하고 제어합니다.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>새로고침</span>
          </button>

          <a
            href={firebaseAuthConsoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Firebase 콘솔 계정</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* 4-Column Summary Strip (Single Elevation, Clean Hairline Dividers) */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">전체 등록 사용자</p>
          <p className="text-2xl font-bold font-mono-num text-slate-900">
            {stats.total.toLocaleString('ko-KR')}
            <span className="text-xs font-normal text-slate-500 ml-1">명</span>
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">활성 계정</p>
          <p className="text-2xl font-bold font-mono-num text-emerald-700">
            {stats.active.toLocaleString('ko-KR')}
            <span className="text-xs font-normal text-slate-500 ml-1">명</span>
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">관리자 계정</p>
          <p className="text-2xl font-bold font-mono-num text-slate-900">
            {stats.admins.toLocaleString('ko-KR')}
            <span className="text-xs font-normal text-slate-500 ml-1">명</span>
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">이용 중지</p>
          <p
            className={`text-2xl font-bold font-mono-num ${
              stats.suspended > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {stats.suspended.toLocaleString('ko-KR')}
            <span className="text-xs font-normal text-slate-500 ml-1">명</span>
          </p>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl px-4 py-3 flex items-center justify-between gap-3"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={loadUsers}
            className="text-xs font-semibold text-red-900 underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            다시 시도
          </button>
        </div>
      )}

      {lastDeletedAuthHint && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-200 text-amber-950 text-xs rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5 leading-relaxed">
            <p className="font-semibold text-amber-900">
              {lastDeletedAuthHint.displayName}의 앱 프로필이 삭제되었습니다.
            </p>
            <p className="text-amber-900/90">
              동일 이메일(
              <span className="font-mono-num font-semibold">{lastDeletedAuthHint.email}</span>)로
              재가입하거나 로그인을 완전히 차단하려면 Firebase 콘솔에서도 인증 계정을 삭제해
              주세요.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(lastDeletedAuthHint.email)
                  .then(() => onNotify('이메일 주소를 복사했습니다.'))
                  .catch(() => onNotify('이메일 복사에 실패했습니다.'));
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-amber-300 text-amber-900 rounded-md hover:bg-amber-100/70 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>이메일 복사</span>
            </button>
            <a
              href={firebaseAuthConsoleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <span>콘솔에서 삭제</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setLastDeletedAuthHint(null)}
              aria-label="안내 닫기"
              className="p-1 text-amber-700 hover:text-amber-950 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Section Switcher: Users vs Feedback Inbox */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setSubTab('users')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer ${
            subTab === 'users'
              ? 'border-emerald-700 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>사용자 목록</span>
          <span className="text-xs font-mono-num text-slate-400">{stats.total}</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('feedbacks')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer ${
            subTab === 'feedbacks'
              ? 'border-emerald-700 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <MessageSquareText className="w-4 h-4" />
          <span>피드백 수신함</span>
          <span className="text-xs font-mono-num text-slate-400">{feedbacks.length}</span>
          {stats.newFeedbacks > 0 && (
            <span className="text-[11px] font-semibold font-mono-num text-rose-600">
              · 신규 {stats.newFeedbacks}
            </span>
          )}
        </button>
      </div>

      {subTab === 'feedbacks' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">사용자 피드백 수신함</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                안내문 팝업에서 작성되어 <span className="font-mono-num">urimdesign7@gmail.com</span>
                앞으로 접수된 피드백 내역입니다.
              </p>
            </div>
            <span className="text-xs font-mono-num text-slate-500 shrink-0">
              총 {feedbacks.length}건
            </span>
          </div>

          {loading ? (
            <div className="p-6 text-center text-xs text-slate-500">피드백을 불러오는 중...</div>
          ) : feedbacks.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-700">접수된 피드백이 아직 없습니다.</p>
              <p className="text-xs text-slate-500">
                사용자가 상단 안내문 팝업에서 피드백을 작성하면 이곳에 실시간으로 기록됩니다.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {feedbacks.map((fb) => {
                const isBusy = busyFeedbackId === fb.id;
                const replyHref = fb.senderEmail
                  ? `mailto:${fb.senderEmail}?subject=${encodeURIComponent(
                      '[청지기 재정관리] 소중한 피드백 감사드립니다'
                    )}`
                  : null;
                return (
                  <div key={fb.id} className="p-5 space-y-3 hover:bg-slate-50/50 transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-slate-900">
                          {fb.senderName || '청지기 사용자'}
                        </span>
                        <span className="text-xs text-slate-500 font-mono-num">
                          {fb.senderEmail || '-'}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            fb.status === 'reviewed' ? 'text-slate-400' : 'text-emerald-700'
                          }`}
                        >
                          {fb.status === 'reviewed' ? '· 확인 완료' : '· 신규 접수'}
                        </span>
                      </div>
                      <span className="text-xs font-mono-num text-slate-400 shrink-0">
                        {formatDateTime(fb.createdAt)}
                      </span>
                    </div>

                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words bg-slate-50 border border-slate-200/80 rounded-lg p-3.5">
                      {fb.message}
                    </p>

                    <div className="flex items-center justify-end gap-1.5">
                      {replyHref && (
                        <a
                          href={replyHref}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                        >
                          <Mail className="w-3.5 h-3.5 text-slate-500" />
                          <span>답장 메일</span>
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleFeedbackStatus(fb)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${
                            fb.status === 'reviewed' ? 'text-slate-400' : 'text-emerald-700'
                          }`}
                        />
                        <span>{fb.status === 'reviewed' ? '미확인 처리' : '확인 완료'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteFeedback(fb)}
                        title="피드백 삭제"
                        aria-label="피드백 삭제"
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
      /* Main Directory Table Container */
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Toolbar: Search + Segmented Filter */}
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="이름, 이메일, 관리자 메모 검색..."
              aria-label="사용자 검색"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto">
            {(
              [
                { key: 'all', label: `전체 ${stats.total}` },
                { key: 'admin', label: `관리자 ${stats.admins}` },
                { key: 'member', label: `일반 회원 ${stats.total - stats.admins}` },
                { key: 'suspended', label: `중지 ${stats.suspended}` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono-num ${
                  filter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="px-4 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-8 h-8 rounded-full bg-slate-100" />
                  <div className="space-y-2 flex-1 max-w-xs">
                    <div className="h-3.5 bg-slate-100 rounded w-32" />
                    <div className="h-3 bg-slate-100 rounded w-48" />
                  </div>
                </div>
                <div className="h-3.5 bg-slate-100 rounded w-24 hidden sm:block" />
                <div className="h-3.5 bg-slate-100 rounded w-28 hidden md:block" />
                <div className="h-7 bg-slate-100 rounded w-24" />
              </div>
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">
              {users.length === 0
                ? '등록된 사용자가 아직 없습니다.'
                : '검색 또는 필터 조건에 일치하는 사용자가 없습니다.'}
            </p>
            <p className="text-xs text-slate-500">
              {users.length === 0
                ? '회원가입 후 이메일 인증을 마친 사용자가 최초 로그인하면 자동으로 목록에 표시됩니다.'
                : '검색어를 지우거나 다른 필터 탭을 선택해 주세요.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 pl-4 pr-3">사용자</th>
                  <th className="py-3 px-3 whitespace-nowrap">가입 방식 · 권한</th>
                  <th className="py-3 px-3 whitespace-nowrap">상태</th>
                  <th className="py-3 px-3 whitespace-nowrap">최근 접속 / 가입일</th>
                  <th className="py-3 px-3">관리자 메모</th>
                  <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredUsers.map((u) => {
                  const isSelf = u.uid === currentUserUid;
                  const isFixedAdmin =
                    u.authProvider === 'google' ||
                    u.email.trim().toLowerCase() === 'urimdesign7@gmail.com';
                  const isBusy = busyUid === u.uid;
                  const initial = (u.displayName || u.email || '청').trim().charAt(0).toUpperCase();

                  return (
                    <tr
                      key={u.uid}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        u.status === 'suspended' ? 'bg-red-50/20' : ''
                      }`}
                    >
                      {/* User identity */}
                      <td className="py-3.5 pl-4 pr-3">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt={u.displayName || u.email}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full border border-slate-200 object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center shrink-0">
                              {initial}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900 truncate">
                                {u.displayName || '이름 미설정'}
                              </span>
                              {isSelf && (
                                <span className="text-[11px] font-medium text-emerald-700 whitespace-nowrap">
                                  · 본인
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 truncate">{u.email || '-'}</p>
                          </div>
                        </div>
                      </td>

                      {/* Auth provider & role (clean unboxed text) */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="text-xs">
                          <span
                            className={
                              u.isEffectiveAdmin
                                ? 'font-semibold text-slate-900'
                                : 'font-medium text-slate-600'
                            }
                          >
                            {u.isEffectiveAdmin ? '관리자' : '일반 회원'}
                          </span>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500">
                            {u.authProvider === 'google'
                              ? 'Google 계정'
                              : u.isGrantedAdmin
                                ? '이메일 (권한 부여)'
                                : '이메일 가입'}
                          </span>
                        </div>
                      </td>

                      {/* Status (semantic color + explicit text label) */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {u.status === 'suspended' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                            <Ban className="w-3.5 h-3.5 shrink-0" />
                            <span>이용 중지</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>활성</span>
                          </span>
                        )}
                      </td>

                      {/* Dates */}
                      <td className="py-3.5 px-3 whitespace-nowrap font-mono-num text-xs">
                        <p className="text-slate-800">{formatDateTime(u.lastLoginAt || u.updatedAt)}</p>
                        <p className="text-[11px] text-slate-400">
                          가입 {u.joinedDate || formatDateOnly(u.createdAt)}
                        </p>
                      </td>

                      {/* Admin memo */}
                      <td className="py-3.5 px-3 max-w-[220px]">
                        <p className="text-xs text-slate-600 truncate" title={u.adminMemo || ''}>
                          {u.adminMemo ? u.adminMemo : <span className="text-slate-300">-</span>}
                        </p>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                        {confirmDeleteUid === u.uid ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-red-700">프로필 삭제?</span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteProfile(u)}
                              className="px-2.5 py-1 text-xs font-semibold bg-red-700 text-white rounded hover:bg-red-800 disabled:opacity-60 cursor-pointer"
                            >
                              삭제
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteUid(null)}
                              className="px-2 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded hover:bg-slate-200 cursor-pointer"
                            >
                              취소
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditModal(u)}
                              title="이름, 가입일 및 관리자 메모 수정"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>수정</span>
                            </button>

                            {!isSelf && !isFixedAdmin && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleAdminGrant(u)}
                                title={u.isGrantedAdmin ? '관리자 권한 해제' : '관리자 권한 부여'}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                              >
                                {u.isGrantedAdmin ? (
                                  <>
                                    <ShieldOff className="w-3.5 h-3.5 text-amber-700" />
                                    <span>권한 해제</span>
                                  </>
                                ) : (
                                  <>
                                    <Shield className="w-3.5 h-3.5 text-emerald-700" />
                                    <span>관리자 부여</span>
                                  </>
                                )}
                              </button>
                            )}

                            {!isSelf && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleStatus(u)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border rounded-md disabled:opacity-50 cursor-pointer ${
                                  u.status === 'suspended'
                                    ? 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                                    : 'text-amber-800 bg-white border-slate-200 hover:bg-amber-50'
                                }`}
                              >
                                {u.status === 'suspended' ? '활성화' : '이용 중지'}
                              </button>
                            )}

                            {!isSelf && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteUid(u.uid)}
                                title="프로필 기록 삭제"
                                aria-label="프로필 기록 삭제"
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* Quiet Operational Notes */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-1 leading-relaxed">
        <p className="font-semibold text-slate-800">사용자 관리 안내</p>
        <p>
          · 일반 회원은 로그인 화면의 회원가입 탭에서 이메일 인증을 마친 뒤 최초 접속하면 이
          목록에 자동 등록되며, 본인 전용 재정 데이터에 대해 관리자와 동일한 전체 기능을
          사용합니다.
        </p>
        <p>
          · <strong>이용 중지</strong> 처리된 계정은 앱 접속이 즉시 차단됩니다. Firebase
          Authentication 로그인 계정 자체의 영구 삭제나 이메일 강제 인증은 우측 상단의{' '}
          <strong>Firebase 콘솔 계정</strong>에서 처리할 수 있습니다.
        </p>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-user-title"
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="edit-user-title" className="text-base font-bold text-slate-900">
                  사용자 정보 수정
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="닫기"
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="edit-user-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  표시 이름
                </label>
                <input
                  id="edit-user-name"
                  type="text"
                  maxLength={120}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="사용자 이름"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="edit-user-joined-date"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    가입일
                  </label>
                  {editJoinedDate && (
                    <button
                      type="button"
                      onClick={() => setEditJoinedDate('')}
                      className="text-[11px] font-medium text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      초기화
                    </button>
                  )}
                </div>
                <input
                  id="edit-user-joined-date"
                  type="date"
                  value={editJoinedDate}
                  onChange={(e) => setEditJoinedDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <p className="text-[11px] text-slate-400 font-mono-num">
                  최초 등록일: {formatDateOnly(editingUser.createdAt)} · 비워두면 최초 등록일로 표시
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-user-memo"
                  className="block text-xs font-semibold text-slate-700"
                >
                  관리자 메모 (관리자에게만 표시)
                </label>
                <textarea
                  id="edit-user-memo"
                  rows={3}
                  maxLength={300}
                  value={editMemo}
                  onChange={(e) => setEditMemo(e.target.value)}
                  placeholder="소속, 직분, 참고 메모 등을 입력하세요 (최대 300자)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 resize-none"
                />
                <p className="text-[11px] text-slate-400 text-right font-mono-num">
                  {editMemo.length} / 300
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSavingEdit}
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                >
                  {isSavingEdit ? '저장 중...' : '저장하기'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
