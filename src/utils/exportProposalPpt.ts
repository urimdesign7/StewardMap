import PptxGenJS from 'pptxgenjs';
import { StewardshipAppState } from '../types/stewardship';
import { calculateSnowballSchedule, formatKRW, formatYM } from './finance';

export type ScreenCaptureKey =
  | 'dashboard'
  | 'moneymap'
  | 'ledger'
  | 'budget'
  | 'debt'
  | 'ownership';

const COLOR = {
  bg: 'F8FAFC',
  white: 'FFFFFF',
  ink: '0F172A',
  slate700: '334155',
  slate500: '64748B',
  border: 'CBD5E1',
  emerald: '15803D',
  emeraldLight: 'ECFDF5',
  emeraldBorder: 'A7F3D0',
  amber: 'B45309',
  red: 'B91C1C',
};

const FONT = 'Malgun Gothic';

function addSlideHeader(
  slide: PptxGenJS.Slide,
  sectionTag: string,
  title: string,
  slideNum: number
) {
  slide.background = { color: COLOR.bg };

  // Top thin accent bar
  slide.addShape('rect', {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.08,
    fill: { color: COLOR.emerald },
    line: { color: COLOR.emerald, width: 0 },
  });

  slide.addText(sectionTag, {
    x: 0.6,
    y: 0.28,
    w: 9,
    h: 0.25,
    fontFace: FONT,
    fontSize: 10,
    bold: true,
    color: COLOR.emerald,
  });

  slide.addText(title, {
    x: 0.6,
    y: 0.52,
    w: 11.2,
    h: 0.45,
    fontFace: FONT,
    fontSize: 22,
    bold: true,
    color: COLOR.ink,
  });

  slide.addShape('line', {
    x: 0.6,
    y: 1.04,
    w: 12.133,
    h: 0,
    line: { color: COLOR.border, width: 1 },
  });

  // Footer
  slide.addText('청지기 성경적 재정관리 가계부 · 개발 제안서', {
    x: 0.6,
    y: 7.12,
    w: 8,
    h: 0.24,
    fontFace: FONT,
    fontSize: 9,
    color: COLOR.slate500,
  });

  slide.addText(`${slideNum} / 11`, {
    x: 11.5,
    y: 7.12,
    w: 1.233,
    h: 0.24,
    align: 'right',
    fontFace: FONT,
    fontSize: 9,
    color: COLOR.slate500,
  });
}

function addScreenSampleSlide(
  pptx: PptxGenJS,
  options: {
    slideNum: number;
    tag: string;
    title: string;
    subtitle: string;
    bullets: { heading: string; detail: string }[];
    captureDataUrl?: string;
    fallbackLabel: string;
  }
) {
  const slide = pptx.addSlide();
  addSlideHeader(slide, options.tag, options.title, options.slideNum);

  // Left Info Column (3.85")
  slide.addText(options.subtitle, {
    x: 0.6,
    y: 1.22,
    w: 3.8,
    h: 0.65,
    fontFace: FONT,
    fontSize: 11.5,
    color: COLOR.slate700,
    valign: 'top',
  });

  options.bullets.forEach((b, idx) => {
    const cardY = 1.98 + idx * 1.22;
    slide.addShape('roundRect', {
      x: 0.6,
      y: cardY,
      w: 3.8,
      h: 1.08,
      rectRadius: 0.08,
      fill: { color: COLOR.white },
      line: { color: COLOR.border, width: 1 },
    });
    slide.addText(b.heading, {
      x: 0.76,
      y: cardY + 0.12,
      w: 3.48,
      h: 0.26,
      fontFace: FONT,
      fontSize: 11.5,
      bold: true,
      color: COLOR.emerald,
    });
    slide.addText(b.detail, {
      x: 0.76,
      y: cardY + 0.4,
      w: 3.48,
      h: 0.58,
      fontFace: FONT,
      fontSize: 10,
      color: COLOR.slate700,
      valign: 'top',
    });
  });

  // Right Screen Frame (8.1")
  const frameX = 4.65;
  const frameY = 1.22;
  const frameW = 8.08;
  const frameH = 5.65;

  slide.addShape('roundRect', {
    x: frameX,
    y: frameY,
    w: frameW,
    h: frameH,
    rectRadius: 0.1,
    fill: { color: COLOR.white },
    line: { color: COLOR.border, width: 1.2 },
  });

  // Browser chrome strip
  slide.addShape('rect', {
    x: frameX + 0.02,
    y: frameY + 0.02,
    w: frameW - 0.04,
    h: 0.34,
    fill: { color: 'F1F5F9' },
    line: { color: COLOR.border, width: 0.5 },
  });
  slide.addText(`개발화면 샘플 · ${options.fallbackLabel}`, {
    x: frameX + 0.18,
    y: frameY + 0.07,
    w: frameW - 0.36,
    h: 0.24,
    fontFace: FONT,
    fontSize: 9.5,
    bold: true,
    color: COLOR.slate500,
  });

  if (options.captureDataUrl) {
    slide.addImage({
      data: options.captureDataUrl,
      x: frameX + 0.1,
      y: frameY + 0.42,
      w: frameW - 0.2,
      h: frameH - 0.52,
      sizing: { type: 'contain', w: frameW - 0.2, h: frameH - 0.52 },
    });
  } else {
    slide.addText(`[${options.fallbackLabel} 실시간 구현 화면]`, {
      x: frameX + 0.4,
      y: frameY + 2.5,
      w: frameW - 0.8,
      h: 0.6,
      align: 'center',
      fontFace: FONT,
      fontSize: 14,
      color: COLOR.slate500,
    });
  }
}

export async function exportProposalPpt(
  state: StewardshipAppState,
  captures: Partial<Record<ScreenCaptureKey, string>>
) {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in (16:9)
  pptx.title = '청지기 성경적 재정관리 가계부 개발 제안서';
  pptx.subject = 'Biblical Stewardship Financial Management Web App Proposal';
  pptx.author = '청지기 성경적 재정관리 시스템';

  const monthEntries = state.entries.filter((e) => e.date.startsWith(state.selectedMonth));
  const totalIncome = monthEntries
    .filter((e) => e.group === 'income')
    .reduce((acc, e) => acc + e.amount, 0);
  const totalGiving = monthEntries
    .filter((e) => e.group === 'giving')
    .reduce((acc, e) => acc + e.amount, 0);
  const snowball = calculateSnowballSchedule(
    state.debts,
    state.snowballExtraMonthly,
    state.selectedMonth,
    state.snowballMode
  );

  // SLIDE 1: Cover
  const s1 = pptx.addSlide();
  s1.background = { color: COLOR.ink };
  s1.addShape('rect', {
    x: 0,
    y: 0,
    w: 0.22,
    h: 7.5,
    fill: { color: COLOR.emerald },
    line: { color: COLOR.emerald, width: 0 },
  });
  s1.addText('PROJECT DEVELOPMENT PROPOSAL', {
    x: 0.9,
    y: 1.55,
    w: 10,
    h: 0.35,
    fontFace: FONT,
    fontSize: 12,
    bold: true,
    color: '6EE7B7',
  });
  s1.addText('청지기 성경적 재정관리 가계부\n웹 애플리케이션 개발 제안서', {
    x: 0.9,
    y: 2.05,
    w: 11.4,
    h: 1.6,
    fontFace: FONT,
    fontSize: 36,
    bold: true,
    color: COLOR.white,
  });
  s1.addText(
    '캠퍼스 머니맵 · 소유권 양도서 · 30일 가계부 및 계정과목 · 월간 예산/조정 · 부채 눈덩이 전략 · 청지기 서약서 · 재정 말씀 통합 시스템',
    {
      x: 0.9,
      y: 3.85,
      w: 11.2,
      h: 0.7,
      fontFace: FONT,
      fontSize: 15,
      color: 'CBD5E1',
    }
  );
  s1.addShape('line', {
    x: 0.9,
    y: 5.25,
    w: 11.5,
    h: 0,
    line: { color: '334155', width: 1 },
  });
  s1.addText(
    `기준 데이터: ${formatYM(state.selectedMonth)}  |  등록 계정과목: ${state.accounts.length}개  |  핵심 모듈: 8개  |  구현 스택: React · TypeScript · Tailwind CSS`,
    {
      x: 0.9,
      y: 5.55,
      w: 11.5,
      h: 0.4,
      fontFace: FONT,
      fontSize: 11.5,
      color: '94A3B8',
    }
  );

  // SLIDE 2: Background & Purpose + Expected Impact
  const s2 = pptx.addSlide();
  addSlideHeader(s2, '01 · 제안 배경 및 기대 효과', '왜 성경적 청지기 가계부 시스템이 필요한가?', 2);

  s2.addShape('roundRect', {
    x: 0.6,
    y: 1.3,
    w: 5.85,
    h: 5.45,
    rectRadius: 0.1,
    fill: { color: COLOR.white },
    line: { color: COLOR.border, width: 1 },
  });
  s2.addText('제안 배경 및 해결 과제', {
    x: 0.9,
    y: 1.55,
    w: 5.2,
    h: 0.35,
    fontFace: FONT,
    fontSize: 16,
    bold: true,
    color: COLOR.ink,
  });
  const bgPoints = [
    '• 기존 가계부의 한계: 단순 소비 내역 집계에 치우쳐 신앙적 재정 원칙(소유권, 십일조, 자족, 무부채)과 분리됨',
    '• 교육과 실행의 단절: 캠퍼스 머니맵, 소유권 양도서, 서약서 등을 종이로 작성한 뒤 실제 월간 예산·가계부와 연동되지 않음',
    '• 부채 상환 계획 부재: 여러 대출의 이자율·잔액·상환 우선순위를 한눈에 시뮬레이션할 도구 부족',
    '• 목표 사용자: 성경적 재정 훈련을 실천하는 가정, 부부, 교회 재정 소그룹 및 청지기 세미나 참여자',
  ];
  s2.addText(bgPoints.join('\n\n'), {
    x: 0.9,
    y: 2.08,
    w: 5.25,
    h: 4.3,
    fontFace: FONT,
    fontSize: 12.5,
    color: COLOR.slate700,
    valign: 'top',
  });

  s2.addShape('roundRect', {
    x: 6.85,
    y: 1.3,
    w: 5.88,
    h: 5.45,
    rectRadius: 0.1,
    fill: { color: COLOR.emeraldLight },
    line: { color: COLOR.emeraldBorder, width: 1 },
  });
  s2.addText('시스템 도입 기대 효과', {
    x: 7.15,
    y: 1.55,
    w: 5.2,
    h: 0.35,
    fontFace: FONT,
    fontSize: 16,
    bold: true,
    color: COLOR.emerald,
  });
  const impactPoints = [
    '1. 영적 결단과 실제 데이터의 통합\n   소유권 양도서·서약서 완료 상태가 머니맵 진척도에 자동 반영됩니다.',
    '2. 30일 기록 훈련 및 투명한 과목 관리\n   6대 영역과 10대 생활비 과목으로 가정 재정의 흐름을 정밀하게 파악합니다.',
    '3. 부채 눈덩이 전략을 통한 채무 탈출 가속\n   월 추가 상환액에 따른 정확한 완납 예정일과 절감 이자를 실시간 산출합니다.',
    '4. 영기준 예산 편성과 즉시 조정 실행\n   초과 지출 항목을 조정 리스트로 연결하고 원클릭으로 예산에 반영합니다.',
  ];
  s2.addText(impactPoints.join('\n\n'), {
    x: 7.15,
    y: 2.08,
    w: 5.28,
    h: 4.3,
    fontFace: FONT,
    fontSize: 12.5,
    color: COLOR.ink,
    valign: 'top',
  });

  // SLIDE 3: System Architecture (8 Modules)
  const s3 = pptx.addSlide();
  addSlideHeader(s3, '02 · 시스템 아키텍처', '8대 핵심 모듈 통합 구성도', 3);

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

  modules.forEach((m, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const cardX = 0.6 + col * 3.1;
    const cardY = 1.45 + row * 2.65;
    s3.addShape('roundRect', {
      x: cardX,
      y: cardY,
      w: 2.88,
      h: 2.35,
      rectRadius: 0.08,
      fill: { color: COLOR.white },
      line: { color: COLOR.border, width: 1 },
    });
    s3.addText(m.no, {
      x: cardX + 0.18,
      y: cardY + 0.18,
      w: 0.8,
      h: 0.28,
      fontFace: FONT,
      fontSize: 12,
      bold: true,
      color: COLOR.emerald,
    });
    s3.addText(m.name, {
      x: cardX + 0.18,
      y: cardY + 0.5,
      w: 2.52,
      h: 0.4,
      fontFace: FONT,
      fontSize: 14,
      bold: true,
      color: COLOR.ink,
    });
    s3.addText(m.desc, {
      x: cardX + 0.18,
      y: cardY + 1.0,
      w: 2.52,
      h: 1.15,
      fontFace: FONT,
      fontSize: 11,
      color: COLOR.slate700,
      valign: 'top',
    });
  });

  // SLIDE 4: Screen Sample 1 - Dashboard
  addScreenSampleSlide(pptx, {
    slideNum: 4,
    tag: '03 · 개발화면 샘플 ①',
    title: '청지기 재정 현황 통합 대시보드',
    subtitle: '가정의 월간 재정 건전성과 영적 청지기 지표를 첫 화면에서 즉시 점검합니다.',
    bullets: [
      {
        heading: '4대 핵심 재정 지표 (KPI)',
        detail: `이달 수입(${formatKRW(totalIncome)}), 드림·저축(${formatKRW(totalGiving)}), 지출 잔액, 총 부채(${formatKRW(snowball.totalBalance)}) 실시간 집계`,
      },
      {
        heading: '6대 청지기 계정영역 흐름',
        detail: '수입 · 드림/나눔 · 세금/공제 · 저축/투자 · 부채상환 · 생활비의 예산 대비 집행률 시각화',
      },
      {
        heading: '청지기 결단 · 말씀 연동',
        detail: '소유권 양도서/서약서 완료 상태, 미적용 조정 항목 및 오늘의 재정 말씀 바로가기 제공',
      },
    ],
    captureDataUrl: captures.dashboard,
    fallbackLabel: '청지기 재정 현황 (Dashboard)',
  });

  // SLIDE 5: Screen Sample 2 - Compass Money Map
  addScreenSampleSlide(pptx, {
    slideNum: 5,
    tag: '04 · 개발화면 샘플 ②',
    title: '캠퍼스(컴퍼스) 머니맵 5단계 관리',
    subtitle: '성경적 재정 자유를 향한 5개 목적지별 실천 과제를 관리하고 실데이터와 자동 연동합니다.',
    bullets: [
      {
        heading: '실제 가계부·문서 데이터 자동 연동',
        detail: '양도서/서약서 서명, 30일 가계부 기록 일수, 예산 편성, 부채 완납 여부를 자동 체크',
      },
      {
        heading: '단계별 진행률 및 맞춤 목표',
        detail: '우리 가정만의 맞춤 실행 과제를 추가·삭제하고 단계별 달성률을 한눈에 추적',
      },
      {
        heading: '단계별 가정 기도 및 적용 메모',
        detail: '각 목적지마다 하나님의 지혜를 구하는 기도 제목과 실행 계획을 자동 저장',
      },
    ],
    captureDataUrl: captures.moneymap,
    fallbackLabel: '캠퍼스 머니맵 관리 (Money Map)',
  });

  // SLIDE 6: Screen Sample 3 - 30-Day Ledger & Chart of Accounts
  addScreenSampleSlide(pptx, {
    slideNum: 6,
    tag: '05 · 개발화면 샘플 ③',
    title: '30일 청지기 가계부 및 계정과목 관리',
    subtitle: '30일 기록 훈련 매트릭스와 10대 생활비 세부 과목 체계를 완벽히 지원합니다.',
    bullets: [
      {
        heading: '30일 기록 챌린지 매트릭스',
        detail: '1일~30일 기록 여부를 달력형 셀로 확인하고, 날짜 클릭 시 즉시 필터링 및 입력 연동',
      },
      {
        heading: '생활비 10대 세부 계정과목',
        detail: '주거/통신, 보장성보험, 식료품비, 교통비, 교육비, 교육/육아, 의복/미용, 개인/경조/회비, 문화/휴가, 의료/건강',
      },
      {
        heading: '계정과목 삭제 시 연관 자료 보호',
        detail: '사용 중인 과목 삭제 시 연결된 내역·예산·조정 건수를 경고 후 일괄 삭제하며 CSV 내보내기 지원',
      },
    ],
    captureDataUrl: captures.ledger,
    fallbackLabel: '30일 청지기 가계부 · 계정과목',
  });

  // SLIDE 7: Screen Sample 4 - Monthly Budget & Adjustment List
  addScreenSampleSlide(pptx, {
    slideNum: 7,
    tag: '06 · 개발화면 샘플 ④',
    title: '월간 수입·지출 예산 세우기 및 조정 리스트',
    subtitle: '누가복음 14:28의 원리대로 먼저 예산을 세우고, 초과 지출을 즉시 조정합니다.',
    bullets: [
      {
        heading: '영기준(Zero-based) 예산 균형',
        detail: '예상 수입에서 모든 배정 예산을 뺀 미배정 잔액(0원 맞추기)을 실시간 표시',
      },
      {
        heading: '과목별 예산 vs 실제 비교',
        detail: '모든 과목의 예산 입력과 실적 대비 차이를 계산하여 안정·소진 임박·예산 초과 상태를 자동 판별',
      },
      {
        heading: '조정 리스트 및 원클릭 예산 반영',
        detail: '초과 과목을 조정 리스트에 등록하고 ‘예산에 반영’ 클릭 시 월간 목표 예산이 즉시 갱신',
      },
    ],
    captureDataUrl: captures.budget,
    fallbackLabel: '월간 예산 세우기 · 조정 리스트',
  });

  // SLIDE 8: Screen Sample 5 - Debt List & Snowball Strategy
  addScreenSampleSlide(pptx, {
    slideNum: 8,
    tag: '07 · 개발화면 샘플 ⑤',
    title: '개인 부채목록 및 눈덩이(스노우볼) 전략',
    subtitle: '잠언 22:7의 경고에 순종하여 체계적인 상환 우선순위와 조기 완납 로드맵을 제공합니다.',
    bullets: [
      {
        heading: '표준 부채 관리 필드 완비',
        detail: '채권자, 대출잔액, 월상환액, 이자율, 부채완납예정일, 스노우볼 우선순위 관리 및 CSV 출력',
      },
      {
        heading: '눈덩이 / 눈사태 시뮬레이터',
        detail: `월 추가 상환액(${formatKRW(state.snowballExtraMonthly)}) 조절 시 예상 완납일(${formatYM(snowball.debtFreeYM)})과 절감 이자 자동 계산`,
      },
      {
        heading: '원클릭 상환 반영 및 추이 차트',
        detail: '‘상환반영’ 버튼으로 대출 잔액 차감과 가계부 지출 기록을 동시에 처리하고 감소 추이 시각화',
      },
    ],
    captureDataUrl: captures.debt,
    fallbackLabel: '개인 부채목록 · 눈덩이 전략',
  });

  // SLIDE 9: Screen Sample 6 - Ownership Deed, Pledge & Scripture
  addScreenSampleSlide(pptx, {
    slideNum: 9,
    tag: '08 · 개발화면 샘플 ⑥',
    title: '소유권 양도서 · 청지기 서약서 · 재정 말씀',
    subtitle: '신앙 고백 문서의 작성·서명·인쇄와 성경 말씀 묵상을 한 곳에서 지원합니다.',
    bullets: [
      {
        heading: '하나님께 드리는 소유권 양도서',
        detail: '위임 자산 목록 편집, 결단 기도문, 양도인·증인 전자 서명 인장 및 인쇄 최적화 레이아웃 제공',
      },
      {
        heading: '청지기 5대 실천 서약서',
        detail: '하나님의 소유권 인정, 30일 기록, 드림 우선순위, 부채 탈출, 자족과 투명성 서약 확정',
      },
      {
        heading: '주제별 재정 관련 성경 말씀 20선',
        detail: '5개 주제 필터, 키워드 검색, 즐겨찾기 및 구절별 개인 묵상 적용 메모 자동 저장',
      },
    ],
    captureDataUrl: captures.ownership,
    fallbackLabel: '소유권 양도서 · 서약서 · 말씀',
  });

  // SLIDE 10: Technical Architecture & Data Integrity
  const s10 = pptx.addSlide();
  addSlideHeader(s10, '09 · 기술 사양 및 데이터 안전성', '안정적 프론트엔드 구조 및 데이터 보호 설계', 10);

  const techRows: PptxGenJS.TableRow[] = [
    [
      { text: '구분', options: { bold: true, fill: { color: COLOR.ink }, color: COLOR.white } },
      { text: '적용 기술 및 구현 내역', options: { bold: true, fill: { color: COLOR.ink }, color: COLOR.white } },
      { text: '사용자 효용', options: { bold: true, fill: { color: COLOR.ink }, color: COLOR.white } },
    ],
    [
      { text: '프론트엔드 코어' },
      { text: 'React 19, TypeScript, Vite 8, Tailwind CSS v4' },
      { text: '빠른 화면 전환과 반응형 데스크톱·모바일 지원' },
    ],
    [
      { text: '인증 및 데이터 저장' },
      { text: 'Firebase Auth (Google 로그인), Firebase Firestore 실시간 저장, JSON 백업/복원' },
      { text: '계정별 보안 격리 저장 및 PC·모바일 실시간 동기화' },
    ],
    [
      { text: '계정과목 무결성' },
      { text: '사용 중인 계정과목 삭제 시 연관 내역·예산·조정 건수 경고 후 일괄 삭제' },
      { text: '고아 데이터(Orphan Record) 방지 및 안전한 장부 유지' },
    ],
    [
      { text: '수치 및 문서 UI' },
      { text: '고정폭 숫자(tabular-nums), 한국어 명조/고딕 조화, 인쇄(@media print) 지원' },
      { text: '장부 금액 열 정렬 가독성 및 양도서·서약서 실물 출력 가능' },
    ],
  ];

  s10.addTable(techRows, {
    x: 0.6,
    y: 1.4,
    w: 12.133,
    colW: [2.4, 5.4, 4.333],
    fontFace: FONT,
    fontSize: 11.5,
    color: COLOR.ink,
    border: { pt: 1, color: COLOR.border },
    rowH: 0.72,
    valign: 'middle',
  });

  s10.addShape('roundRect', {
    x: 0.6,
    y: 5.35,
    w: 12.133,
    h: 1.35,
    rectRadius: 0.08,
    fill: { color: COLOR.emeraldLight },
    line: { color: COLOR.emeraldBorder, width: 1 },
  });
  s10.addText(
    '검증 완료 현황: TypeScript 정적 타입 검사(tsc --noEmit) 및 Vite 프로덕션 빌드(vite build) 무결성 검증 완료.\n현재 샘플 데이터(2026년 11월 기준)가 탑재되어 즉시 시연 가능하며, 언제든 ‘빈 장부 시작’으로 초기화할 수 있습니다.',
    {
      x: 0.85,
      y: 5.55,
      w: 11.6,
      h: 0.95,
      fontFace: FONT,
      fontSize: 12,
      color: COLOR.ink,
      valign: 'middle',
    }
  );

  // SLIDE 11: Phase 2 Roadmap
  const s11 = pptx.addSlide();
  addSlideHeader(s11, '10 · 향후 고도화 제안 (Phase 2)', '단계별 확장 로드맵', 11);

  const phases = [
    {
      step: '확장 01',
      title: '클라우드 계정 및 가족 실시간 동기화',
      items: [
        '• Firebase / PostgreSQL 기반 사용자 인증 도입',
        '• 부부·가족 구성원 간 PC·모바일 실시간 가계부 공동 편집',
        '• 기기 변경 시 자동 클라우드 복원',
      ],
    },
    {
      step: '확장 02',
      title: '교회·소그룹 재정 코칭 대시보드',
      items: [
        '• 재정 소그룹 리더용 그룹 진척도 모니터링',
        '• 머니맵 단계별 성취 현황 및 30일 완주 챌린지',
        '• 익명화된 비율 기반 1:1 재정 멘토링 지원',
      ],
    },
    {
      step: '확장 03',
      title: '금융 내역 자동 연동 및 연간 결산 PDF',
      items: [
        '• 은행·카드사 엑셀/CSV 내역 업로드 시 계정과목 자동 매핑',
        '• 연간 십일조·구제·저축·부채 감축 성과 리포트 생성',
        '• PWA 모바일 앱 설치 및 일일 기록 알림 기능',
      ],
    },
  ];

  phases.forEach((p, idx) => {
    const x = 0.6 + idx * 4.15;
    s11.addShape('roundRect', {
      x,
      y: 1.5,
      w: 3.83,
      h: 4.9,
      rectRadius: 0.1,
      fill: { color: COLOR.white },
      line: { color: COLOR.border, width: 1 },
    });
    s11.addText(p.step, {
      x: x + 0.25,
      y: 1.8,
      w: 3.3,
      h: 0.3,
      fontFace: FONT,
      fontSize: 11,
      bold: true,
      color: COLOR.emerald,
    });
    s11.addText(p.title, {
      x: x + 0.25,
      y: 2.15,
      w: 3.3,
      h: 0.75,
      fontFace: FONT,
      fontSize: 15,
      bold: true,
      color: COLOR.ink,
    });
    s11.addShape('line', {
      x: x + 0.25,
      y: 3.0,
      w: 3.3,
      h: 0,
      line: { color: COLOR.border, width: 1 },
    });
    s11.addText(p.items.join('\n\n'), {
      x: x + 0.25,
      y: 3.25,
      w: 3.3,
      h: 2.8,
      fontFace: FONT,
      fontSize: 11.5,
      color: COLOR.slate700,
      valign: 'top',
    });
  });

  const fileName = `청지기_성경적_재정관리_개발제안서_${state.selectedMonth}.pptx`;
  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return { blobUrl, fileName };
}
