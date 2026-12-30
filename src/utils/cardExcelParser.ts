import * as XLSX from 'xlsx';
import {
  AccountCategory,
  LedgerEntry,
  MajorGroupKey,
  PaymentMethod,
  PaymentMethodItem,
} from '../types/stewardship';

export interface CardColumnMapping {
  dateIdx: number;
  descriptionIdx: number;
  amountIdx: number;
  categoryIdx: number;
  cardNameIdx: number;
  statusIdx: number;
}

export interface ParsedCardSheet {
  fileName: string;
  sheetName: string;
  detectedIssuer: string;
  inferredYear: number;
  headerRowIndex: number;
  headers: string[];
  rawRows: unknown[][];
  mapping: CardColumnMapping;
}

export interface AutoJournalizedRow {
  rowId: string;
  sourceRowNumber: number;
  date: string;
  description: string;
  categoryHint: string;
  cardName: string;
  amount: number;
  group: MajorGroupKey;
  accountId: string;
  paymentMethod: PaymentMethod;
  paymentMethodId?: string;
  memo: string;
  selected: boolean;
  isCancelled: boolean;
  isDuplicate: boolean;
  confidence: 'high' | 'medium' | 'fallback';
  matchedKeyword?: string;
}

interface JournalizeRule {
  group: MajorGroupKey;
  preferredAccountId: string;
  accountNameKeywords: string[];
  keywords: string[];
}

const JOURNALIZE_RULES: JournalizeRule[] = [
  {
    group: 'giving',
    preferredAccountId: 'giv-tithe',
    accountNameKeywords: ['십일조'],
    keywords: ['십일조'],
  },
  {
    group: 'giving',
    preferredAccountId: 'giv-offering',
    accountNameKeywords: ['헌금', '감사'],
    keywords: ['주일헌금', '감사헌금', '선교헌금', '교회헌금', '헌금'],
  },
  {
    group: 'giving',
    preferredAccountId: 'giv-mission',
    accountNameKeywords: ['선교', '구제', '나눔'],
    keywords: [
      '월드비전',
      '굿네이버스',
      '컴패션',
      '기아대책',
      '유니세프',
      '세이브더칠드런',
      '적십자',
      '구세군',
      '선교',
      '후원',
      '기부',
      '복지관',
      '자선',
    ],
  },
  {
    group: 'tax',
    preferredAccountId: 'tax-insurance',
    accountNameKeywords: ['국민연금', '건강보험', '4대'],
    keywords: ['국민연금', '건강보험', '고용보험', '산재보험', '4대보험'],
  },
  {
    group: 'tax',
    preferredAccountId: 'tax-income',
    accountNameKeywords: ['소득세', '지방세', '세금'],
    keywords: [
      '국세',
      '지방세',
      '위택스',
      '이택스',
      '홈택스',
      '세무서',
      '자동차세',
      '재산세',
      '주민세',
      '취득세',
      '소득세',
      '인지세',
      '세금',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-medical',
    accountNameKeywords: ['의료', '건강'],
    keywords: [
      '병원',
      '의원',
      '치과',
      '한의원',
      '한방',
      '안과',
      '피부과',
      '내과',
      '외과',
      '소아과',
      '정형외과',
      '이비인후과',
      '산부인과',
      '신경과',
      '비뇨기과',
      '약국',
      '메디컬',
      '클리닉',
      '건강검진',
      '보건소',
      '정관장',
      '의료',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-insurance',
    accountNameKeywords: ['보장성보험', '보험'],
    keywords: [
      '삼성화재',
      '현대해상',
      'db손해',
      'kb손해',
      '메리츠화재',
      '한화손해',
      '흥국화재',
      '롯데손해',
      '삼성생명',
      '교보생명',
      '한화생명',
      '신한라이프',
      '우체국보험',
      '농협생명',
      '자동차보험',
      '실손',
      '보험료',
      '보험',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-housing',
    accountNameKeywords: ['주거', '통신'],
    keywords: [
      'sk텔레콤',
      'skt',
      'kt통신',
      'lg유플러스',
      'lgu+',
      '알뜰폰',
      '통신요금',
      '통신비',
      '휴대폰',
      '인터넷',
      '관리비',
      '아파트',
      '한국전력',
      '한전',
      '전기요금',
      '도시가스',
      '삼천리',
      '예스코',
      '상하수도',
      '수도요금',
      '월세',
      '임대료',
      '오늘의집',
      '이케아',
      '한샘',
      '가구',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-transport',
    accountNameKeywords: ['교통'],
    keywords: [
      '주유소',
      'gs칼텍스',
      'sk에너지',
      '에쓰오일',
      's-oil',
      '현대오일뱅크',
      '알뜰주유',
      '충전소',
      '전기차충전',
      '하이패스',
      '도로공사',
      '톨게이트',
      '통행료',
      '코레일',
      'ktx',
      'srt',
      '철도',
      '지하철',
      '버스',
      '티머니',
      '캐시비',
      '택시',
      '카카오t',
      '우버',
      '쏘카',
      '그린카',
      '주차장',
      '주차',
      '정비',
      '공업사',
      '오토큐',
      '블루핸즈',
      '스피드메이트',
      '세차',
      '대한항공',
      '아시아나',
      '진에어',
      '제주항공',
      '티웨이',
      '교통',
      '주유',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-childcare',
    accountNameKeywords: ['육아'],
    keywords: [
      '어린이집',
      '유치원',
      '놀이학교',
      '학습지',
      '눈높이',
      '구몬',
      '웅진',
      '빨간펜',
      '태권도',
      '피아노학원',
      '미술학원',
      '영어학원',
      '수학학원',
      '보습학원',
      '학원',
      '키즈카페',
      '유아',
      '육아',
      '기저귀',
      '분유',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-education',
    accountNameKeywords: ['교육비', '교육'],
    keywords: [
      '교보문고',
      '영풍문고',
      '알라딘',
      '예스24',
      'yes24',
      '서점',
      '도서',
      '클래스101',
      '인프런',
      '패스트캠퍼스',
      '스터디',
      '세미나',
      '강의',
      '자격증',
      '등록금',
      '대학교',
      '대학원',
      '교육',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-clothing',
    accountNameKeywords: ['의복', '미용'],
    keywords: [
      '유니클로',
      '자라',
      'zara',
      '무신사',
      '에이블리',
      '지그재그',
      '스파오',
      '탑텐',
      '에잇세컨즈',
      '백화점',
      '아울렛',
      '나이키',
      '아디다스',
      '뉴발란스',
      'abc마트',
      '신발',
      '의류',
      '패션',
      '세탁',
      '크린토피아',
      '미용실',
      '헤어',
      '준오헤어',
      '박승철',
      '올리브영',
      '화장품',
      '이니스프리',
      '아모레',
      '네일',
      '미용',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-culture',
    accountNameKeywords: ['문화', '휴가'],
    keywords: [
      'cgv',
      '롯데시네마',
      '메가박스',
      '영화',
      '넷플릭스',
      '유튜브',
      '웨이브',
      '티빙',
      '디즈니',
      '멜론',
      '스포티파이',
      '공연',
      '인터파크',
      '야놀자',
      '여기어때',
      '호텔',
      '리조트',
      '펜션',
      '캠핑',
      '여행',
      '에버랜드',
      '롯데월드',
      '박물관',
      '전시',
      '골프',
      '헬스',
      '필라테스',
      '수영',
      '문화',
      '레저',
      '숙박',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-food',
    accountNameKeywords: ['식료품', '식비'],
    keywords: [
      '이마트',
      '홈플러스',
      '롯데마트',
      '코스트코',
      '트레이더스',
      '하나로마트',
      '노브랜드',
      '슈퍼',
      '마트',
      '식자재',
      'gs25',
      'cu',
      '세븐일레븐',
      '이마트24',
      '미니스톱',
      '편의점',
      '정육',
      '반찬',
      '수산',
      '청과',
      '과일',
      '파리바게뜨',
      '뚜레쥬르',
      '베이커리',
      '제과',
      '빵',
      '스타벅스',
      '투썸',
      '이디야',
      '메가커피',
      '컴포즈',
      '빽다방',
      '할리스',
      '폴바셋',
      '커피',
      '카페',
      '식당',
      '음식점',
      '한식',
      '중식',
      '일식',
      '양식',
      '치킨',
      '피자',
      '버거',
      '맥도날드',
      '롯데리아',
      '버거킹',
      '맘스터치',
      '배달의민족',
      '배민',
      '요기요',
      '쿠팡이츠',
      '마켓컬리',
      'ssg',
      '오아시스',
      '김밥',
      '분식',
      '국밥',
      '갈비',
      '삼겹',
      '돈까스',
      '족발',
      '떡볶이',
      '식비',
      '외식',
      '요식',
      '일반음식',
      '휴게음식',
    ],
  },
  {
    group: 'living',
    preferredAccountId: 'liv-personal',
    accountNameKeywords: ['개인', '경조', '회비'],
    keywords: [
      '다이소',
      '쿠팡',
      '네이버페이',
      'g마켓',
      '11번가',
      '옥션',
      '알리',
      '테무',
      '문구',
      '꽃집',
      '화환',
      '기프티콘',
      '선물',
      '회비',
      '경조',
      '전자상거래',
      '인터넷쇼핑',
      '온라인쇼핑',
      '백화점',
    ],
  },
];

const CARD_ISSUER_HINTS = [
  '신한카드',
  '국민카드',
  'KB국민',
  '삼성카드',
  '현대카드',
  '롯데카드',
  '하나카드',
  '우리카드',
  '농협카드',
  'NH농협',
  '비씨카드',
  'BC카드',
  '토스뱅크',
  '카카오뱅크',
  '씨티카드',
];

function normalizeHeaderText(val: unknown): string {
  return String(val ?? '')
    .replace(/\s+/g, '')
    .replace(/[()[\]{}:*]/g, '')
    .toLowerCase();
}

function scoreHeaderForRole(header: string, role: keyof CardColumnMapping): number {
  const h = normalizeHeaderText(header);
  if (!h) return 0;

  if (role === 'dateIdx') {
    if (h === '이용일자' || h === '이용일' || h === '승인일자' || h === '승인일') return 12;
    if (h === '거래일자' || h === '거래일' || h === '사용일자' || h === '사용일') return 11;
    if (h === '매출일' || h === '매출일자' || h === '날짜' || h === '일자') return 9;
    if (h === '결제일' || h === '결제일자') return 5;
    if (h.includes('이용일') || h.includes('승인일') || h.includes('거래일')) return 8;
    if (h.includes('날짜') || h.includes('일자')) return 4;
    return 0;
  }

  if (role === 'descriptionIdx') {
    if (h === '가맹점명' || h === '가맹점' || h === '이용가맹점') return 12;
    if (h === '이용처' || h === '사용처' || h === '적요' || h === '상호') return 11;
    if (h === '거래처' || h === '매출처' || h === '내용' || h === '내역') return 9;
    if (h.includes('가맹점') || h.includes('이용처') || h.includes('사용처')) return 8;
    return 0;
  }

  if (role === 'amountIdx') {
    if (
      h.includes('할인') ||
      h.includes('포인트') ||
      h.includes('혜택') ||
      h.includes('수수료') ||
      h.includes('부가세') ||
      h.includes('세액') ||
      h.includes('잔액') ||
      h.includes('이자') ||
      h.includes('적립')
    ) {
      return 0;
    }
    if (h === '이용금액' || h === '승인금액' || h === '사용금액' || h === '거래금액') return 12;
    if (h === '결제금액' || h === '청구금액' || h === '매출금액' || h === '금액') return 10;
    if (
      h.includes('이용금액') ||
      h.includes('승인금액') ||
      h.includes('결제금액') ||
      h.includes('사용금액') ||
      h.includes('이용대금') ||
      h.includes('청구금액')
    ) {
      return 9;
    }
    if (h.includes('이용원금') || h.includes('결제원금') || h.includes('청구원금')) return 8;
    if (h.includes('금액') || h.includes('합계액') || h.includes('대금')) return 6;
    return 0;
  }

  if (role === 'categoryIdx') {
    if (h === '업종' || h === '업종명' || h === '가맹점업종' || h === '공제구분') return 12;
    if (h === '분류' || h === '사용구분' || h === '항목' || h === '카테고리') return 9;
    if (h.includes('업종') || h.includes('공제') || h.includes('분류')) return 7;
    return 0;
  }

  if (role === 'cardNameIdx') {
    if (h === '카드명' || h === '카드종류' || h === '이용카드' || h === '카드구분') return 12;
    if (h === '결제수단' || h === '카드번호' || h === '카드사' || h === '결제방법') return 9;
    if (h.includes('카드') && !h.includes('할부')) return 6;
    return 0;
  }

  if (role === 'statusIdx') {
    if (h === '승인상태' || h === '취소여부' || h === '거래상태' || h === '상태') return 12;
    if (h === '매입상태' || h === '결제상태' || h === '승인구분') return 9;
    if (h.includes('상태') || h.includes('취소')) return 7;
    return 0;
  }

  return 0;
}

function inferMappingFromHeaders(headers: string[]): CardColumnMapping {
  const roles: (keyof CardColumnMapping)[] = [
    'dateIdx',
    'descriptionIdx',
    'amountIdx',
    'categoryIdx',
    'cardNameIdx',
    'statusIdx',
  ];
  const mapping: CardColumnMapping = {
    dateIdx: -1,
    descriptionIdx: -1,
    amountIdx: -1,
    categoryIdx: -1,
    cardNameIdx: -1,
    statusIdx: -1,
  };
  const usedCols = new Set<number>();

  for (const role of roles) {
    let bestIdx = -1;
    let bestScore = 0;
    headers.forEach((header, idx) => {
      if (usedCols.has(idx)) return;
      const sc = scoreHeaderForRole(header, role);
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0 && bestScore > 0) {
      mapping[role] = bestIdx;
      usedCols.add(bestIdx);
    }
  }

  return mapping;
}

function detectHeaderRow(rows: unknown[][]): {
  headerRowIndex: number;
  headers: string[];
  mapping: CardColumnMapping;
} {
  let bestRowIdx = 0;
  let bestTotalScore = -1;
  let bestMapping: CardColumnMapping = {
    dateIdx: -1,
    descriptionIdx: -1,
    amountIdx: -1,
    categoryIdx: -1,
    cardNameIdx: -1,
    statusIdx: -1,
  };

  const scanLimit = Math.min(rows.length, 30);
  for (let r = 0; r < scanLimit; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const candidateHeaders = row.map((cell) => String(cell ?? '').trim());
    const nonEmptyCount = candidateHeaders.filter((c) => c.length > 0).length;
    if (nonEmptyCount < 2) continue;

    const candidateMapping = inferMappingFromHeaders(candidateHeaders);
    const coreHits =
      (candidateMapping.dateIdx >= 0 ? 1 : 0) +
      (candidateMapping.descriptionIdx >= 0 ? 1 : 0) +
      (candidateMapping.amountIdx >= 0 ? 1 : 0);

    let score = coreHits * 20;
    if (candidateMapping.categoryIdx >= 0) score += 6;
    if (candidateMapping.cardNameIdx >= 0) score += 5;
    if (candidateMapping.statusIdx >= 0) score += 4;

    if (score > bestTotalScore) {
      bestTotalScore = score;
      bestRowIdx = r;
      bestMapping = candidateMapping;
    }
  }

  const headerRow = Array.isArray(rows[bestRowIdx]) ? rows[bestRowIdx] : [];
  const maxCols = Math.max(
    headerRow.length,
    ...rows.slice(bestRowIdx, bestRowIdx + 20).map((r) => (Array.isArray(r) ? r.length : 0))
  );
  const headers = Array.from({ length: maxCols }, (_, idx) => {
    const text = String(headerRow[idx] ?? '').trim();
    return text || `열 ${idx + 1}`;
  });

  return {
    headerRowIndex: bestRowIdx,
    headers,
    mapping: bestMapping,
  };
}

function detectIssuerHint(fileName: string, rows: unknown[][], headerRowIndex: number): string {
  const topText = [
    fileName,
    ...rows
      .slice(0, Math.min(headerRowIndex + 1, 15))
      .flatMap((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : [])),
  ]
    .join(' ')
    .toUpperCase();

  for (const hint of CARD_ISSUER_HINTS) {
    if (topText.includes(hint.toUpperCase()) || topText.includes(hint.replace('카드', '').toUpperCase())) {
      if (hint === 'KB국민') return '국민카드';
      if (hint === 'NH농협') return '농협카드';
      if (hint === 'BC카드') return '비씨카드';
      return hint;
    }
  }
  return '';
}

function detectYearHint(fileName: string, rows: unknown[][], headerRowIndex: number): number {
  const topText = [
    fileName,
    ...rows
      .slice(0, Math.min(headerRowIndex + 1, 15))
      .flatMap((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : [])),
  ].join(' ');
  const m = topText.match(/\b(20\d{2})\b/);
  if (m) return Number(m[1]);
  const kr = topText.match(/(20\d{2})\s*년/);
  if (kr) return Number(kr[1]);
  return new Date().getFullYear();
}

export function normalizeExcelDate(raw: unknown, fallbackYear?: number): string | null {
  if (raw === null || raw === undefined || raw === '') return null;

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25000 && raw < 80000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(
        parsed.d
      ).padStart(2, '0')}`;
    }
  }

  const text = String(raw).trim();
  if (!text) return null;

  // YYYY-MM-DD, YYYY.MM.DD, YYYY/MM/DD (with optional time suffix)
  const ymdMatch = text.match(/(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
  if (ymdMatch) {
    const y = ymdMatch[1];
    const m = ymdMatch[2].padStart(2, '0');
    const d = ymdMatch[3].padStart(2, '0');
    const mNum = Number(m);
    const dNum = Number(d);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  // Compact YYYYMMDD
  const compactMatch = text.match(/^(\d{4})(\d{2})(\d{2})(?:\D.*)?$/);
  if (compactMatch) {
    const mNum = Number(compactMatch[2]);
    const dNum = Number(compactMatch[3]);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${compactMatch[1]}-${compactMatch[2]}-${compactMatch[3]}`;
    }
  }

  // YY.MM.DD or YY-MM-DD
  const shortYmdMatch = text.match(/^(\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})(?:\D.*)?$/);
  if (shortYmdMatch) {
    const y = `20${shortYmdMatch[1]}`;
    const m = shortYmdMatch[2].padStart(2, '0');
    const d = shortYmdMatch[3].padStart(2, '0');
    const mNum = Number(m);
    const dNum = Number(d);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  // Yearless MM.DD / MM-DD / MM/DD / MM월 DD일
  const mdMatch = text.match(/^(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?(?:\s.*)?$/);
  if (mdMatch) {
    const mNum = Number(mdMatch[1]);
    const dNum = Number(mdMatch[2]);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      const y = String(fallbackYear || new Date().getFullYear());
      return `${y}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
    }
  }

  return null;
}

export function normalizeExcelAmount(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw);
  }
  const text = String(raw ?? '').trim();
  if (!text) return 0;
  // Handle accounting parentheses e.g. (15,000)
  const isParenNeg = text.startsWith('(') && text.endsWith(')');
  const cleaned = text.replace(/[^0-9.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return 0;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  const rounded = Math.round(parsed);
  return isParenNeg ? -Math.abs(rounded) : rounded;
}

function findMatchingAccount(
  rule: JournalizeRule,
  accounts: AccountCategory[]
): AccountCategory | undefined {
  const active = accounts.filter((a) => a.isActive);
  const byId = active.find((a) => a.id === rule.preferredAccountId);
  if (byId) return byId;

  const groupAccounts = active.filter((a) => a.group === rule.group);
  for (const kw of rule.accountNameKeywords) {
    const hit = groupAccounts.find((a) => a.name.includes(kw));
    if (hit) return hit;
  }
  return groupAccounts[0];
}

export function autoJournalizeTransaction(
  description: string,
  categoryHint: string,
  accounts: AccountCategory[]
): {
  group: MajorGroupKey;
  accountId: string;
  confidence: 'high' | 'medium' | 'fallback';
  matchedKeyword?: string;
} {
  const haystack = `${description} ${categoryHint}`.toLowerCase();

  for (const rule of JOURNALIZE_RULES) {
    for (const kw of rule.keywords) {
      if (haystack.includes(kw.toLowerCase())) {
        const acct = findMatchingAccount(rule, accounts);
        if (acct) {
          return {
            group: acct.group,
            accountId: acct.id,
            confidence: description.toLowerCase().includes(kw.toLowerCase()) ? 'high' : 'medium',
            matchedKeyword: kw,
          };
        }
      }
    }
  }

  // Fallback to active living-personal or first living account
  const active = accounts.filter((a) => a.isActive);
  const fallback =
    active.find((a) => a.id === 'liv-personal') ||
    active.find((a) => a.group === 'living' && a.name.includes('개인')) ||
    active.find((a) => a.group === 'living') ||
    active[0];

  return {
    group: fallback?.group ?? 'living',
    accountId: fallback?.id ?? 'liv-personal',
    confidence: 'fallback',
  };
}

function inferPaymentMethod(
  cardName: string,
  categoryHint: string,
  defaultMethod: PaymentMethod
): PaymentMethod {
  const combined = `${cardName} ${categoryHint}`;
  if (combined.includes('체크')) return '체크카드';
  if (combined.includes('현금')) return '현금';
  if (combined.includes('이체') && !combined.includes('자동')) return '계좌이체';
  if (combined.includes('자동이체')) return '자동이체';
  if (combined.includes('신용')) return '신용카드';
  return defaultMethod;
}

export async function parseCardExcelFile(file: File): Promise<ParsedCardSheet> {
  const buffer = await file.arrayBuffer();
  const isCsv = file.name.toLowerCase().endsWith('.csv');

  let workbook: XLSX.WorkBook;
  try {
    if (isCsv) {
      let decoded: string;
      try {
        decoded = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      } catch {
        decoded = new TextDecoder('euc-kr').decode(buffer);
      }
      workbook = XLSX.read(decoded, { type: 'string', cellDates: true });
    } else {
      workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('password') || msg.includes('encrypt') || msg.includes('protected')) {
      throw new Error(
        '비밀번호가 설정된(암호화된) 엑셀 파일은 바로 읽을 수 없습니다. 엑셀에서 암호를 해제해 저장한 뒤 다시 업로드해 주세요.'
      );
    }
    throw new Error(
      '엑셀 파일을 읽을 수 없습니다. 손상된 파일이거나 지원하지 않는 형식(.xlsx, .xls, .csv 외)입니다.'
    );
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('엑셀 파일 안에 시트 데이터가 없습니다.');
  }

  // Pick the sheet with the most rows
  let bestSheetName = workbook.SheetNames[0];
  let bestRows: unknown[][] = [];
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: true,
      defval: '',
    });
    if (rows.length > bestRows.length) {
      bestSheetName = name;
      bestRows = rows;
    }
  }

  if (bestRows.length === 0) {
    throw new Error('엑셀 시트가 비어 있습니다.');
  }

  const { headerRowIndex, headers, mapping } = detectHeaderRow(bestRows);
  const detectedIssuer = detectIssuerHint(file.name, bestRows, headerRowIndex);
  const inferredYear = detectYearHint(file.name, bestRows, headerRowIndex);

  return {
    fileName: file.name,
    sheetName: bestSheetName,
    detectedIssuer,
    inferredYear,
    headerRowIndex,
    headers,
    rawRows: bestRows,
    mapping,
  };
}

export function buildAutoJournalizedRows(
  sheet: ParsedCardSheet,
  mapping: CardColumnMapping,
  accounts: AccountCategory[],
  existingEntries: LedgerEntry[],
  defaultPaymentMethod: PaymentMethod,
  paymentMethods: PaymentMethodItem[] = [],
  defaultPaymentMethodId = ''
): {
  rows: AutoJournalizedRow[];
  skippedSummaryCount: number;
  skippedInvalidCount: number;
} {
  const activePm = paymentMethods.filter((pm) => pm.isActive).sort((a, b) => a.order - b.order);
  const existingKeys = new Set(
    existingEntries.map(
      (e) => `${e.date}|${Math.round(e.amount)}|${e.description.trim().toLowerCase()}`
    )
  );

  const rows: AutoJournalizedRow[] = [];
  let skippedSummaryCount = 0;
  let skippedInvalidCount = 0;

  for (let i = sheet.headerRowIndex + 1; i < sheet.rawRows.length; i++) {
    const raw = sheet.rawRows[i];
    if (!Array.isArray(raw)) continue;

    const getCell = (idx: number) => (idx >= 0 && idx < raw.length ? raw[idx] : '');
    const rowText = raw.map((c) => String(c ?? '').trim()).join(' ');
    if (!rowText.trim()) continue;

    const rawDesc = String(getCell(mapping.descriptionIdx) ?? '').trim();
    const firstNonEmpty = raw.map((c) => String(c ?? '').trim()).find(Boolean) || '';
    if (
      /^(합계|총계|소계|총합계|누계|계)$/.test(firstNonEmpty) ||
      /^(합계|총계|소계|총합계|누계)$/.test(rawDesc)
    ) {
      skippedSummaryCount += 1;
      continue;
    }

    const parsedDate = normalizeExcelDate(getCell(mapping.dateIdx), sheet.inferredYear);
    const parsedAmount = normalizeExcelAmount(getCell(mapping.amountIdx));

    if (!parsedDate || parsedAmount === 0) {
      skippedInvalidCount += 1;
      continue;
    }

    const categoryHint = String(getCell(mapping.categoryIdx) ?? '').trim();
    const cardName = String(getCell(mapping.cardNameIdx) ?? '').trim() || sheet.detectedIssuer;
    const statusText = String(getCell(mapping.statusIdx) ?? '').trim();

    const isCancelled =
      parsedAmount < 0 ||
      /취소|환불|거절|철회|무효/.test(statusText) ||
      /승인취소|매출취소/.test(rawDesc);

    const cleanDesc = (rawDesc || categoryHint || cardName || '카드 이용내역').slice(0, 160);
    const absAmount = Math.abs(parsedAmount);
    const auto = autoJournalizeTransaction(cleanDesc, categoryHint, accounts);
    const paymentMethod = inferPaymentMethod(cardName, categoryHint, defaultPaymentMethod);
    const groupPm = activePm.filter((pm) => pm.group === paymentMethod);
    const cardNameNorm = cardName.replace(/\s+/g, '').toLowerCase();
    const matchedPm =
      (cardNameNorm
        ? groupPm.find((pm) => {
            const pmNorm = pm.name.replace(/\s+/g, '').toLowerCase();
            return (
              pmNorm.includes(cardNameNorm) ||
              cardNameNorm.includes(pmNorm.replace(/(체크카드|신용카드|카드|계좌|통장)/g, ''))
            );
          })
        : undefined) ||
      (defaultPaymentMethodId && groupPm.some((pm) => pm.id === defaultPaymentMethodId)
        ? groupPm.find((pm) => pm.id === defaultPaymentMethodId)
        : undefined) ||
      groupPm[0];

    const dupKey = `${parsedDate}|${absAmount}|${cleanDesc.toLowerCase()}`;
    const isDuplicate = existingKeys.has(dupKey);

    const memoParts = [
      cardName ? `[${cardName}]` : '',
      categoryHint && categoryHint !== cleanDesc ? `업종:${categoryHint}` : '',
      isCancelled ? '취소/환불 내역' : '',
    ].filter(Boolean);

    rows.push({
      rowId: `import-${i}`,
      sourceRowNumber: i + 1,
      date: parsedDate,
      description: cleanDesc,
      categoryHint,
      cardName,
      amount: absAmount,
      group: auto.group,
      accountId: auto.accountId,
      paymentMethod,
      paymentMethodId: matchedPm?.id || undefined,
      memo: memoParts.join(' · ').slice(0, 300),
      selected: !isCancelled && !isDuplicate,
      isCancelled,
      isDuplicate,
      confidence: auto.confidence,
      matchedKeyword: auto.matchedKeyword,
    });
  }

  return {
    rows,
    skippedSummaryCount,
    skippedInvalidCount,
  };
}
