import React from 'react';
import { BookOpen, Compass, ShieldCheck } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginViewProps {
  onGoogleLogin: () => void;
  isSigningIn: boolean;
  errorMessage: string | null;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onGoogleLogin,
  isSigningIn,
  errorMessage,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {/* Left Editorial Panel */}
        <div className="lg:col-span-7 bg-slate-900 text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wider text-emerald-400">
              Biblical Stewardship Financial Ledger
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-balance">
              청지기 성경적 재정관리 가계부
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              하나님의 소유권을 인정하는 소유권 양도서부터 캠퍼스 머니맵, 30일 청지기 가계부,
              월간 예산 조정, 부채 눈덩이 전략까지 가정의 재정을 믿음과 지혜로 관리합니다.
            </p>
          </div>

          <div className="space-y-4 border-t border-slate-800 pt-6 text-xs text-slate-300">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Firebase Firestore 클라우드 전용 저장</p>
                <p className="text-slate-400 mt-0.5">
                  모든 재정 자료는 브라우저가 아닌 Firebase Firestore에 본인 계정 전용 보안 규칙으로 안전하게 보관됩니다.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Compass className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">PC · 모바일 실시간 동기화</p>
                <p className="text-slate-400 mt-0.5">
                  어느 기기에서 로그인해도 최신 30일 장부와 월간 예산, 머니맵 현황이 즉시 이어집니다.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BookOpen className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-serif-kr text-slate-200 leading-relaxed">
                  “땅과 거기에 충만한 것과 세계와 그 가운데에 사는 자들은 다 여호와의 것이로다”
                </p>
                <p className="text-slate-400 mt-0.5">시편 24:1</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sign-in Panel */}
        <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-center space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-slate-900">시작하기</h2>
            <p className="text-sm text-slate-600">
              Google 계정으로 로그인하여 Firebase Firestore에 안전하게 저장되는 나만의 청지기 가계부를 시작하세요.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg p-3 leading-relaxed"
            >
              {errorMessage}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={onGoogleLogin}
              className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.73 4.34-5.27 4.34-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.2 14.68 3.25 12.17 3.25 7.21 3.25 3.2 7.26 3.2 12.22s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.04-.15-1.32z"
                />
              </svg>
              <span>{isSigningIn ? '로그인 진행 중...' : 'Google 계정으로 로그인'}</span>
            </button>
            <PWAInstallButton variant="login" />
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            모든 가계부 내역, 월간 예산, 부채, 머니맵, 소유권 양도서 및 청지기 서약서는 로그인한 본인 계정의 Firebase Firestore 데이터베이스에만 저장됩니다.
          </p>
        </div>
      </div>
    </div>
  );
};
