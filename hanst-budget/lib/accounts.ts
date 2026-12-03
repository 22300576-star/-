/**
 * 장 → 관 → 항 계정 체계 (총학생회 재정운용 체계를 따름).
 * - 운영비·기타 사업비: 관을 목록에서 고른다
 * - 정기/비정기 사업비: 관 = 사업명을 직접 적는다 (gwan: null)
 */
export interface AccountHang {
  jang: string;
  gwan: string;
  hang: string;
  description: string;
}

interface GwanDef {
  /** null = 관(사업명)을 직접 입력 */
  gwan: string | null;
  hangs: [string, string][];
}
interface JangDef {
  jang: string;
  gwans: GwanDef[];
}

export const JANGS = ['운영비', '정기 사업비', '비정기 사업비', '기타 사업비'];

const PROJECT_EXPENSE: [string, string][] = [
  ['광고 선전비', '현수막·배너·포스터 등 홍보물 제작과 광고 비용.'],
  ['보험료', '행사 참가자 상해보험 등 보험 가입 비용.'],
  ['상품비', '행사 등에서 상품·굿즈·기념품을 구입하거나 제작한 비용.'],
  ['식비', '행사 및 사업을 진행하면서 내부인 및 행사 참여자, 외부인 대상으로 지출되는 식비.'],
  ['운영비', '해당 사업을 진행함에 있어 필요한 물품 구입 비용(설치비, 운영비, 사업비, 박스 구입비, 이벤트비, 관리비, 스태프 단체복 등).'],
  ['인건비', '의뢰비, 근로비, 디자인비, 포스터 디자인비, 엔지니어 비용 등의 지출.'],
  ['인쇄비', '리플렛·명찰·자료집 등 인쇄·제본 비용.'],
];

export const EXPENSE_CATALOG: JangDef[] = [
  {
    jang: '운영비',
    gwans: [
      {
        gwan: '사무환경',
        hangs: [
          ['사무용품비', '소모품 중 사무 목적으로 구입하고 지급한 금액.'],
          ['소모품비', '사무용품을 제외한 소모품 구입 비용.'],
          ['비품비', '1년 이상 사용하는 비품 구입 비용.'],
        ],
      },
      {
        gwan: '사업보조',
        hangs: [
          ['수선비', '비품·시설을 고치는 데 든 비용.'],
          ['수수료비용', '송금·결제·발급 수수료 등.'],
          ['여비교통비', '업무 수행을 위한 교통비·출장비.'],
          ['이자비용', '차입금 등에 대한 이자.'],
          ['접대비', '외부 손님 응대에 든 비용.'],
          ['대여비', '대여료, 사다리차, 악기/장비 대여비, 장소 대여비, 버스대절비, 프린터기 대여 등의 비용.'],
        ],
      },
      {
        gwan: '조직관리',
        hangs: [
          ['교육 훈련비', '구성원 교육·훈련에 드는 비용.'],
          ['명함제작비', '명함 제작 비용.'],
          ['복리후생비', '조직유지비, 업무유지비, 다과비, 내부행사비 등.'],
          ['회식비', '한 학기에 인당 20,000원 × 1회를 기준으로 하며, 10,000원 × 2회로 나눠 쓸 수 있다.'],
          ['회의비', '인당 1,000원 × 1회 기준. 회의가 4시간을 넘으면 인당 5,000원 식비를 더할 수 있다.'],
          ['통신비', '전화·문자·인터넷 요금.'],
          ['판공비', '대표자 업무 추진 비용.'],
          ['구독비', '음원·폰트·소프트웨어 라이선스 및 구독 비용.'],
        ],
      },
      { gwan: '지원비', hangs: [['지원금', '다른 기구·구성원에게 지원하는 금액.']] },
    ],
  },
  { jang: '정기 사업비', gwans: [{ gwan: null, hangs: PROJECT_EXPENSE }] },
  { jang: '비정기 사업비', gwans: [{ gwan: null, hangs: PROJECT_EXPENSE }] },
  {
    jang: '기타 사업비',
    gwans: [
      {
        gwan: '기타 사업비',
        hangs: [
          ['예비비', '추가로 지출될 가능성이 있어 변동가능성을 위한 예비 지출.'],
          ['재해 손실', '재해·사고로 생긴 손실.'],
        ],
      },
    ],
  },
];

const PROJECT_INCOME: [string, string][] = [
  ['사업 수익금', '사업 진행으로 생긴 수익(입점비, 참가비, 판매 수익, 후원금 등).'],
  ['교비 지원금', '학교 부서·기관에서 받은 지원금.'],
];

export const INCOME_CATALOG: JangDef[] = [
  {
    jang: '운영비',
    gwans: [
      { gwan: '이월금', hangs: [['이월금', '지난 회계에서 넘어온 금액.']] },
      { gwan: '학생경비', hangs: [['학생경비', '교내 구성원에 대한 지원금.']] },
    ],
  },
  { jang: '정기 사업비', gwans: [{ gwan: null, hangs: PROJECT_INCOME }] },
  { jang: '비정기 사업비', gwans: [{ gwan: null, hangs: PROJECT_INCOME }] },
  { jang: '기타 사업비', gwans: [{ gwan: '기타 사업비', hangs: [['기타 수입', '이자 수입 등 그 밖의 수입.']] }] },
];

export type CatalogKind = 'expense' | 'income';
const catalogOf = (k: CatalogKind) => (k === 'expense' ? EXPENSE_CATALOG : INCOME_CATALOG);

/** 장에서 고를 수 있는 관 목록. null이면 관(사업명)을 직접 적는다 */
export function gwanChoices(kind: CatalogKind, jang: string): string[] | null {
  const j = catalogOf(kind).find((x) => x.jang === jang);
  if (!j) return [];
  if (j.gwans.some((g) => g.gwan === null)) return null;
  return j.gwans.map((g) => g.gwan as string);
}

/** 장·관에서 고를 수 있는 항 목록 */
export function hangChoices(kind: CatalogKind, jang: string, gwan: string): { hang: string; description: string }[] {
  const j = catalogOf(kind).find((x) => x.jang === jang);
  if (!j) return [];
  const g = j.gwans.find((x) => x.gwan === null) ?? j.gwans.find((x) => x.gwan === gwan);
  return g ? g.hangs.map(([hang, description]) => ({ hang, description })) : [];
}

export function hangDescription(kind: CatalogKind, hang: string): string {
  for (const j of catalogOf(kind)) for (const g of j.gwans) for (const [h, d] of g.hangs) if (h === hang) return d;
  return '';
}

/** 지출 항 평면 목록 (공개 화면·검색용). 사업비의 관은 장 이름으로 둔다 */
export const EXPENSE_ACCOUNTS: AccountHang[] = EXPENSE_CATALOG.flatMap((j) =>
  j.gwans.flatMap((g) => g.hangs.map(([hang, description]) => ({ jang: j.jang, gwan: g.gwan ?? j.jang, hang, description }))),
);

export const EXPENSE_JANGS = JANGS;

/** 카탈로그 키 = `장/항` (장 안에서 항 이름은 유일) */
export function accountKey(a: Pick<AccountHang, 'jang' | 'hang'>): string {
  return `${a.jang}/${a.hang}`;
}

const byKey = new Map(EXPENSE_ACCOUNTS.map((a) => [accountKey(a), a]));

/** 예전 키(`관/항`)를 새 키(`장/항`)로 */
const LEGACY_GWAN: Record<string, string> = { 사무환경: '운영비', 사업보조: '운영비', 조직관리: '운영비', 한스트: '정기 사업비' };
export function normalizeHangKey(key: string): string {
  if (!key || byKey.has(key)) return key;
  const [gwan, hang] = key.split('/');
  if (!hang) return key;
  const jang = LEGACY_GWAN[gwan];
  if (!jang) return key;
  if (byKey.has(`${jang}/${hang}`)) return `${jang}/${hang}`;
  const other = EXPENSE_ACCOUNTS.find((a) => a.hang === hang);
  if (other) return accountKey(other);
  return jang === '정기 사업비' ? '정기 사업비/운영비' : key;
}

export const UNASSIGNED: AccountHang = { jang: '미분류', gwan: '미분류', hang: '비목 미지정', description: '' };

export function getAccount(key: string): AccountHang {
  if (!key) return UNASSIGNED;
  const a = byKey.get(key) ?? byKey.get(normalizeHangKey(key));
  if (a) return a;
  const [jang = '기타 사업비', hang = key] = key.split('/');
  return { jang, gwan: jang, hang, description: '' };
}

export function accountPath(key: string): string {
  const a = getAccount(key);
  return a.gwan === a.jang ? a.jang : `${a.jang} › ${a.gwan}`;
}

export const JANG_ORDER = [...JANGS, '미분류'];

/** 드롭다운 optgroup 용: `장 › 관` → 항 목록 */
export function groupedAccounts(): { label: string; options: AccountHang[] }[] {
  const groups = new Map<string, AccountHang[]>();
  for (const a of EXPENSE_ACCOUNTS) {
    const label = a.gwan === a.jang ? a.jang : `${a.jang} › ${a.gwan}`;
    groups.set(label, [...(groups.get(label) ?? []), a]);
  }
  return Array.from(groups, ([label, options]) => ({ label, options }));
}

/** 수입 항 → 기본 장 (장을 따로 적지 않은 예전 데이터용) */
export const INCOME_JANG: Record<string, string> = {
  이월금: '운영비',
  학생경비: '운영비',
  '사업 수익금': '정기 사업비',
  '교비 지원금': '정기 사업비',
  '기타 수입': '기타 사업비',
};
