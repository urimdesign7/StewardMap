import {
  AccountCategory,
  BibleVerse,
  BudgetAdjustmentItem,
  CardUsageEntry,
  DebtItem,
  LedgerEntry,
  MajorGroupKey,
  MoneyMapDestination,
  OwnershipDeedState,
  PaymentMethod,
  PaymentMethodItem,
  StewardshipAppState,
  StewardshipPledgeState,
} from '../types/stewardship';

export const MAJOR_GROUP_META: Record<
  MajorGroupKey,
  {
    label: string;
    shortLabel: string;
    description: string;
    sign: '+' | '-';
    accentClass: string;
  }
> = {
  income: {
    label: '수입',
    shortLabel: '수입',
    description: '하나님께서 공급하시는 모든 가계 소득',
    sign: '+',
    accentClass: 'text-emerald-700',
  },
  giving: {
    label: '드림/나눔',
    shortLabel: '드림/나눔',
    description: '십일조, 감사헌금, 선교 및 이웃 구제',
    sign: '-',
    accentClass: 'text-emerald-800',
  },
  tax: {
    label: '세금/공제',
    shortLabel: '세금/공제',
    description: '소득세, 4대보험 등 가이사의 것을 드리는 공적 의무',
    sign: '-',
    accentClass: 'text-slate-700',
  },
  savings: {
    label: '저축/투자',
    shortLabel: '저축/투자',
    description: '비상자금, 미래 대비 및 장기 자산 형성',
    sign: '-',
    accentClass: 'text-sky-700',
  },
  debt: {
    label: '부채상환',
    shortLabel: '부채상환',
    description: '원리금 상환 및 눈덩이 전략 추가 상환',
    sign: '-',
    accentClass: 'text-amber-700',
  },
  living: {
    label: '생활비',
    shortLabel: '생활비',
    description: '10개 세부 과목으로 관리하는 일상 소비 지출',
    sign: '-',
    accentClass: 'text-slate-800',
  },
};

export const MAJOR_GROUP_ORDER: MajorGroupKey[] = [
  'income',
  'giving',
  'tax',
  'savings',
  'debt',
  'living',
];

export const DEFAULT_ACCOUNTS: AccountCategory[] = [
  // 수입
  { id: 'inc-salary', group: 'income', name: '급여/정기소득', description: '월급 및 정기 근로·사업 소득', isDefault: true, isActive: true, order: 1 },
  { id: 'inc-bonus', group: 'income', name: '상여/부수입', description: '상여금, 수당, 프리랜서 수입', isDefault: true, isActive: true, order: 2 },
  { id: 'inc-other', group: 'income', name: '이자/기타수입', description: '이자·배당, 환급금, 감사 수입', isDefault: true, isActive: true, order: 3 },

  // 드림/나눔
  { id: 'giv-tithe', group: 'giving', name: '십일조', description: '주님의 소유권을 인정하는 첫 열매 드림', isDefault: true, isActive: true, order: 10 },
  { id: 'giv-offering', group: 'giving', name: '감사/주일헌금', description: '주일·감사·절기 헌금', isDefault: true, isActive: true, order: 11 },
  { id: 'giv-mission', group: 'giving', name: '선교/구제/나눔', description: '선교 후원, 이웃 섬김, 구제 헌금', isDefault: true, isActive: true, order: 12 },

  // 세금/공제
  { id: 'tax-income', group: 'tax', name: '소득세/지방세', description: '근로·종합소득세 및 지방소득세', isDefault: true, isActive: true, order: 20 },
  { id: 'tax-insurance', group: 'tax', name: '국민연금/건강보험', description: '4대 보험 및 법정 공제 항목', isDefault: true, isActive: true, order: 21 },

  // 저축/투자
  { id: 'sav-emergency', group: 'savings', name: '비상자금 저축', description: '예비비 100만원 및 3~6개월 생활비 확보', isDefault: true, isActive: true, order: 30 },
  { id: 'sav-installment', group: 'savings', name: '목적 적금/청약', description: '단기·중기 목표(주거·차량·교육) 저축', isDefault: true, isActive: true, order: 31 },
  { id: 'sav-retirement', group: 'savings', name: '연금/장기투자', description: '은퇴 준비 및 장기 적립식 투자', isDefault: true, isActive: true, order: 32 },

  // 부채상환
  { id: 'debt-minimum', group: 'debt', name: '정기 원리금 상환', description: '약정된 월 대출 원금 및 이자 상환', isDefault: true, isActive: true, order: 40 },
  { id: 'debt-snowball', group: 'debt', name: '눈덩이 추가 상환', description: '부채 조기 완납을 위한 스노우볼 추가 상환', isDefault: true, isActive: true, order: 41 },

  // 생활비 (10개 세부 과목 - 사용자 요청 사항 정확히 반영)
  { id: 'liv-housing', group: 'living', name: '주거/통신', description: '월세, 관리비, 전기·수도·가스, 인터넷, 휴대폰 요금', isDefault: true, isActive: true, order: 50 },
  { id: 'liv-insurance', group: 'living', name: '보장성보험', description: '실손, 암, 생명, 자동차보험 등 순수 보장성 보험료', isDefault: true, isActive: true, order: 51 },
  { id: 'liv-food', group: 'living', name: '식료품비', description: '가정 식재료 장보기, 반찬, 기본 외식 및 간식비', isDefault: true, isActive: true, order: 52 },
  { id: 'liv-transport', group: 'living', name: '교통비', description: '대중교통, 유류비, 통행료, 차량 점검 및 소모품', isDefault: true, isActive: true, order: 53 },
  { id: 'liv-education', group: 'living', name: '교육비', description: '도서 구입, 세미나, 성인 자기계발 및 직무 교육', isDefault: true, isActive: true, order: 54 },
  { id: 'liv-childcare', group: 'living', name: '교육/육아', description: '자녀 학원, 어린이집/유치원, 학습지, 육아용품', isDefault: true, isActive: true, order: 55 },
  { id: 'liv-clothing', group: 'living', name: '의복/미용', description: '의류, 신발, 세탁, 미용실, 생활 뷰티 용품', isDefault: true, isActive: true, order: 56 },
  { id: 'liv-personal', group: 'living', name: '개인/경조/회비', description: '경조사비, 소모임 회비, 개인 용돈, 선물', isDefault: true, isActive: true, order: 57 },
  { id: 'liv-culture', group: 'living', name: '문화/휴가', description: '가족 나들이, 도서·공연, 휴가 적립 및 취미', isDefault: true, isActive: true, order: 58 },
  { id: 'liv-medical', group: 'living', name: '의료/건강', description: '병원 진료비, 약국 처방, 치과, 건강관리 용품', isDefault: true, isActive: true, order: 59 },
];

export const PAYMENT_METHOD_ORDER: PaymentMethod[] = [
  '체크카드',
  '계좌이체',
  '자동이체',
  '신용카드',
  '현금',
];

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  {
    label: string;
    description: string;
    exampleName: string;
    exampleDesc: string;
  }
> = {
  체크카드: {
    label: '체크카드',
    description: '생활비·국민·신한 등 용도별 또는 카드사별 체크카드를 등록합니다',
    exampleName: '생활비 체크카드, 국민 체크카드',
    exampleDesc: '예: 식료품·생활비 전용 체크카드 (국민은행 연결)',
  },
  계좌이체: {
    label: '계좌이체',
    description: '이체 및 입출금에 사용하는 은행·계좌명을 등록합니다',
    exampleName: '국민은행 주거래 통장, 신한 급여통장',
    exampleDesc: '예: 급여 입금 및 십일조·생활비 이체 계좌',
  },
  자동이체: {
    label: '자동이체',
    description: '관리비·보험료·적금·대출 자동납부에 연결된 은행 계좌를 등록합니다',
    exampleName: '국민은행 고정비 통장, 카카오뱅크 모임통장',
    exampleDesc: '예: 공과금·보험·통신비 자동출금 전용 계좌',
  },
  신용카드: {
    label: '신용카드',
    description: '카드사·상품명별 신용카드를 구분해 등록합니다',
    exampleName: '신한 Mr.Life 카드, 국민 탄탄대로 카드',
    exampleDesc: '예: 주유·통신·생활 할인용 신용카드',
  },
  현금: {
    label: '현금',
    description: '지갑 현금, 헌금 봉투, 비상 현금 등 현금 출처를 등록합니다',
    exampleName: '생활 현금, 주일 헌금 봉투',
    exampleDesc: '예: 경조사·소액 현금 및 헌금용 현금',
  },
};

export const DEFAULT_PAYMENT_METHODS: PaymentMethodItem[] = [
  {
    id: 'pm-check-living',
    group: '체크카드',
    name: '생활비 체크카드',
    description: '일상 생활비 및 장보기 결제용 기본 체크카드',
    isDefault: true,
    isActive: true,
    order: 1,
  },
  {
    id: 'pm-transfer-main',
    group: '계좌이체',
    name: '주거래 은행 계좌',
    description: '급여 수령 및 계좌이체에 사용하는 기본 통장',
    isDefault: true,
    isActive: true,
    order: 10,
  },
  {
    id: 'pm-auto-main',
    group: '자동이체',
    name: '고정지출 자동이체 계좌',
    description: '공과금·보험·적금·통신비 자동출금 기본 계좌',
    isDefault: true,
    isActive: true,
    order: 20,
  },
  {
    id: 'pm-credit-main',
    group: '신용카드',
    name: '주사용 신용카드',
    description: '일반 생활 결제용 기본 신용카드',
    isDefault: true,
    isActive: true,
    order: 30,
  },
  {
    id: 'pm-cash-main',
    group: '현금',
    name: '보유 현금',
    description: '현금 지출 및 헌금용 보유 현금',
    isDefault: true,
    isActive: true,
    order: 40,
  },
];

export const DEFAULT_MONEY_MAP: MoneyMapDestination[] = [
  {
    step: 1,
    title: '목적지 1 · 재정 기초 세우기',
    subtitle: '하나님의 소유권을 인정하고 지출 흐름을 투명하게 파악합니다',
    scriptureRef: '시편 24:1 / 누가복음 14:28',
    notes: '가장 먼저 30일 가계부를 통해 돈이 어디로 흐르는지 정확히 파악하고, 소액 비상자금 100만 원을 확보합니다.',
    milestones: [
      { id: 'mm-1-1', title: '하나님께 소유권 양도서 작성 및 서명', description: '모든 재물의 주인이 하나님이심을 고백하고 양도서에 서명합니다.', completed: true, autoRule: 'deed_signed' },
      { id: 'mm-1-2', title: '청지기 서약서 결단 및 서명', description: '성경적 재정 원칙을 삶에 적용하기로 서약합니다.', completed: true, autoRule: 'pledge_signed' },
      { id: 'mm-1-3', title: '30일 청지기 가계부 기록', description: '30일 동안 모든 수입과 지출을 계정과목별로 빠짐없이 기록합니다.', completed: false, autoRule: 'ledger_30_days' },
      { id: 'mm-1-4', title: '월간 수입·지출 예산 세우기', description: '영기준(Zero-based) 원칙으로 월간 지출 계획을 수립합니다.', completed: true, autoRule: 'budget_created' },
      { id: 'mm-1-5', title: '1차 비상자금 100만 원 마련', description: '예기치 못한 지출로 부채가 늘지 않도록 기초 방어선을 세웁니다.', completed: false },
    ],
  },
  {
    step: 2,
    title: '목적지 2 · 부채에서 자유하기',
    subtitle: '눈덩이(스노우볼) 전략으로 소비자 부채를 신속히 청산합니다',
    scriptureRef: '잠언 22:7 / 로마서 13:8',
    notes: '잔액이 가장 작은 부채부터 집중 상환하고, 완납된 월 상환액을 다음 부채에 더해 눈덩이처럼 상환 속도를 높입니다.',
    milestones: [
      { id: 'mm-2-1', title: '신용카드 할부·신규 대출 중단', description: '현금과 체크카드 중심의 예산 소비로 전환합니다.', completed: true },
      { id: 'mm-2-2', title: '개인 부채목록 전체 작성 및 우선순위 결정', description: '채권자, 잔액, 이자율, 월상환액을 모두 정리합니다.', completed: true },
      { id: 'mm-2-3', title: '지출 조정으로 눈덩이 추가 상환액 확보', description: '불요불급한 지출을 줄여 매월 추가 원금 상환에 투입합니다.', completed: false },
      { id: 'mm-2-4', title: '주택담보대출 외 모든 소비자 부채 완납', description: '학자금, 신용대출, 카드·차량 할부를 모두 종결합니다.', completed: false, autoRule: 'no_debt' },
    ],
  },
  {
    step: 3,
    title: '목적지 3 · 재정적 안정과 미래 대비',
    subtitle: '3~6개월 생활비 비상금과 꼭 필요한 보장·저축 체계를 갖춥니다',
    scriptureRef: '잠언 21:20 / 디모데전서 5:8',
    notes: '부채 상환에 쓰던 여력을 비상자금 완성, 보장성 보험 점검, 단·중기 목적 자금 저축으로 전환합니다.',
    milestones: [
      { id: 'mm-3-1', title: '3~6개월 생활비 비상자금 완성', description: '실직이나 질병에도 가정이 흔들리지 않는 안전망을 확보합니다.', completed: false },
      { id: 'mm-3-2', title: '보장성 보험 적정성 점검 (저축성 분리)', description: '과도한 보험료를 정리하고 필수 보장 중심으로 재구성합니다.', completed: false },
      { id: 'mm-3-3', title: '자녀 교육·주거·차량 교체 목적 적립 시작', description: '미래 큰 지출을 빚이 아닌 사전 저축으로 준비합니다.', completed: false },
    ],
  },
  {
    step: 4,
    title: '목적지 4 · 장기 부채 종결과 넉넉한 나눔',
    subtitle: '주택 부채 완납과 은퇴 준비, 그리고 관대한 섬김으로 나아갑니다',
    scriptureRef: '고린도후서 9:6-8 / 잠언 3:9-10',
    notes: '노후를 스스로 감당할 수 있도록 연금 자산을 세우고, 수입의 증가를 소비 상승이 아닌 나눔의 확장으로 연결합니다.',
    milestones: [
      { id: 'mm-4-1', title: '은퇴·노후 연금 정기 적립 (수입의 10~15%)', description: '노년기 재정 자립을 통해 다음 세대에 부담을 주지 않도록 준비합니다.', completed: false },
      { id: 'mm-4-2', title: '주택담보대출 조기 상환 계획 실행', description: '장기 부채까지 완전히 청산하여 온전한 재정 자유를 이룹니다.', completed: false },
      { id: 'mm-4-3', title: '정기적인 선교·구제·지역사회 섬김 확대', description: '하나님 나라의 필요를 채우는 관대한 청지기로 살아갑니다.', completed: false },
    ],
  },
  {
    step: 5,
    title: '목적지 5 · 영원한 유산을 남기는 삶',
    subtitle: '지상에서 하늘의 보화를 쌓고 믿음의 재정 원칙을 전수합니다',
    scriptureRef: '마태복음 6:19-21 / 디모데전서 6:17-19',
    notes: '재물이 목적이 아니라 사명의 도구가 되도록 삶의 마감을 지혜롭게 설계합니다.',
    milestones: [
      { id: 'mm-5-1', title: '가정 내 성경적 재정 교육 및 유산 계획 수립', description: '자녀와 가족에게 소유가 아닌 청지기 정신을 전수합니다.', completed: false },
      { id: 'mm-5-2', title: '생애 가치에 따른 기부·유언·사명 자원 배분', description: '영원한 가치를 남기는 복음과 구제 사역에 동참합니다.', completed: false },
    ],
  },
];

export const BIBLICAL_VERSES: BibleVerse[] = [
  {
    id: 'v-ps24-1',
    reference: '시편 24:1',
    topic: '소유권과 청지기',
    text: '땅과 거기에 충만한 것과 세계와 그 가운데에 사는 자들은 다 여호와의 것이로다',
    principle: '청지기 재정관리의 출발점: 나는 소유주가 아니라 하나님이 맡기신 자산을 관리하는 청지기입니다.',
  },
  {
    id: 'v-1chr29-11',
    reference: '역대상 29:11-12',
    topic: '소유권과 청지기',
    text: '여호와여 위대하심과 권능과 영광과 승리와 위엄이 다 주께 속하였사오니 천지에 있는 것이 다 주의 것이로소이다 ... 부와 귀가 주께로 말미암고 또 주는 만물의 주재가 되사 손에 권세와 능력이 있사오니 모든 사람을 크게 하심과 강하게 하심이 주의 손에 있나이다',
    principle: '재물과 소득을 얻을 수 있는 건강·기회·지혜 모두가 하나님께로부터 옵니다.',
  },
  {
    id: 'v-1cor4-2',
    reference: '고린도전서 4:2',
    topic: '소유권과 청지기',
    text: '그리고 맡은 자들에게 구할 것은 충성이니라',
    principle: '청지기의 핵심 자질은 규모의 크고 작음이 아니라 맡겨진 1원까지 신실하게 기록하고 관리하는 충성입니다.',
  },
  {
    id: 'v-matt25-21',
    reference: '마태복음 25:21',
    topic: '소유권과 청지기',
    text: '그 주인이 이르되 잘하였도다 착하고 충성된 종아 네가 적은 일에 충성하였으매 내가 많은 것을 네게 맡기리니 네 주인의 즐거움에 참여할지어다',
    principle: '오늘의 작은 가계부 습관과 정직한 관리가 더 큰 사명의 신뢰로 이어집니다.',
  },
  {
    id: 'v-prov3-9',
    reference: '잠언 3:9-10',
    topic: '드림과 나눔',
    text: '네 재물과 네 소산물의 처음 익은 열매로 여호와를 공경하라 그리하면 네 창고가 가득히 차고 네 포도즙 틀에 새 포도즙이 넘치리라',
    principle: '남은 것을 드리는 것이 아니라, 수입의 첫 부분을 구별하여 드리는 우선순위 훈련입니다.',
  },
  {
    id: 'v-mal3-10',
    reference: '말라기 3:10',
    topic: '드림과 나눔',
    text: '만군의 여호와가 이르노라 너희의 온전한 십일조를 창고에 들여 나의 집에 양식이 있게 하고 그것으로 나를 시험하여 내가 하늘 문을 열고 너희에게 복을 쌓을 곳이 없도록 붓지 아니하나 보라',
    principle: '십일조는 우리의 공급자가 환경이나 직장이 아니라 하나님이심을 고백하는 믿음의 순종입니다.',
  },
  {
    id: 'v-2cor9-6',
    reference: '고린도후서 9:6-7',
    topic: '드림과 나눔',
    text: '이것이 곧 적게 심는 자는 적게 거두고 많이 심는 자는 많이 거둔다 하는 말이로다 각각 그 마음에 정한 대로 할 것이요 인색함으로나 억지로 하지 말지니 하나님은 즐겨 내는 자를 사랑하시느니라',
    principle: '드림과 나눔은 의무감을 넘어 기쁨과 감사로 심는 영적 씨앗입니다.',
  },
  {
    id: 'v-acts20-35',
    reference: '사도행전 20:35',
    topic: '드림과 나눔',
    text: '범사에 여러분에게 모본을 보여준 바와 같이 수고하여 약한 사람들을 돕고 또 주 예수께서 친히 말씀하신 바 주는 것이 받는 것보다 복이 있다 하심을 기억하여야 할지니라',
    principle: '예산 속에 구제와 이웃 나눔 항목을 의도적으로 배정하여 축복의 통로가 됩니다.',
  },
  {
    id: 'v-prov22-7',
    reference: '잠언 22:7',
    topic: '부채와 보증',
    text: '부자는 가난한 자를 주관하고 빚진 자는 채주의 종이 되느니라',
    principle: '부채는 미래의 수입과 자유를 저당 잡는 것이므로, 눈덩이 전략으로 신속히 벗어나야 합니다.',
  },
  {
    id: 'v-rom13-8',
    reference: '로마서 13:8',
    topic: '부채와 보증',
    text: '피차 사랑의 빚 외에는 아무에게든지 아무 빚도 지지 말라 남을 사랑하는 자는 율법을 다 이루었느니라',
    principle: '고금리·소비성 부채를 경계하고 정해진 상환 계획에 따라 성실히 갚아 나갑니다.',
  },
  {
    id: 'v-ps37-21',
    reference: '시편 37:21',
    topic: '부채와 보증',
    text: '악인은 꾸고 갚지 아니하나 의인은 은혜를 베풀고 주는도다',
    principle: '이미 진 빚은 어떤 희생을 치르더라도 정직하고 성실하게 끝까지 상환해야 합니다.',
  },
  {
    id: 'v-prov22-26',
    reference: '잠언 22:26-27',
    topic: '부채와 보증',
    text: '너는 사람과 더불어 손을 잡지 말며 남의 빚에 보증을 서지 말라 만일 갚을 것이 네게 없으면 네 누운 침상도 빼앗길 것이라 네가 어찌 그리하겠느냐',
    principle: '감당할 수 없는 보증과 과도한 레버리지는 가정의 평안을 해칩니다.',
  },
  {
    id: 'v-luke14-28',
    reference: '누가복음 14:28',
    topic: '예산과 근면',
    text: '너희 중의 누가 망대를 세우고자 할진대 자기의 가진 것이 준공하기까지에 족할는지 먼저 앉아 그 비용을 계산하지 아니하겠느냐',
    principle: '지출하기 전에 먼저 앉아 예산을 계산하고 조정하는 것이 성경적 지혜입니다.',
  },
  {
    id: 'v-prov21-5',
    reference: '잠언 21:5',
    topic: '예산과 근면',
    text: '부지런한 자의 경영은 풍부함에 이를 것이나 조급한 자는 궁핍함에 이를 따름이니라',
    principle: '충동 소비를 멈추고 30일 가계부와 예산 조정을 꾸준히 실천할 때 재정이 건강해집니다.',
  },
  {
    id: 'v-prov21-20',
    reference: '잠언 21:20',
    topic: '예산과 근면',
    text: '지혜 있는 자의 집에는 귀한 보배와 기름이 있으나 미련한 자는 이것을 다 삼켜 버리느니라',
    principle: '수입 전부를 소비하지 않고 비상자금과 미래를 위해 일정 비율을 반드시 저축합니다.',
  },
  {
    id: 'v-prov13-11',
    reference: '잠언 13:11',
    topic: '예산과 근면',
    text: '망령되이 얻은 재물은 줄어가고 손으로 모은 것은 늘어가느니라',
    principle: '일확천금이나 투기가 아니라 정직한 노동과 절약, 꾸준한 적립을 통해 자산을 세웁니다.',
  },
  {
    id: 'v-1tim6-6',
    reference: '디모데전서 6:6-8',
    topic: '자족과 우선순위',
    text: '그러나 자족하는 마음이 있으면 경건은 큰 이익이 되느니라 우리가 세상에 아무 것도 가지고 온 것이 없으매 또한 아무 것도 가지고 가지 못하리니 우리가 먹을 것과 입을 것이 있은즉 족한 줄로 알 것이니라',
    principle: '비교 의식을 내려놓고 하나님이 허락하신 분수 안에서 감사하며 자족하는 훈련입니다.',
  },
  {
    id: 'v-matt6-24',
    reference: '마태복음 6:24',
    topic: '자족과 우선순위',
    text: '한 사람이 두 주인을 섬기지 못할 것이니 혹 이를 미워하고 저를 사랑하거나 혹 이를 중히 여기고 저를 경히 여김이라 너희가 하나님과 재물을 겸하여 섬기지 못하느니라',
    principle: '돈은 주인이 아니라 하나님을 섬기기 위한 선한 도구입니다.',
  },
  {
    id: 'v-matt6-33',
    reference: '마태복음 6:33',
    topic: '자족과 우선순위',
    text: '그런즉 너희는 먼저 그의 나라와 그의 의를 구하라 그리하면 이 모든 것을 너희에게 더하시리라',
    principle: '가정의 재정 목표가 단순한 축적을 넘어 하나님의 나라와 의를 구하는 방향을 향합니다.',
  },
  {
    id: 'v-heb13-5',
    reference: '히브리서 13:5',
    topic: '자족과 우선순위',
    text: '돈을 사랑하지 말고 있는 바를 족한 줄로 알라 그가 친히 말씀하시기를 내가 결코 너희를 버리지 아니하고 너희를 떠나지 아니하리라 하셨느니라',
    principle: '재정적 불안이 찾아올 때도 우리의 궁극적 안전은 계좌 잔고가 아닌 하나님의 신실하심에 있습니다.',
  },
];

export const DEFAULT_OWNERSHIP_DEED: OwnershipDeedState = {
  grantorName: '김청지',
  spouseOrWitness: '이은혜',
  date: '2026-11-01',
  assets: [
    { id: 'asset-1', category: '가정과 가족', itemName: '사랑하는 배우자와 자녀, 믿음의 가정', estimatedNote: '주께서 맡기신 가장 귀한 기업' },
    { id: 'asset-2', category: '직업과 소득', itemName: '현재 직장과 사업·근로 소득의 모든 원천', estimatedNote: '일할 수 있는 건강과 은사 포함' },
    { id: 'asset-3', category: '금융 자산', itemName: '입출금 계좌, 비상금 예금 및 적립 자산 일체', estimatedNote: '주님의 뜻대로 선하게 운용' },
    { id: 'asset-4', category: '주거 및 동산', itemName: '거주 공간, 차량 및 가정 내 모든 소유물', estimatedNote: '이웃을 환대하고 섬기는 공간' },
  ],
  prayer:
    '하늘 아버지, 내 삶과 손에 쥔 모든 것이 나의 공로가 아니라 주님의 은혜로 잠시 맡겨진 것임을 고백합니다. 이제 모든 소유권을 주님께 올려드리며, 두려움이나 탐심이 아닌 믿음과 지혜로 관리하는 충성된 청지기로 살겠습니다. 예수님의 이름으로 기도합니다. 아멘.',
  signed: true,
  signedAt: '2026-11-01',
};

export const DEFAULT_STEWARDSHIP_PLEDGE: StewardshipPledgeState = {
  pledgerName: '김청지',
  witnessName: '이은혜',
  date: '2026-11-01',
  clauses: [
    {
      id: 'pl-1',
      title: '1. 하나님의 소유권 인정',
      body: '나는 내게 있는 모든 물질과 시간, 재능의 궁극적인 주인이 하나님이심을 고백하며 청지기로서 충성스럽게 관리하겠습니다.',
      checked: true,
    },
    {
      id: 'pl-2',
      title: '2. 정직하고 성실한 30일 기록',
      body: '들어오고 나가는 모든 재정을 숨김없이 투명하게 기록하며, 매월 세운 예산을 기준으로 절제 있게 지출하겠습니다.',
      checked: true,
    },
    {
      id: 'pl-3',
      title: '3. 드림과 나눔의 우선순위',
      body: '수입이 생길 때 소비를 먼저 하지 않고, 십일조와 감사·구제의 몫을 가장 먼저 구별하여 기쁨으로 드리겠습니다.',
      checked: true,
    },
    {
      id: 'pl-4',
      title: '4. 부채 탈출과 보증 금지',
      body: '소비성 부채를 새로 만들지 않겠으며, 이미 있는 부채는 눈덩이 전략을 따라 성실히 상환하여 자유를 회복하겠습니다.',
      checked: true,
    },
    {
      id: 'pl-5',
      title: '5. 자족과 가족 간 재정 투명성',
      body: '세상의 소비 기준과 비교하지 않고 주신 것에 자족하며, 가족과 재정 현황을 정직하게 나누고 함께 기도하겠습니다.',
      checked: true,
    },
  ],
  customPledge: '매주 주일 저녁 가족과 함께 한 주간의 가계부를 돌아보고 감사 제목을 나눕니다.',
  signed: true,
  signedAt: '2026-11-01',
};

export const SAMPLE_DEBTS: DebtItem[] = [
  {
    id: 'debt-card-installment',
    creditor: '신한카드 할부잔액',
    debtType: '카드 할부',
    balance: 1450000,
    monthlyPayment: 250000,
    interestRate: 14.5,
    customPriority: 1,
    memo: '가전제품 및 생활 할부 잔여분 — 최우선 정리 대상',
  },
  {
    id: 'debt-student-loan',
    creditor: '한국장학재단',
    debtType: '학자금 대출',
    balance: 4800000,
    monthlyPayment: 180000,
    interestRate: 1.7,
    customPriority: 2,
    memo: '취업 후 상환 및 일반 학자금 잔액',
  },
  {
    id: 'debt-auto-loan',
    creditor: '하나캐피탈',
    debtType: '차량 할부금',
    balance: 9600000,
    monthlyPayment: 340000,
    interestRate: 5.9,
    customPriority: 3,
    memo: '가족 이동용 중형차 할부',
  },
  {
    id: 'debt-credit-loan',
    creditor: '국민은행 신용대출',
    debtType: '마이너스/신용대출',
    balance: 14200000,
    monthlyPayment: 380000,
    interestRate: 4.8,
    customPriority: 4,
    memo: '이전 전세자금 부족분 충당 대출',
  },
];

export const SAMPLE_BUDGET_2026_11: Record<string, number> = {
  'inc-salary': 4800000,
  'inc-bonus': 400000,
  'inc-other': 50000,
  'giv-tithe': 520000,
  'giv-offering': 150000,
  'giv-mission': 100000,
  'tax-income': 210000,
  'tax-insurance': 380000,
  'sav-emergency': 350000,
  'sav-installment': 300000,
  'sav-retirement': 200000,
  'debt-minimum': 1150000,
  'debt-snowball': 250000,
  'liv-housing': 520000,
  'liv-insurance': 190000,
  'liv-food': 550000,
  'liv-transport': 180000,
  'liv-education': 60000,
  'liv-childcare': 280000,
  'liv-clothing': 90000,
  'liv-personal': 140000,
  'liv-culture': 80000,
  'liv-medical': 90000,
};

export const SAMPLE_ENTRIES: LedgerEntry[] = [
  { id: 'e-01', date: '2026-11-01', group: 'income', accountId: 'inc-salary', description: '11월 정기 급여 입금', amount: 4800000, paymentMethod: '계좌이체', memo: '세전 기준 입금 및 공제 별도 기록' },
  { id: 'e-02', date: '2026-11-01', group: 'tax', accountId: 'tax-income', description: '근로소득세·지방소득세 원천징수', amount: 210000, paymentMethod: '자동이체' },
  { id: 'e-03', date: '2026-11-01', group: 'tax', accountId: 'tax-insurance', description: '국민연금·건강보험·고용보험', amount: 380000, paymentMethod: '자동이체' },
  { id: 'e-04', date: '2026-11-01', group: 'giving', accountId: 'giv-tithe', description: '11월 온전한 십일조', amount: 520000, paymentMethod: '계좌이체', memo: '첫 열매 구별하여 드림' },
  { id: 'e-05', date: '2026-11-02', group: 'living', accountId: 'liv-housing', description: '아파트 월 관리비 및 도시가스', amount: 285000, paymentMethod: '자동이체' },
  { id: 'e-06', date: '2026-11-03', group: 'savings', accountId: 'sav-emergency', description: '비상자금 파킹통장 이체', amount: 350000, paymentMethod: '자동이체', memo: '목표 100만원 달성 적립' },
  { id: 'e-07', date: '2026-11-04', group: 'living', accountId: 'liv-food', description: '주간 식재료 장보기 (하나로마트)', amount: 142000, paymentMethod: '체크카드' },
  { id: 'e-08', date: '2026-11-05', group: 'debt', accountId: 'debt-minimum', description: '신한카드·장학재단·캐피탈·국민은행 정기상환', amount: 1150000, paymentMethod: '자동이체' },
  { id: 'e-09', date: '2026-11-06', group: 'debt', accountId: 'debt-snowball', description: '신한카드 할부 스노우볼 추가상환', amount: 250000, paymentMethod: '계좌이체', memo: '1순위 부채 집중 상환' },
  { id: 'e-10', date: '2026-11-08', group: 'giving', accountId: 'giv-offering', description: '주일 감사헌금', amount: 75000, paymentMethod: '현금' },
  { id: 'e-11', date: '2026-11-09', group: 'living', accountId: 'liv-insurance', description: '가족 실손·보장성 보험료', amount: 188000, paymentMethod: '자동이체' },
  { id: 'e-12', date: '2026-11-10', group: 'living', accountId: 'liv-childcare', description: '자녀 방과후 및 학습비', amount: 280000, paymentMethod: '체크카드' },
  { id: 'e-13', date: '2026-11-11', group: 'living', accountId: 'liv-housing', description: '가족 휴대폰 및 인터넷 통신비', amount: 132000, paymentMethod: '자동이체' },
  { id: 'e-14', date: '2026-11-12', group: 'living', accountId: 'liv-transport', description: '주유 및 대중교통비', amount: 118000, paymentMethod: '체크카드' },
  { id: 'e-15', date: '2026-11-14', group: 'savings', accountId: 'sav-installment', description: '청약·목적 적금 납입', amount: 300000, paymentMethod: '자동이체' },
  { id: 'e-16', date: '2026-11-15', group: 'income', accountId: 'inc-bonus', description: '직무 수당 및 주말 특강 수입', amount: 400000, paymentMethod: '계좌이체' },
  { id: 'e-17', date: '2026-11-16', group: 'living', accountId: 'liv-food', description: '주말 식재료 및 가정식 반찬', amount: 168000, paymentMethod: '체크카드' },
  { id: 'e-18', date: '2026-11-17', group: 'giving', accountId: 'giv-mission', description: '국내외 선교 및 이웃 구제 후원', amount: 100000, paymentMethod: '계좌이체' },
  { id: 'e-19', date: '2026-11-18', group: 'living', accountId: 'liv-medical', description: '치과 정기검진 및 감기약', amount: 64000, paymentMethod: '체크카드' },
  { id: 'e-20', date: '2026-11-19', group: 'living', accountId: 'liv-education', description: '청지기 재정 도서 및 온라인 강의', amount: 48000, paymentMethod: '체크카드' },
  { id: 'e-21', date: '2026-11-20', group: 'savings', accountId: 'sav-retirement', description: '개인연금저축 적립', amount: 200000, paymentMethod: '자동이체' },
  { id: 'e-22', date: '2026-11-21', group: 'living', accountId: 'liv-personal', description: '지인 결혼식 축의금 및 교제', amount: 150000, paymentMethod: '현금', memo: '예산 14만원 소폭 초과 -> 조정 필요' },
  { id: 'e-23', date: '2026-11-22', group: 'giving', accountId: 'giv-offering', description: '추수감사주일 헌금', amount: 80000, paymentMethod: '현금' },
  { id: 'e-24', date: '2026-11-23', group: 'living', accountId: 'liv-food', description: '가족 외식 및 주간 과일·채소', amount: 265000, paymentMethod: '체크카드', memo: '예산 55만원 초과 경향 점검' },
  { id: 'e-25', date: '2026-11-24', group: 'living', accountId: 'liv-culture', description: '가족 공원 나들이 및 도서관', amount: 52000, paymentMethod: '체크카드' },
];

export const SAMPLE_ADJUSTMENTS: BudgetAdjustmentItem[] = [
  {
    id: 'adj-1',
    month: '2026-11',
    accountId: 'liv-food',
    currentAmount: 550000,
    targetAmount: 480000,
    actionPlan: '주간 식단표 미리 작성 후 장보기, 외식을 월 2회로 줄여 7만 원 절감 후 눈덩이 상환에 투입',
    priority: '높음',
    applied: false,
  },
  {
    id: 'adj-2',
    month: '2026-11',
    accountId: 'liv-housing',
    currentAmount: 520000,
    targetAmount: 470000,
    actionPlan: '휴대폰 요금제 알뜰폰 전환 및 미사용 OTT 구독 2건 해지 (월 5만 원 절감)',
    priority: '높음',
    applied: false,
  },
  {
    id: 'adj-3',
    month: '2026-11',
    accountId: 'liv-clothing',
    currentAmount: 90000,
    targetAmount: 60000,
    actionPlan: '계절 의류 비예산 충동구매 중단 및 필요한 품목만 사전 리스트업 후 구입',
    priority: '보통',
    applied: true,
  },
];

export const SAMPLE_CARD_USAGES: CardUsageEntry[] = [
  { id: 'card-1', month: '2026-06', date: '2026-06-25', cardName: '국민카드', cardType: '신용카드', category: '월 청구 총액', description: '6월 국민카드 생활/고정 청구액', amount: 890000, memo: '통신·관리비 포함' },
  { id: 'card-2', month: '2026-06', date: '2026-06-25', cardName: '신한카드', cardType: '신용카드', category: '월 청구 총액', description: '6월 신한카드 마트·외식 사용분', amount: 420000 },
  { id: 'card-3', month: '2026-07', date: '2026-07-25', cardName: '국민카드', cardType: '신용카드', category: '월 청구 총액', description: '7월 국민카드 월 사용액', amount: 940000 },
  { id: 'card-4', month: '2026-07', date: '2026-07-25', cardName: '신한카드', cardType: '신용카드', category: '월 청구 총액', description: '7월 신한카드 여름 휴가·식비', amount: 510000 },
  { id: 'card-5', month: '2026-08', date: '2026-08-25', cardName: '국민카드', cardType: '신용카드', category: '월 청구 총액', description: '8월 국민카드 월 사용액', amount: 860000 },
  { id: 'card-6', month: '2026-08', date: '2026-08-25', cardName: '신한카드', cardType: '신용카드', category: '월 청구 총액', description: '8월 신한카드 월 사용액', amount: 390000 },
  { id: 'card-7', month: '2026-09', date: '2026-09-25', cardName: '국민카드', cardType: '신용카드', category: '월 청구 총액', description: '9월 국민카드 명절·생활 사용분', amount: 1050000 },
  { id: 'card-8', month: '2026-09', date: '2026-09-25', cardName: '신한카드', cardType: '신용카드', category: '월 청구 총액', description: '9월 신한카드 월 사용액', amount: 440000 },
  { id: 'card-9', month: '2026-10', date: '2026-10-25', cardName: '국민카드', cardType: '신용카드', category: '월 청구 총액', description: '10월 국민카드 월 사용액', amount: 820000 },
  { id: 'card-10', month: '2026-10', date: '2026-10-25', cardName: '신한카드', cardType: '신용카드', category: '월 청구 총액', description: '10월 신한카드 월 사용액', amount: 360000 },
  { id: 'card-11', month: '2026-11', date: '2026-11-12', cardName: '국민카드', cardType: '신용카드', category: '식비/외식', description: '주간 마트 장보기 및 생필품', amount: 410000 },
  { id: 'card-12', month: '2026-11', date: '2026-11-18', cardName: '국민카드', cardType: '신용카드', category: '구독/통신', description: '통신비·인터넷·공과금 자동결제', amount: 340000 },
  { id: 'card-13', month: '2026-11', date: '2026-11-22', cardName: '신한카드', cardType: '신용카드', category: '교통/주유', description: '주유 및 대중교통 정산', amount: 265000 },
];

export function createSampleState(): StewardshipAppState {
  return {
    selectedMonth: '2026-11',
    accounts: DEFAULT_ACCOUNTS,
    paymentMethods: DEFAULT_PAYMENT_METHODS,
    entries: SAMPLE_ENTRIES,
    budgets: {
      '2026-11': { ...SAMPLE_BUDGET_2026_11 },
    },
    adjustments: SAMPLE_ADJUSTMENTS,
    debts: SAMPLE_DEBTS,
    cardUsages: SAMPLE_CARD_USAGES,
    snowballExtraMonthly: 250000,
    snowballMode: 'snowball',
    moneyMap: DEFAULT_MONEY_MAP,
    ownershipDeed: DEFAULT_OWNERSHIP_DEED,
    stewardshipPledge: DEFAULT_STEWARDSHIP_PLEDGE,
    verseMemos: {
      'v-ps24-1': { bookmarked: true, note: '매일 아침 가계부를 열기 전에 주인이 누구이신지 기억하기.' },
      'v-prov22-7': { bookmarked: true, note: '신한카드 할부 완납까지 외식 줄여서 눈덩이 상환액 30만원으로 늘려보기.' },
    },
  };
}

export function createEmptyState(startMonth?: string): StewardshipAppState {
  const now = new Date();
  const defaultMonth =
    startMonth || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  return {
    selectedMonth: defaultMonth,
    accounts: DEFAULT_ACCOUNTS.map((a) => ({ ...a })),
    paymentMethods: DEFAULT_PAYMENT_METHODS.map((pm) => ({ ...pm })),
    entries: [],
    budgets: {
      [defaultMonth]: {},
    },
    adjustments: [],
    debts: [],
    cardUsages: [],
    snowballExtraMonthly: 0,
    snowballMode: 'snowball',
    moneyMap: DEFAULT_MONEY_MAP.map((dest) => ({
      ...dest,
      notes: '',
      milestones: dest.milestones.map((m) => ({ ...m, completed: false })),
    })),
    ownershipDeed: {
      grantorName: '',
      spouseOrWitness: '',
      date: todayStr,
      assets: [],
      prayer: DEFAULT_OWNERSHIP_DEED.prayer,
      signed: false,
      signedAt: '',
    },
    stewardshipPledge: {
      ...DEFAULT_STEWARDSHIP_PLEDGE,
      pledgerName: '',
      witnessName: '',
      date: todayStr,
      clauses: DEFAULT_STEWARDSHIP_PLEDGE.clauses.map((c) => ({ ...c, checked: false })),
      customPledge: '',
      signed: false,
      signedAt: '',
    },
    verseMemos: {},
  };
}
