import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'login';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'sidebar',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClass =
    variant === 'header'
      ? 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'login'
      ? 'w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer'
      : 'w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap cursor-pointer';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClass}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'header' ? '앱 설치' : '앱으로 설치하기'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={buttonClass}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>{variant === 'header' ? '앱 설치' : '홈 화면에 앱 설치'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-6 shadow-xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700 shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 id="ios-install-title" className="text-base font-bold text-slate-900">
                      iPhone · iPad 앱 설치 안내
                    </h3>
                    <p className="text-xs text-slate-500">Safari에서 홈 화면에 추가하기</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="닫기"
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-emerald-700">1.</span>
                  <span>
                    Safari 하단 또는 상단 도구모음에서{' '}
                    <strong className="inline-flex items-center gap-1 text-slate-900">
                      <Share className="w-3.5 h-3.5 inline" /> 공유
                    </strong>{' '}
                    버튼을 누르세요.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-emerald-700">2.</span>
                  <span>
                    메뉴를 아래로 내려 <strong className="text-slate-900">홈 화면에 추가</strong>를 선택하세요.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-emerald-700">3.</span>
                  <span>
                    우측 상단 <strong className="text-slate-900">추가</strong>를 누르면 앱처럼 바로 실행할 수 있습니다.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-lg bg-emerald-700 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                확인
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
