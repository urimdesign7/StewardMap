import React from 'react';
import { ArrowRight, Check, CheckCircle2, Printer, ScrollText } from 'lucide-react';
import { StewardshipPledgeState, TabKey } from '../types/stewardship';
import { MedalTier } from '../utils/badges';
import { BadgeEmblem } from './BadgeEmblem';

interface PledgeViewProps {
  pledge: StewardshipPledgeState;
  onUpdatePledge: (next: StewardshipPledgeState) => void;
  onNavigate?: (tab: TabKey) => void;
  medalTier?: MedalTier;
}

export const PledgeView: React.FC<PledgeViewProps> = ({
  pledge,
  onUpdatePledge,
  onNavigate,
  medalTier = 'none',
}) => {
  const toggleClause = (id: string) => {
    if (pledge.signed) return;
    onUpdatePledge({
      ...pledge,
      clauses: pledge.clauses.map((c) => (c.id === id ? { ...c, checked: !c.checked } : c)),
    });
  };

  const toggleSign = () => {
    if (!pledge.signed) {
      onUpdatePledge({
        ...pledge,
        signed: true,
        signedAt: pledge.date || new Date().toISOString().slice(0, 10),
      });
    } else {
      onUpdatePledge({
        ...pledge,
        signed: false,
      });
    }
  };

  const checkedCount = pledge.clauses.filter((c) => c.checked).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5 no-print">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">청지기 서약서</h2>
          <p className="text-sm text-slate-600 mt-1">
            성경적 재정 원칙을 일상의 소비, 저축, 상환, 나눔 속에 실천하기로 결단하는 청지기 서약입니다.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            서약서 인쇄
          </button>
          <button
            type="button"
            onClick={toggleSign}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
              pledge.signed
                ? 'bg-slate-100 text-slate-800 border border-slate-300 hover:bg-slate-200'
                : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            {pledge.signed ? '서약 내용 수정하기' : '청지기 서약 확정'}
          </button>
        </div>
      </div>

      {/* Contextual Badge Banner */}
      <div
        className={`max-w-4xl mx-auto rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print ${
          pledge.signed
            ? 'bg-emerald-50/50 border-emerald-200'
            : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <BadgeEmblem
            artwork="pledge"
            earned={pledge.signed}
            medalTier={medalTier}
            size="sm"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900">
              청지기 배지 · 신실한 청지기 서약
            </p>
            <p className="text-xs text-slate-600 truncate">
              {pledge.signed
                ? `배지 획득 완료 · ${pledge.signedAt ? `${pledge.signedAt} 서약 확정` : '서약 확정됨'}`
                : `5대 실천 항목 확인(${checkedCount}/${pledge.clauses.length}) 후 서약을 확정하면 배지를 획득합니다.`}
            </p>
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('badges')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 self-end sm:self-auto cursor-pointer"
          >
            <span>전체 배지 보기</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Formal Pledge Document */}
      <div className="max-w-4xl mx-auto bg-white border border-slate-300 rounded-xl p-6 sm:p-10 space-y-8 print-only-full">
        <div className="text-center border-b border-slate-200 pb-6 space-y-2">
          <p className="text-xs font-medium tracking-widest text-emerald-800">
            STEWARDSHIP COVENANT PLEDGE
          </p>
          <h3 className="font-serif-kr text-2xl sm:text-3xl font-bold text-slate-900">
            청 지 기 서 약 서
          </h3>
          <p className="font-serif-kr text-sm text-slate-600 max-w-xl mx-auto leading-relaxed pt-1">
            “그리고 맡은 자들에게 구할 것은 충성이니라” (고린도전서 4:2)
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-800">청지기 5대 실천 서약 항목</span>
            <span className="font-mono-num">
              {checkedCount} / {pledge.clauses.length} 항목 동의
            </span>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {pledge.clauses.map((clause) => (
              <button
                key={clause.id}
                type="button"
                disabled={pledge.signed}
                onClick={() => toggleClause(clause.id)}
                className={`w-full text-left p-4 flex items-start gap-3.5 transition-colors ${
                  pledge.signed ? 'cursor-default' : 'hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <span
                  className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                    clause.checked
                      ? 'bg-emerald-700 border-emerald-700 text-white'
                      : 'bg-white border-slate-300 text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900">{clause.title}</p>
                  <p className="font-serif-kr text-sm text-slate-700 leading-relaxed">
                    {clause.body}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-900">
            우리 가정의 추가 청지기 다짐
          </label>
          <textarea
            rows={3}
            disabled={pledge.signed}
            value={pledge.customPledge}
            onChange={(e) => onUpdatePledge({ ...pledge, customPledge: e.target.value })}
            placeholder="예: 매주 주일 저녁 가족과 함께 가계부를 점검하고 감사를 나눕니다."
            className="w-full px-4 py-3 text-sm font-serif-kr bg-slate-50 border border-slate-200 rounded-lg disabled:opacity-90"
          />
        </div>

        <div className="border-t border-slate-200 pt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">서약일자</label>
            <input
              type="date"
              disabled={pledge.signed}
              value={pledge.date}
              onChange={(e) => onUpdatePledge({ ...pledge, date: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">서약자 성명</label>
            <input
              type="text"
              disabled={pledge.signed}
              value={pledge.pledgerName}
              onChange={(e) => onUpdatePledge({ ...pledge, pledgerName: e.target.value })}
              placeholder="성명 입력"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              함께 서약한 가족 / 증인
            </label>
            <input
              type="text"
              disabled={pledge.signed}
              value={pledge.witnessName}
              onChange={(e) => onUpdatePledge({ ...pledge, witnessName: e.target.value })}
              placeholder="배우자 또는 증인 (선택)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-xl p-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">하나님 앞에서의 신실한 다짐</p>
            <p className="text-sm font-semibold text-slate-900">
              {pledge.signed
                ? `청지기 ${pledge.pledgerName || '(이름 미입력)'} 님이 ${pledge.signedAt}에 서약을 확정하였습니다.`
                : '서약 항목에 동의하고 이름을 입력한 뒤 서약을 확정해 주세요.'}
            </p>
          </div>
          {pledge.signed ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 border-2 border-emerald-700 text-emerald-800 rounded-lg font-serif-kr font-bold text-sm shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              서약 완료
            </div>
          ) : (
            <button
              type="button"
              onClick={toggleSign}
              className="px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 shrink-0 cursor-pointer no-print"
            >
              청지기 서약 확정
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
