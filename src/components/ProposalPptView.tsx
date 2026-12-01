import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  MonitorPlay,
  Printer,
} from 'lucide-react';
import { StewardshipAppState } from '../types/stewardship';
import { exportProposalPpt, ScreenCaptureKey } from '../utils/exportProposalPpt';
import { calculateSnowballSchedule, formatKRW, formatYM } from '../utils/finance';
import { BudgetView } from './BudgetView';
import { DashboardView } from './DashboardView';
import { DebtSnowballView } from './DebtSnowballView';
import { LedgerView } from './LedgerView';
import { MoneyMapView } from './MoneyMapView';
import { OwnershipDeedView } from './OwnershipDeedView';

interface ProposalPptViewProps {
  state: StewardshipAppState;
  recordedDaysCount: number;
}

const noop = () => {};

const SLIDE_TITLES = [
  '01. 표지 · 개발 제안서',
  '02. 제안 배경 및 기대 효과',
  '03. 8대 핵심 모듈 아키텍처',
  '04. [샘플 ①] 청지기 재정 현황',
  '05. [샘플 ②] 캠퍼스 머니맵 관리',
  '06. [샘플 ③] 30일 가계부·계정과목',
  '07. [샘플 ④] 월간 예산·조정 리스트',
  '08. [샘플 ⑤] 부채목록·눈덩이 전략',
  '09. [샘플 ⑥] 양도서·서약서·말씀',
  '10. 기술 사양 및 데이터 안전성',
  '11. 향후 고도화 로드맵 (Phase 2)',
];

const ScaledLivePreview: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => {
  return (
    <div className="border border-slate-300 rounded-xl bg-white overflow-hidden flex flex-col h-full">
      <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-600 shrink-0">
        <span className="font-semibold">개발화면 샘플 · {label}</span>
        <span className="font-mono-num text-slate-400">Live App Viewport</span>
      </div>
      <div className="relative flex-1 bg-slate-50 overflow-hidden min-h-[260px]">
        <div
          className="origin-top-left pointer-events-none select-none w-[1180px] p-6 bg-slate-50"
          style={{ transform: 'scale(0.54)' }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

export const ProposalPptView: React.FC<ProposalPptViewProps> = ({
  state,
  recordedDaysCount,
}) => {
  const [viewMode, setViewMode] = useState<'presenter' | 'all'>('presenter');
  const [currentSlide, setCurrentSlide] = useState(0); // 0..10
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [readyFile, setReadyFile] = useState<{ blobUrl: string; fileName: string } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const captureRefs = useRef<Record<ScreenCaptureKey, HTMLDivElement | null>>({
    dashboard: null,
    moneymap: null,
    ledger: null,
    budget: null,
    debt: null,
    ownership: null,
  });

  const monthEntries = useMemo(
    () => state.entries.filter((e) => e.date.startsWith(state.selectedMonth)),
    [state.entries, state.selectedMonth]
  );

  const totalIncome = monthEntries
    .filter((e) => e.group === 'income')
    .reduce((acc, e) => acc + e.amount, 0);
  const totalGiving = monthEntries
    .filter((e) => e.group === 'giving')
    .reduce((acc, e) => acc + e.amount, 0);

  const snowball = useMemo(
    () =>
      calculateSnowballSchedule(
        state.debts,
        state.snowballExtraMonthly,
        state.selectedMonth,
        state.snowballMode
      ),
    [state.debts, state.snowballExtraMonthly, state.selectedMonth, state.snowballMode]
  );

  const handleDownloadPptx = async () => {
    setIsExporting(true);
    setExportError(null);
    if (readyFile?.blobUrl) {
      URL.revokeObjectURL(readyFile.blobUrl);
      setReadyFile(null);
    }
    setExportProgress('개발화면 샘플 준비 중...');

    // Allow offscreen capture stage to mount cleanly
    await new Promise((r) => setTimeout(r, 220));

    const keys: ScreenCaptureKey[] = [
      'dashboard',
      'moneymap',
      'ledger',
      'budget',
      'debt',
      'ownership',
    ];
    const captures: Partial<Record<ScreenCaptureKey, string>> = {};

    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      setExportProgress(`개발화면 캡처 중 (${i + 1}/${keys.length})...`);
      const node = captureRefs.current[k];
      if (node) {
        try {
          const dataUrl = await toPng(node, {
            width: 1180,
            height: 740,
            pixelRatio: 1.5,
            skipFonts: true,
            backgroundColor: '#f8fafc',
          });
          captures[k] = dataUrl;
        } catch {
          // Fallback handled gracefully inside exportProposalPpt
        }
      }
    }

    setExportProgress('PowerPoint(.pptx) 파일 생성 중...');
    try {
      const result = await exportProposalPpt(state, captures);
      setReadyFile(result);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `PPTX 생성 중 오류가 발생했습니다: ${err.message}`
          : 'PPTX 파일 생성 중 오류가 발생했습니다.'
      );
    } finally {
      setIsExporting(false);
      setExportProgress('');
    }
  };

  const renderLiveModule = (key: ScreenCaptureKey) => {
    switch (key) {
      case 'dashboard':
        return (
          <DashboardView
            state={state}
            onNavigate={noop}
            onQuickAddEntry={noop}
            recordedDaysCount={recordedDaysCount}
          />
        );
      case 'moneymap':
        return (
          <MoneyMapView
            state={state}
            recordedDaysCount={recordedDaysCount}
            onUpdateMoneyMap={noop}
            onNavigate={noop}
          />
        );
      case 'ledger':
        return (
          <LedgerView
            state={state}
            onAddEntry={noop}
            onUpdateEntry={noop}
            onDeleteEntry={noop}
            onAddAccount={noop}
            onUpdateAccount={noop}
            onDeleteAccount={noop}
          />
        );
      case 'budget':
        return (
          <BudgetView
            state={state}
            onUpdateBudgetCell={noop}
            onCopyPreviousBudget={noop}
            onAddAdjustment={noop}
            onToggleAdjustmentApply={noop}
            onDeleteAdjustment={noop}
          />
        );
      case 'debt':
        return (
          <DebtSnowballView
            state={state}
            onAddDebt={noop}
            onUpdateDebt={noop}
            onDeleteDebt={noop}
            onRecordPayment={noop}
            onChangeSnowballExtra={noop}
            onChangeSnowballMode={noop}
          />
        );
      case 'ownership':
        return <OwnershipDeedView deed={state.ownershipDeed} onUpdateDeed={noop} />;
    }
  };

  const renderSlide = (index: number) => {
    const SlideFrame: React.FC<{
      tag: string;
      title: string;
      children: React.ReactNode;
    }> = ({ tag, title, children }) => (
      <div className="bg-slate-50 border border-slate-300 rounded-2xl overflow-hidden shadow-xs aspect-[16/9] flex flex-col justify-between">
        <div className="h-1.5 bg-emerald-700 w-full shrink-0" />
        <div className="px-6 sm:px-8 pt-4 pb-3 border-b border-slate-200 bg-slate-50 shrink-0">
          <p className="text-[11px] font-bold text-emerald-700">{tag}</p>
          <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">{title}</h3>
        </div>
        <div className="flex-1 px-6 sm:px-8 py-5 overflow-hidden">{children}</div>
        <div className="px-6 sm:px-8 py-2.5 border-t border-slate-200 bg-white flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <span>청지기 성경적 재정관리 가계부 · 개발 제안서</span>
          <span className="font-mono-num">{index + 1} / 11</span>
        </div>
      </div>
    );

    if (index === 0) {
      return (
        <div className="bg-slate-900 text-white rounded-2xl overflow-hidden aspect-[16/9] flex relative border border-slate-800">
          <div className="w-3 bg-emerald-600 shrink-0" />
          <div className="flex-1 p-8 sm:p-12 flex flex-col justify-between">
            <div className="space-y-4 mt-4 sm:mt-8">
              <p className="text-xs font-semibold tracking-widest text-emerald-300">
                PROJECT DEVELOPMENT PROPOSAL
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold leading-tight">
                청지기 성경적 재정관리 가계부
                <br />웹 애플리케이션 개발 제안서
              </h2>
              <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
                캠퍼스 머니맵 · 소유권 양도서 · 30일 가계부 및 계정과목 · 월간 예산/조정 · 부채 눈덩이 전략 · 청지기 서약서 · 재정 말씀 통합 시스템
              </p>
            </div>

            <div className="border-t border-slate-700 pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400 font-mono-num">
              <span>기준 데이터: {formatYM(state.selectedMonth)}</span>
              <span>등록 계정과목: {state.accounts.length}개</span>
              <span>핵심 모듈: 8개</span>
              <span>기술 스택: React 19 · TypeScript · Tailwind CSS</span>
            </div>
          </div>
        </div>
      );
    }

    if (index === 1) {
      return (
        <SlideFrame
          tag="01 · 제안 배경 및 기대 효과"
          title="왜 성경적 청지기 가계부 시스템이 필요한가?"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 h-full">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h4 className="text-sm font-bold text-slate-900">제안 배경 및 해결 과제</h4>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <li>
                  · <strong>기존 가계부의 한계:</strong> 단순 지출 통계 중심이라 신앙적 재정 원칙(소유권, 십일조, 자족, 무부채)과 분리됨
                </li>
                <li>
                  · <strong>교육과 실행의 단절:</strong> 머니맵, 소유권 양도서, 서약서를 종이로 작성한 뒤 실제 예산·장부와 연동되지 않음
                </li>
                <li>
                  · <strong>부채 상환 계획 부재:</strong> 여러 대출의 잔액·이자율·우선순위를 시뮬레이션할 도구 부족
                </li>
                <li>
                  · <strong>목표 사용자:</strong> 성경적 재정 훈련을 실천하는 가정, 부부, 교회 재정 소그룹 참여자
                </li>
              </ul>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3">
              <h4 className="text-sm font-bold text-emerald-800">시스템 도입 기대 효과</h4>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-800 leading-relaxed">
                <li>
                  <strong>1. 영적 결단과 데이터의 통합:</strong> 소유권 양도서·서약서 완료 상태가 머니맵 진척도에 자동 반영
                </li>
                <li>
                  <strong>2. 30일 기록 훈련 및 과목 관리:</strong> 6대 영역과 10대 생활비 과목으로 소비 흐름을 정밀하게 파악
                </li>
                <li>
                  <strong>3. 부채 눈덩이 전략 가속:</strong> 월 추가 상환액에 따른 완납 예정일과 이자 절감액 실시간 산출
                </li>
                <li>
                  <strong>4. 영기준 예산 편성과 즉시 조정:</strong> 초과 지출 항목을 조정 리스트로 연결해 원클릭 예산 반영
                </li>
              </ul>
            </div>
          </div>
        </SlideFrame>
      );
    }

    if (index === 2) {
      const modules = [
        { no: '01', name: '청지기 재정 현황', desc: '수입·드림·저축·부채·생활비 KPI 및 6대 영역 집행률 통합 대시보드' },
        { no: '02', name: '캠퍼스 머니맵 관리', desc: '5단계 목적지 로드맵, 자동 연동 마일스톤, 가정 맞춤 과제 및 기도 메모' },
        { no: '03', name: '30일 가계부·계정과목', desc: '30일 기록 매트릭스, 6대 영역·10대 생활비 과목 CRUD 및 일괄 삭제 보호' },
        { no: '04', name: '월간 예산·조정 리스트', desc: '영기준(0원) 예산 편성, 실제 집행 비교, 조정 항목 원클릭 예산 반영' },
        { no: '05', name: '부채목록·눈덩이 전략', desc: '채권자·잔액·이자율 관리 및 눈덩이/눈사태 완납일·이자 절감 시뮬레이션' },
        { no: '06', name: '소유권 양도서', desc: '위임 자산 목록, 결단 기도문, 전자 서명(인장) 및 문서 인쇄 지원' },
        { no: '07', name: '청지기 서약서', desc: '5대 실천 조항 체크, 가족 다짐 기록, 서약 확정 및 문서 인쇄 지원' },
        { no: '08', name: '재정관련 성경 말씀', desc: '5대 주제별 20구절, 장절·키워드 검색, 즐겨찾기 및 개인 묵상 메모' },
      ];
      return (
        <SlideFrame tag="02 · 시스템 아키텍처" title="8대 핵심 모듈 통합 구성도">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 h-full">
            {modules.map((m) => (
              <div
                key={m.no}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between"
              >
                <div>
                  <span className="text-xs font-mono-num font-bold text-emerald-700">{m.no}</span>
                  <h4 className="text-sm font-bold text-slate-900 mt-1">{m.name}</h4>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed mt-2">{m.desc}</p>
              </div>
            ))}
          </div>
        </SlideFrame>
      );
    }

    const sampleConfigs: Record<
      number,
      {
        key: ScreenCaptureKey;
        tag: string;
        title: string;
        subtitle: string;
        label: string;
        bullets: { heading: string; detail: string }[];
      }
    > = {
      3: {
        key: 'dashboard',
        tag: '03 · 개발화면 샘플 ①',
        title: '청지기 재정 현황 통합 대시보드',
        subtitle: '가정의 월간 재정 건전성과 영적 청지기 지표를 첫 화면에서 즉시 점검합니다.',
        label: '청지기 재정 현황',
        bullets: [
          {
            heading: '4대 핵심 재정 지표 (KPI)',
            detail: `이달 수입(${formatKRW(totalIncome)}), 드림·저축(${formatKRW(totalGiving)}), 지출 잔액, 총 부채(${formatKRW(snowball.totalBalance)}) 실시간 집계`,
          },
          {
            heading: '6대 청지기 계정영역 흐름',
            detail: '수입 · 드림/나눔 · 세금/공제 · 저축/투자 · 부채상환 · 생활비 집행률 시각화',
          },
          {
            heading: '청지기 결단 · 말씀 연동',
            detail: '양도서/서약서 완료 상태, 미적용 조정 항목 및 오늘의 말씀 바로가기',
          },
        ],
      },
      4: {
        key: 'moneymap',
        tag: '04 · 개발화면 샘플 ②',
        title: '캠퍼스(컴퍼스) 머니맵 5단계 관리',
        subtitle: '성경적 재정 자유를 향한 5개 목적지별 실천 과제를 관리하고 실데이터와 자동 연동합니다.',
        label: '캠퍼스 머니맵 관리',
        bullets: [
          {
            heading: '실제 데이터 자동 연동',
            detail: '양도서·서약서 서명, 30일 기록 일수, 예산 수립, 부채 완납 여부 자동 반영',
          },
          {
            heading: '단계별 진행률 · 맞춤 목표',
            detail: '가정 맞춤 실행 과제를 추가·삭제하고 전체 달성률 실시간 추적',
          },
          {
            heading: '가정 기도 및 적용 메모',
            detail: '각 단계마다 하나님의 지혜를 구하는 기도 제목과 실행 메모 저장',
          },
        ],
      },
      5: {
        key: 'ledger',
        tag: '05 · 개발화면 샘플 ③',
        title: '30일 청지기 가계부 및 계정과목 관리',
        subtitle: '30일 기록 훈련 매트릭스와 10대 생활비 세부 과목 체계를 완벽히 지원합니다.',
        label: '30일 가계부 · 계정과목',
        bullets: [
          {
            heading: '30일 기록 챌린지 매트릭스',
            detail: '1일~30일 기록 여부를 달력형 셀로 확인하고 날짜별 즉시 필터링·입력 연동',
          },
          {
            heading: '생활비 10대 세부 과목 완비',
            detail: '주거/통신, 보장성보험, 식료품비, 교통비, 교육비, 교육/육아, 의복/미용, 개인/경조/회비, 문화/휴가, 의료/건강',
          },
          {
            heading: '삭제 시 연관 자료 일괄 보호',
            detail: '사용 중 과목 삭제 시 연결된 내역·예산·조정 건수 경고 후 일괄 삭제 및 CSV 내보내기',
          },
        ],
      },
      6: {
        key: 'budget',
        tag: '06 · 개발화면 샘플 ④',
        title: '월간 수입·지출 예산 세우기 및 조정 리스트',
        subtitle: '누가복음 14:28의 원리대로 먼저 예산을 세우고, 초과 지출을 즉시 조정합니다.',
        label: '월간 예산 · 조정 리스트',
        bullets: [
          {
            heading: '영기준(Zero-based) 예산 균형',
            detail: '예상 수입에서 모든 배정 예산을 뺀 미배정 잔액(0원 맞추기) 실시간 표시',
          },
          {
            heading: '과목별 예산 vs 실제 비교',
            detail: '안정 범위·소진 임박·예산 초과 상태를 자동 판별해 조정 등록 연결',
          },
          {
            heading: '조정 리스트 원클릭 예산 반영',
            detail: '‘예산에 반영’ 클릭 시 목표 예산액이 월간 예산표에 즉시 적용',
          },
        ],
      },
      7: {
        key: 'debt',
        tag: '07 · 개발화면 샘플 ⑤',
        title: '개인 부채목록 및 눈덩이(스노우볼) 전략',
        subtitle: '잠언 22:7의 경고에 순종하여 체계적인 상환 우선순위와 조기 완납 로드맵을 제공합니다.',
        label: '개인 부채목록 · 눈덩이 전략',
        bullets: [
          {
            heading: '표준 부채 관리 필드 완비',
            detail: '채권자, 대출잔액, 월상환액, 이자율, 부채완납예정일, 스노우볼 우선순위 관리',
          },
          {
            heading: '눈덩이 / 눈사태 시뮬레이터',
            detail: `월 추가 상환액(${formatKRW(state.snowballExtraMonthly)}) 조절 시 예상 완납일(${formatYM(snowball.debtFreeYM)}) 및 절감 이자 산출`,
          },
          {
            heading: '원클릭 상환 반영 및 추이 차트',
            detail: '‘상환반영’ 클릭 시 대출 잔액 차감과 가계부 지출 기록을 동시에 처리',
          },
        ],
      },
      8: {
        key: 'ownership',
        tag: '08 · 개발화면 샘플 ⑥',
        title: '소유권 양도서 · 청지기 서약서 · 재정 말씀',
        subtitle: '신앙 고백 문서의 작성·서명·인쇄와 성경 말씀 묵상을 한 곳에서 지원합니다.',
        label: '소유권 양도서',
        bullets: [
          {
            heading: '하나님께 드리는 소유권 양도서',
            detail: '위임 자산 목록 편집, 결단 기도문, 전자 서명 인장 및 인쇄 최적화 레이아웃',
          },
          {
            heading: '청지기 5대 실천 서약서',
            detail: '하나님의 소유권 인정, 30일 기록, 드림 우선순위, 부채 탈출, 자족 서약 확정',
          },
          {
            heading: '주제별 재정 관련 성경 말씀 20선',
            detail: '5개 주제 필터, 검색, 즐겨찾기 및 구절별 개인 묵상 적용 메모 저장',
          },
        ],
      },
    };

    if (sampleConfigs[index]) {
      const cfg = sampleConfigs[index];
      return (
        <SlideFrame tag={cfg.tag} title={cfg.title}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
            <div className="lg:col-span-4 flex flex-col justify-between gap-2.5">
              <p className="text-xs text-slate-600 leading-relaxed">{cfg.subtitle}</p>
              <div className="space-y-2.5 flex-1 flex flex-col justify-center">
                {cfg.bullets.map((b) => (
                  <div
                    key={b.heading}
                    className="bg-white border border-slate-200 rounded-lg p-3 space-y-1"
                  >
                    <p className="text-xs font-bold text-emerald-700">{b.heading}</p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{b.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8 h-full">
              <ScaledLivePreview label={cfg.label}>
                {renderLiveModule(cfg.key)}
              </ScaledLivePreview>
            </div>
          </div>
        </SlideFrame>
      );
    }

    if (index === 9) {
      return (
        <SlideFrame
          tag="09 · 기술 사양 및 데이터 안전성"
          title="안정적 프론트엔드 구조 및 데이터 보호 설계"
        >
          <div className="flex flex-col justify-between h-full gap-4">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="py-2.5 px-4 text-left font-semibold">구분</th>
                    <th className="py-2.5 px-4 text-left font-semibold">적용 기술 및 구현 내역</th>
                    <th className="py-2.5 px-4 text-left font-semibold">사용자 효용</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">프론트엔드 코어</td>
                    <td className="py-2.5 px-4 text-slate-700">React 19, TypeScript, Vite 8, Tailwind CSS v4</td>
                    <td className="py-2.5 px-4 text-slate-600">빠른 화면 전환과 반응형 데스크톱·모바일 지원</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">인증 및 데이터 저장</td>
                    <td className="py-2.5 px-4 text-slate-700">Firebase Auth (Google 로그인), Firebase Firestore 실시간 저장, JSON 백업/복원</td>
                    <td className="py-2.5 px-4 text-slate-600">계정별 보안 격리 저장 및 PC·모바일 실시간 동기화</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">계정과목 무결성</td>
                    <td className="py-2.5 px-4 text-slate-700">사용 중 과목 삭제 시 연관 내역·예산·조정 경고 후 일괄 삭제</td>
                    <td className="py-2.5 px-4 text-slate-600">고아 데이터(Orphan Record) 방지 및 안전한 장부 유지</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">수치 및 문서 UI</td>
                    <td className="py-2.5 px-4 text-slate-700">고정폭 숫자(tabular-nums), 명조/고딕 조화, 인쇄(@media print)</td>
                    <td className="py-2.5 px-4 text-slate-600">장부 금액 열 정렬 가독성 및 양도서·서약서 실물 출력</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-slate-800 leading-relaxed">
              <strong>검증 완료 현황:</strong> TypeScript 정적 타입 검사(tsc --noEmit) 및 Vite 프로덕션 빌드 검증 완료. 현재 샘플 데이터({formatYM(state.selectedMonth)})가 탑재되어 즉시 시연 가능하며 ‘빈 장부 시작’으로 언제든 초기화할 수 있습니다.
            </div>
          </div>
        </SlideFrame>
      );
    }

    // index === 10
    const phases = [
      {
        step: '확장 01',
        title: '클라우드 계정 및 가족 실시간 동기화',
        items: [
          '사용자 인증(로그인) 및 클라우드 DB 연동',
          '부부·가족 간 PC·모바일 실시간 가계부 공동 편집',
          '기기 변경 시 자동 클라우드 데이터 복원',
        ],
      },
      {
        step: '확장 02',
        title: '교회·소그룹 재정 코칭 대시보드',
        items: [
          '재정 소그룹 리더용 그룹 진척도 모니터링',
          '머니맵 단계별 성취 현황 및 30일 완주 챌린지',
          '익명화된 비율 지표 기반 1:1 재정 멘토링',
        ],
      },
      {
        step: '확장 03',
        title: '금융 내역 자동 연동 및 연간 결산 PDF',
        items: [
          '은행·카드사 엑셀/CSV 업로드 시 계정과목 자동 매핑',
          '연간 십일조·구제·저축·부채 감축 성과 리포트',
          'PWA 모바일 앱 설치 및 일일 기록 알림 지원',
        ],
      },
    ];
    return (
      <SlideFrame tag="10 · 향후 고도화 제안 (Phase 2)" title="단계별 확장 로드맵">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 h-full">
          {phases.map((p) => (
            <div
              key={p.step}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div className="space-y-2 border-b border-slate-200 pb-3">
                <span className="text-xs font-bold text-emerald-700">{p.step}</span>
                <h4 className="text-base font-bold text-slate-900">{p.title}</h4>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 flex-1 pt-3">
                {p.items.map((it) => (
                  <li key={it}>· {it}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </SlideFrame>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5 no-print">
        <div>
          <p className="text-xs font-medium text-emerald-700">PROPOSAL PRESENTATION DECK</p>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">
            개발 제안서 PPT 및 개발화면 샘플
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            제안서 전체 11장 슬라이드를 미리보고, 실제 구현된 6개 화면 샘플이 포함된 PowerPoint(.pptx) 파일로 바로 다운로드할 수 있습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('presenter')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                viewMode === 'presenter' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              슬라이드 보기
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                viewMode === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              전체 11장 보기
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setViewMode('all');
              setTimeout(() => window.print(), 150);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            인쇄 / PDF
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownloadPptx}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {isExporting ? exportProgress : 'PPTX 파일 다운로드 (.pptx)'}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-800 no-print">
          {exportError}
        </div>
      )}

      {readyFile && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs no-print">
          <span className="text-emerald-900 font-medium">
            PowerPoint 파일이 준비되었습니다. 자동 다운로드가 시작되지 않으면 우측 버튼을 눌러 저장하세요.
          </span>
          <a
            href={readyFile.blobUrl}
            download={readyFile.fileName}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 text-white font-semibold rounded-lg hover:bg-emerald-800 whitespace-nowrap self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            {readyFile.fileName} 저장
          </a>
        </div>
      )}

      {/* Slide Presentation Content */}
      {viewMode === 'presenter' ? (
        <div className="space-y-4">
          {/* Active Slide */}
          <div className="max-w-5xl mx-auto">{renderSlide(currentSlide)}</div>

          {/* Controls + Slide Index Strip */}
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 no-print">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentSlide === 0}
                onClick={() => setCurrentSlide((c) => Math.max(0, c - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                이전
              </button>
              <span className="text-xs font-mono-num font-semibold text-slate-800 px-2">
                {currentSlide + 1} / {SLIDE_TITLES.length}
              </span>
              <button
                type="button"
                disabled={currentSlide === SLIDE_TITLES.length - 1}
                onClick={() => setCurrentSlide((c) => Math.min(SLIDE_TITLES.length - 1, c + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                다음
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
              {SLIDE_TITLES.map((title, idx) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => setCurrentSlide(idx)}
                  title={title}
                  className={`px-2.5 py-1 text-[11px] font-mono-num rounded-md border whitespace-nowrap shrink-0 cursor-pointer ${
                    currentSlide === idx
                      ? 'bg-emerald-700 text-white border-emerald-700 font-semibold'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8 max-w-5xl mx-auto">
          {SLIDE_TITLES.map((title, idx) => (
            <div key={title} className="space-y-2 break-after-page">
              <p className="text-xs font-semibold text-slate-500 no-print">{title}</p>
              {renderSlide(idx)}
            </div>
          ))}
        </div>
      )}

      {/* Offscreen High-Res Capture Stage for PPTX Screenshot Embedding */}
      {isExporting && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-12000px',
            top: 0,
            width: '1180px',
            pointerEvents: 'none',
            zIndex: -1,
          }}
        >
          {(
            ['dashboard', 'moneymap', 'ledger', 'budget', 'debt', 'ownership'] as ScreenCaptureKey[]
          ).map((key) => (
            <div
              key={key}
              ref={(el) => {
                captureRefs.current[key] = el;
              }}
              style={{ width: '1180px', height: '740px' }}
              className="bg-slate-50 p-6 overflow-hidden"
            >
              {renderLiveModule(key)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
