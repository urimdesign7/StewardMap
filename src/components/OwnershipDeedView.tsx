import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, FileSignature, Plus, Printer, Trash2 } from 'lucide-react';
import { OwnershipAsset, OwnershipDeedState, TabKey } from '../types/stewardship';
import { MedalTier } from '../utils/badges';
import { BadgeEmblem } from './BadgeEmblem';

interface OwnershipDeedViewProps {
  deed: OwnershipDeedState;
  onUpdateDeed: (next: OwnershipDeedState) => void;
  onNavigate?: (tab: TabKey) => void;
  medalTier?: MedalTier;
}

export const OwnershipDeedView: React.FC<OwnershipDeedViewProps> = ({
  deed,
  onUpdateDeed,
  onNavigate,
  medalTier = 'none',
}) => {
  const [newCategory, setNewCategory] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newNote, setNewNote] = useState('');

  const addAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    const nextAsset: OwnershipAsset = {
      id: `asset-${Date.now()}`,
      category: newCategory.trim() || '기타 자산',
      itemName: newItemName.trim(),
      estimatedNote: newNote.trim() || '주님의 뜻대로 관리',
    };
    onUpdateDeed({
      ...deed,
      assets: [...deed.assets, nextAsset],
    });
    setNewCategory('');
    setNewItemName('');
    setNewNote('');
  };

  const removeAsset = (id: string) => {
    onUpdateDeed({
      ...deed,
      assets: deed.assets.filter((a) => a.id !== id),
    });
  };

  const toggleSign = () => {
    if (!deed.signed) {
      onUpdateDeed({
        ...deed,
        signed: true,
        signedAt: deed.date || new Date().toISOString().slice(0, 10),
      });
    } else {
      onUpdateDeed({
        ...deed,
        signed: false,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5 no-print">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">하나님께 드리는 소유권 양도서</h2>
          <p className="text-sm text-slate-600 mt-1">
            재물의 소유주가 내가 아닌 하나님이심을 공식적으로 고백하고 청지기로서의 사명을 선언하는 문서입니다.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            양도서 인쇄
          </button>
          <button
            type="button"
            onClick={toggleSign}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
              deed.signed
                ? 'bg-slate-100 text-slate-800 border border-slate-300 hover:bg-slate-200'
                : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            <FileSignature className="w-3.5 h-3.5" />
            {deed.signed ? '서명 수정하기' : '소유권 양도 서명 확정'}
          </button>
        </div>
      </div>

      {/* Contextual Badge Banner */}
      <div
        className={`max-w-4xl mx-auto rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print ${
          deed.signed
            ? 'bg-emerald-50/50 border-emerald-200'
            : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <BadgeEmblem
            artwork="deed"
            earned={deed.signed}
            medalTier={medalTier}
            size="sm"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900">
              청지기 배지 · 주권 고백 (소유권 양도)
            </p>
            <p className="text-xs text-slate-600 truncate">
              {deed.signed
                ? `배지 획득 완료 · ${deed.signedAt ? `${deed.signedAt} 서명 확정` : '서명 확정됨'}`
                : '하단의 소유권 양도 서명을 확정하면 첫 번째 청지기 배지를 획득합니다.'}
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

      {/* Formal Covenant Paper */}
      <div className="max-w-4xl mx-auto bg-white border border-slate-300 rounded-xl p-6 sm:p-10 space-y-8 print-only-full">
        <div className="text-center border-b border-slate-200 pb-6 space-y-2">
          <p className="text-xs font-medium tracking-widest text-emerald-800">
            TRANSFER OF OWNERSHIP DEED
          </p>
          <h3 className="font-serif-kr text-2xl sm:text-3xl font-bold text-slate-900">
            소 유 권 양 도 서
          </h3>
          <p className="font-serif-kr text-sm text-slate-600 max-w-xl mx-auto leading-relaxed pt-1">
            “땅과 거기에 충만한 것과 세계와 그 가운데에 사는 자들은 다 여호와의 것이로다” (시편 24:1)
          </p>
        </div>

        <div className="font-serif-kr text-sm sm:text-base leading-relaxed text-slate-800 space-y-3">
          <p>
            만물의 창조주이시며 참된 주인이신 하나님 아버지 앞에서, 아래 서명하는 나는 내 삶과 가정에
            허락하신 모든 물질과 시간, 재능과 기회의 소유권을 온전히 주님께 양도합니다.
          </p>
          <p>
            오늘 이후로 나는 아래 나열된 모든 자산의 ‘소유주’가 아니라 주님의 뜻을 따라 충성스럽게
            관리하는 ‘청지기’임을 고백합니다.
          </p>
        </div>

        {/* Entrusted Assets Table */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-slate-900">
            하나님께 소유권을 올려드리는 항목
          </h4>
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <th className="py-2.5 px-4 text-left font-semibold">구분</th>
                  <th className="py-2.5 px-4 text-left font-semibold">위임받은 자산 및 영역</th>
                  <th className="py-2.5 px-4 text-left font-semibold">청지기 관리 방향</th>
                  <th className="py-2.5 px-4 text-right font-semibold no-print">삭제</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deed.assets.map((asset) => (
                  <tr key={asset.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-800 whitespace-nowrap">
                      {asset.category}
                    </td>
                    <td className="py-2.5 px-4 text-slate-900">{asset.itemName}</td>
                    <td className="py-2.5 px-4 text-slate-600 text-xs">{asset.estimatedNote}</td>
                    <td className="py-2.5 px-4 text-right no-print">
                      <button
                        type="button"
                        onClick={() => removeAsset(asset.id)}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="항목 삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add Asset Form */}
          <form onSubmit={addAsset} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 no-print">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="구분 (예: 사업체/부동산)"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="자산 또는 영역 이름"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="청지기 관리 방향"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              양도 항목 추가
            </button>
          </form>
        </div>

        {/* Prayer */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-900">
            소유권 양도 결단 기도문
          </label>
          <textarea
            rows={4}
            value={deed.prayer}
            disabled={deed.signed}
            onChange={(e) => onUpdateDeed({ ...deed, prayer: e.target.value })}
            className="w-full px-4 py-3 text-sm font-serif-kr leading-relaxed bg-slate-50 border border-slate-200 rounded-lg disabled:opacity-90"
          />
        </div>

        {/* Signature Block */}
        <div className="border-t border-slate-200 pt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">양도일자</label>
            <input
              type="date"
              value={deed.date}
              disabled={deed.signed}
              onChange={(e) => onUpdateDeed({ ...deed, date: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              양도인 (청지기 성명)
            </label>
            <input
              type="text"
              value={deed.grantorName}
              disabled={deed.signed}
              onChange={(e) => onUpdateDeed({ ...deed, grantorName: e.target.value })}
              placeholder="성명 입력"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              배우자 / 증인
            </label>
            <input
              type="text"
              value={deed.spouseOrWitness}
              disabled={deed.signed}
              onChange={(e) => onUpdateDeed({ ...deed, spouseOrWitness: e.target.value })}
              placeholder="증인 성명 (선택)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
        </div>

        {/* Seal Verification Box */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-xl p-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">양수인: 만물의 주인 되신 하나님</p>
            <p className="text-sm font-semibold text-slate-900">
              {deed.signed
                ? `청지기 ${deed.grantorName || '(이름 미입력)'} 님이 ${deed.signedAt}에 소유권을 양도 서명하였습니다.`
                : '아직 최종 서명이 확정되지 않았습니다. 내용을 확인한 후 서명을 확정하세요.'}
            </p>
          </div>
          {deed.signed ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 border-2 border-emerald-700 text-emerald-800 rounded-lg font-serif-kr font-bold text-sm shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              {deed.grantorName || '청지기'} 인
            </div>
          ) : (
            <button
              type="button"
              onClick={toggleSign}
              className="px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 shrink-0 cursor-pointer no-print"
            >
              지금 서명 확정하기
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
