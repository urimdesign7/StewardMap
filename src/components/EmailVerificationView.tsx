import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface EmailVerificationViewProps {
  userEmail: string;
  userName?: string | null;
  isChecking: boolean;
  isResending: boolean;
  noticeMessage: string | null;
  errorMessage: string | null;
  onCheckVerified: () => void;
  onResendEmail: () => void;
  onLogout: () => void;
}

const SENDER_EMAIL = `noreply@${firebaseConfig.authDomain}`;

export const EmailVerificationView: React.FC<EmailVerificationViewProps> = ({
  userEmail,
  userName,
  isChecking,
  isResending,
  noticeMessage,
  errorMessage,
  onCheckVerified,
  onResendEmail,
  onLogout,
}) => {
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleResendClick = () => {
    if (resendCooldown > 0 || isResending) return;
    setResendCooldown(60);
    onResendEmail();
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-6">
        <div className="space-y-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <Mail className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-wider text-emerald-700">
              이메일 본인 인증 필요
            </p>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              회원가입을 완료하려면 이메일을 인증해 주세요
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {userName ? `${userName}님, ` : ''}
              <span className="font-semibold text-slate-900">{userEmail}</span> 주소로 인증 메일을
              발송했습니다. 인증을 마치면 가계부·예산·부채·카드 사용현황 등 모든 기능을 동일하게
              이용하실 수 있습니다.
            </p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs text-slate-700">
          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-md bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              1
            </span>
            <p className="leading-relaxed pt-0.5">
              메일함(스팸함·프로모션함·전체보관함 포함)에서 발신자{' '}
              <span className="font-mono-num font-semibold text-slate-900 break-all">
                {SENDER_EMAIL}
              </span>{' '}
              메일의 인증 링크를 클릭해 주세요.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-md bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              2
            </span>
            <p className="leading-relaxed pt-0.5">
              인증을 완료한 뒤 아래{' '}
              <span className="font-semibold text-slate-900">이메일 인증 완료 확인</span> 버튼을
              눌러 가계부를 시작하세요.
            </p>
          </div>
        </div>

        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-1.5 text-[11px] text-amber-950 leading-relaxed">
          <p className="font-semibold text-amber-900">메일이 보이지 않을 때 확인 사항</p>
          <ul className="list-disc pl-4 space-y-1 text-amber-900/90">
            <li>
              앱 이름이 아닌 <span className="font-semibold">firebaseapp</span> 발신자로 도착하므로
              스팸함·정크메일함에서 <span className="font-semibold">firebaseapp</span>으로 검색해
              주세요.
            </li>
            <li>메일 서버 상황에 따라 도착까지 1~3분 정도 걸릴 수 있습니다.</li>
            <li>
              사내 메일이나 일부 국내 포털 메일은 기본 Firebase 발신 주소를 차단할 수 있습니다.
              반복 미수신 시 Gmail로 가입하거나 Firebase 콘솔에서 커스텀 SMTP를 설정해 주세요.
            </li>
          </ul>
        </div>

        {noticeMessage && (
          <div
            role="status"
            className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-lg p-3 leading-relaxed"
          >
            {noticeMessage}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg p-3 leading-relaxed"
          >
            {errorMessage}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={isChecking || isResending}
            onClick={onCheckVerified}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{isChecking ? '인증 상태 확인 중...' : '이메일 인증 완료 확인'}</span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isChecking || isResending || resendCooldown > 0}
              onClick={handleResendClick}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isResending ? 'animate-spin' : ''}`} />
              <span>
                {isResending
                  ? '발송 중...'
                  : resendCooldown > 0
                    ? `다시 보내기 (${resendCooldown}초)`
                    : '인증 메일 다시 보내기'}
              </span>
            </button>

            <button
              type="button"
              disabled={isChecking || isResending}
              onClick={onLogout}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>다른 계정으로 로그인</span>
            </button>
          </div>
        </div>

        <div className="flex items-start gap-2 pt-4 border-t border-slate-100 text-[11px] text-slate-400 leading-relaxed">
          <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
          <p>
            개인 재정 데이터 보호를 위해 이메일 인증이 확인된 본인 계정에서만 Firebase Firestore
            데이터베이스에 접근할 수 있습니다.
          </p>
        </div>
      </div>
    </div>
  );
};
