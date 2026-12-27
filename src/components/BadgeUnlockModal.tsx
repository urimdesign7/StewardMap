import React, { useEffect } from 'react';
import { Award, Volume2, X } from 'lucide-react';
import { BadgeStatus, MedalTier } from '../utils/badges';
import { playCelebrationFanfare } from '../utils/fanfare';
import { BadgeEmblem } from './BadgeEmblem';

interface BadgeUnlockModalProps {
  badge: BadgeStatus | null;
  medalTier: MedalTier;
  medalLabel: string;
  earnedCount: number;
  totalCount: number;
  remainingInQueue: number;
  onConfirmClose: () => void;
  onViewAllBadges: () => void;
}

export const BadgeUnlockModal: React.FC<BadgeUnlockModalProps> = ({
  badge,
  medalTier,
  medalLabel,
  earnedCount,
  totalCount,
  remainingInQueue,
  onConfirmClose,
  onViewAllBadges,
}) => {
  useEffect(() => {
    if (!badge) return;
    void playCelebrationFanfare();
  }, [badge]);

  useEffect(() => {
    if (!badge) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onConfirmClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [badge, onConfirmClose]);

  if (!badge) return null;

  const accentBorder =
    medalTier === 'gold'
      ? 'border-yellow-300'
      : medalTier === 'silver'
      ? 'border-slate-300'
      : medalTier === 'bronze'
      ? 'border-[#D9A789]'
      : 'border-emerald-200';

  const bannerBg =
    medalTier === 'gold'
      ? 'bg-yellow-50/70'
      : medalTier === 'silver'
      ? 'bg-slate-100/80'
      : medalTier === 'bronze'
      ? 'bg-[#FBF0E8]/75'
      : 'bg-emerald-50/60';

  const accentText =
    medalTier === 'gold'
      ? 'text-yellow-700'
      : medalTier === 'silver'
      ? 'text-slate-700'
      : medalTier === 'bronze'
      ? 'text-[#9A4B1E]'
      : 'text-emerald-700';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 no-print"
      onClick={onConfirmClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="badge-unlock-title"
        onClick={(e) => e.stopPropagation()}
        className={`bg-white border ${accentBorder} rounded-2xl max-w-md w-full overflow-hidden shadow-xl`}
      >
        {/* Celebratory Header Stage */}
        <div className={`relative px-6 pt-7 pb-6 text-center border-b border-slate-100 ${bannerBg}`}>
          <button
            type="button"
            onClick={onConfirmClose}
            aria-label="알림 닫기"
            className="absolute top-3.5 right-3.5 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void playCelebrationFanfare()}
            aria-label="축하 팡파레 다시 듣기"
            title="축하 팡파레 다시 듣기"
            className="absolute top-3.5 left-3.5 p-1.5 text-slate-500 hover:text-slate-800 bg-white/80 border border-slate-200 rounded-lg cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
          </button>

          {/* Subtle Decorative Fanfare Rays & Emblem */}
          <div className="relative inline-flex items-center justify-center my-1">
            <svg
              viewBox="0 0 120 120"
              className="w-28 h-28 absolute pointer-events-none opacity-65"
              aria-hidden="true"
            >
              <g stroke={medalTier === 'gold' ? '#EAB308' : medalTier === 'silver' ? '#64748B' : medalTier === 'bronze' ? '#C46D3B' : '#10B981'} strokeWidth="1.8" strokeLinecap="round">
                <line x1="60" y1="4" x2="60" y2="14" />
                <line x1="60" y1="106" x2="60" y2="116" />
                <line x1="4" y1="60" x2="14" y2="60" />
                <line x1="106" y1="60" x2="116" y2="60" />
                <line x1="20" y1="20" x2="28" y2="28" />
                <line x1="92" y1="92" x2="100" y2="100" />
                <line x1="100" y1="20" x2="92" y2="28" />
                <line x1="28" y1="92" x2="20" y2="100" />
              </g>
            </svg>
            <div className="relative z-10 p-2">
              <BadgeEmblem
                artwork={badge.artwork}
                earned={true}
                medalTier={medalTier}
                size="lg"
              />
            </div>
          </div>

          <p className={`text-xs font-semibold tracking-wide mt-1 ${accentText}`}>
            {badge.categoryLabel} · {medalLabel}
          </p>
          <h3
            id="badge-unlock-title"
            className="text-lg sm:text-xl font-bold text-slate-900 mt-1.5 leading-snug break-keep"
          >
            축하합니다. {badge.title} 메달을 획득하셨습니다.
          </h3>
        </div>

        {/* Details & Action Buttons */}
        <div className="px-6 py-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-center">
            <p className="text-xs text-slate-700 leading-relaxed break-keep">
              {badge.subtitle}
            </p>
            <p className="text-[11px] font-mono-num text-slate-500 pt-1">
              누적 획득 {earnedCount} / {totalCount}종 · {badge.earnedDetail || '달성 완료'}
              {remainingInQueue > 0 ? ` · 대기 알림 ${remainingInQueue}건` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onViewAllBadges}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Award className="w-3.5 h-3.5" />
              <span>내 배지 보기</span>
            </button>
            <button
              type="button"
              onClick={onConfirmClose}
              className="flex-1 px-4 py-2.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              확인
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
