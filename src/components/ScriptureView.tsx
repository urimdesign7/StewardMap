import React, { useMemo, useState } from 'react';
import { Bookmark, Search } from 'lucide-react';
import { BIBLICAL_VERSES } from '../data/defaults';
import { VerseMemo, VerseTopic } from '../types/stewardship';

interface ScriptureViewProps {
  verseMemos: Record<string, VerseMemo>;
  onUpdateVerseMemo: (verseId: string, memo: VerseMemo) => void;
}

const TOPICS: VerseTopic[] = [
  '전체',
  '소유권과 청지기',
  '드림과 나눔',
  '부채와 보증',
  '예산과 근면',
  '자족과 우선순위',
];

export const ScriptureView: React.FC<ScriptureViewProps> = ({
  verseMemos,
  onUpdateVerseMemo,
}) => {
  const [topic, setTopic] = useState<VerseTopic>('전체');
  const [query, setQuery] = useState('');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const filtered = useMemo(() => {
    return BIBLICAL_VERSES.filter((v) => {
      if (topic !== '전체' && v.topic !== topic) return false;
      const m = verseMemos[v.id];
      if (onlyBookmarked && !m?.bookmarked) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hit =
          v.reference.toLowerCase().includes(q) ||
          v.text.toLowerCase().includes(q) ||
          v.principle.toLowerCase().includes(q) ||
          (m?.note || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [topic, query, onlyBookmarked, verseMemos]);

  const bookmarkedCount = Object.values(verseMemos).filter((m) => m.bookmarked).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-emerald-700">BIBLICAL STEWARDSHIP SCRIPTURES</p>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">재정관련 성경 말씀</h2>
          <p className="text-sm text-slate-600 mt-1">
            성경의 재정 원칙을 주제별로 묵상하고, 우리 가정의 적용 메모와 암송 즐겨찾기를 기록합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="장절, 본문, 키워드 검색"
              className="pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 w-52"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyBookmarked(!onlyBookmarked)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
              onlyBookmarked
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            묵상 즐겨찾기 ({bookmarkedCount})
          </button>
        </div>
      </div>

      {/* Topic Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        {TOPICS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTopic(t)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              topic === t
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Verses Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-sm text-slate-500">
          선택한 조건에 해당하는 재정 말씀이 없습니다.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((verse) => {
            const memo = verseMemos[verse.id] || { bookmarked: false, note: '' };
            return (
              <article
                key={verse.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-emerald-800 text-sm">{verse.reference}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500 font-medium">{verse.topic}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateVerseMemo(verse.id, {
                          ...memo,
                          bookmarked: !memo.bookmarked,
                        })
                      }
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        memo.bookmarked
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700'
                      }`}
                      title={memo.bookmarked ? '즐겨찾기 해제' : '즐겨찾기 추가'}
                    >
                      <Bookmark
                        className="w-4 h-4"
                        fill={memo.bookmarked ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>

                  <blockquote className="font-serif-kr text-base leading-relaxed text-slate-900">
                    “{verse.text}”
                  </blockquote>

                  <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg px-3.5 py-2.5">
                    {verse.principle}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    나의 묵상 및 재정 적용 메모
                  </label>
                  <input
                    type="text"
                    value={memo.note}
                    onChange={(e) =>
                      onUpdateVerseMemo(verse.id, {
                        ...memo,
                        note: e.target.value,
                      })
                    }
                    placeholder="이 말씀을 삶과 가계부에 어떻게 적용할지 기록하세요..."
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
