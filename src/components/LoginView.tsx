import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Compass,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

type AuthMode = 'login' | 'signup' | 'reset';

interface LoginViewProps {
  onGoogleLogin: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (name: string, email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<boolean>;
  isSigningIn: boolean;
  errorMessage: string | null;
  noticeMessage: string | null;
  onClearMessages: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onGoogleLogin,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  isSigningIn,
  errorMessage,
  noticeMessage,
  onClearMessages,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setLocalError(null);
    onClearMessages();
    if (nextMode !== 'signup') {
      setConfirmPassword('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearMessages();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('올바른 이메일 주소를 입력해 주세요.');
      return;
    }

    if (mode === 'reset') {
      const ok = await onPasswordReset(trimmedEmail);
      if (ok) {
        setMode('login');
      }
      return;
    }

    if (mode === 'signup') {
      const trimmedName = name.trim();
      if (trimmedName.length < 1) {
        setLocalError('사용하실 이름(또는 닉네임)을 입력해 주세요.');
        return;
      }
      if (password.length < 6) {
        setLocalError('비밀번호는 6자 이상으로 설정해 주세요.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('비밀번호 확인이 일치하지 않습니다.');
        return;
      }
      await onEmailSignUp(trimmedName, trimmedEmail, password);
      return;
    }

    if (password.length < 1) {
      setLocalError('비밀번호를 입력해 주세요.');
      return;
    }
    await onEmailSignIn(trimmedEmail, password);
  };

  const displayedError = localError || errorMessage;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {/* Left Editorial Panel */}
        <div className="lg:col-span-6 bg-slate-900 text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wider text-emerald-400">
              Biblical Stewardship Financial Ledger
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug break-keep text-balance">
              청지기 성경적 <span className="whitespace-nowrap">재정관리</span> 가계부
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed break-keep">
              하나님의 소유권을 인정하는 소유권 양도서부터 캠퍼스 머니맵, 30일 청지기 가계부,
              월간 예산 조정, 부채 눈덩이 전략, 월별 카드 사용현황까지 가정의 재정을 믿음과
              지혜로 관리합니다.
            </p>
          </div>

          <div className="space-y-4 border-t border-slate-800 pt-6 text-xs text-slate-300">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">개인 전용 클라우드 보안 저장</p>
                <p className="text-slate-400 mt-0.5">
                  회원가입한 모든 사용자에게 동일한 전체 기능이 제공되며, 모든 자료는 본인 계정
                  전용 보안 규칙으로 안전하게 분리 보관됩니다.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Compass className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">PC · 모바일 실시간 동기화</p>
                <p className="text-slate-400 mt-0.5">
                  어느 기기에서 로그인해도 최신 30일 장부와 월간 예산, 머니맵, 카드 추이가 즉시
                  이어집니다.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BookOpen className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-400 leading-relaxed break-keep">
                  “땅과 거기에 충만한 것과 세계와 그 가운데에 사는 자들은 다 여호와의 것이로다”
                </p>
                <p className="text-slate-400 mt-0.5">시편 24:1</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sign-in / Sign-up Panel */}
        <div className="lg:col-span-6 p-7 sm:p-9 flex flex-col justify-center space-y-5">
          {mode !== 'reset' ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-slate-900">
                  {mode === 'login' ? '회원 로그인' : '새 계정 회원가입'}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {mode === 'login'
                    ? '가입한 이메일과 비밀번호로 나의 청지기 가계부에 접속하세요.'
                    : '이메일로 간편하게 가입하고 모든 재정관리 기능을 동일하게 이용하세요.'}
                </p>
              </div>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'login'
                      ? 'border-emerald-700 text-emerald-800'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  이메일 로그인
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'signup'
                      ? 'border-emerald-700 text-emerald-800'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  회원가입
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>로그인으로 돌아가기</span>
              </button>
              <h2 className="text-xl font-bold text-slate-900">비밀번호 재설정</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                가입하신 이메일 주소를 입력하시면 비밀번호 재설정 링크를 보내드립니다.
              </p>
            </div>
          )}

          {noticeMessage && (
            <div
              role="status"
              className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-lg p-3 leading-relaxed"
            >
              {noticeMessage}
            </div>
          )}

          {displayedError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg p-3 leading-relaxed"
            >
              {displayedError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            {mode === 'signup' && (
              <div className="space-y-1">
                <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700">
                  이름
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="홍길동"
                  autoComplete="name"
                  disabled={isSigningIn}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 disabled:bg-slate-50"
                />
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700">
                이메일
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                disabled={isSigningIn}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 disabled:bg-slate-50"
              />
            </div>

            {mode !== 'reset' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    비밀번호
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-[11px] font-medium text-emerald-700 hover:text-emerald-900 cursor-pointer"
                    >
                      비밀번호 찾기
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? '6자 이상 입력' : '비밀번호 입력'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    disabled={isSigningIn}
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 disabled:bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                    className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div className="space-y-1">
                <label
                  htmlFor="auth-password-confirm"
                  className="block text-xs font-semibold text-slate-700"
                >
                  비밀번호 확인
                </label>
                <input
                  id="auth-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="비밀번호 다시 입력"
                  autoComplete="new-password"
                  disabled={isSigningIn}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 disabled:bg-slate-50"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSigningIn}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              {mode === 'signup' && <UserPlus className="w-4 h-4 shrink-0" />}
              {mode === 'reset' && <KeyRound className="w-4 h-4 shrink-0" />}
              <span>
                {isSigningIn
                  ? '처리 중...'
                  : mode === 'login'
                    ? '이메일로 로그인'
                    : mode === 'signup'
                      ? '회원가입 및 인증 메일 받기'
                      : '비밀번호 재설정 메일 보내기'}
              </span>
            </button>
          </form>

          {/* Admin Google Login Divider & Button */}
          <div className="space-y-3 pt-1">
            <div className="relative flex items-center">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-3 text-[11px] font-medium text-slate-400 whitespace-nowrap">
                관리자 로그인
              </span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            <button
              type="button"
              disabled={isSigningIn}
              onClick={onGoogleLogin}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.73 4.34-5.27 4.34-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.2 14.68 3.25 12.17 3.25 7.21 3.25 3.2 7.26 3.2 12.22s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.04-.15-1.32z"
                />
              </svg>
              <span>{isSigningIn ? '로그인 진행 중...' : '관리자 로그인 (Google 계정)'}</span>
            </button>

            <PWAInstallButton variant="login" />
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            회원가입 계정은 이메일 인증 후 Google 계정과 동일한 전체 권한으로 본인 전용
            데이터베이스를 사용합니다.
          </p>
        </div>
      </div>
    </div>
  );
};
