export interface AccountHang {
  jang: string;
  gwan: string;
  hang: string;
  description: string;
}

/** 지출 장·관·항 카탈로그 (레퍼런스 총학생회 계정 체계를 HanST용으로 축약) */
export const EXPENSE_ACCOUNTS: AccountHang[] = [
  { jang: '운영비', gwan: '사무환경', hang: '사무용품비', description: '소모품 중 사무 목적으로 구입하고 지급한 금액.' },
  { jang: '운영비', gwan: '사무환경', hang: '소모품비', description: '사무용품을 제외한 소모품 구입 비용.' },
  { jang: '운영비', gwan: '사무환경', hang: '비품비', description: '1년 이상 사용하는 비품 구입 비용.' },
  { jang: '운영비', gwan: '사업보조', hang: '대여비', description: '장비·장소·차량 대여료, 사다리차, 악기 대여 등의 비용.' },
  { jang: '운영비', gwan: '사업보조', hang: '수수료비용', description: '송금·결제·발급 수수료 등.' },
  { jang: '운영비', gwan: '사업보조', hang: '여비교통비', description: '업무 수행을 위한 교통비·출장비.' },
  { jang: '운영비', gwan: '사업보조', hang: '운반비', description: '물품 운송·택배·퀵 비용.' },
  { jang: '운영비', gwan: '조직관리', hang: '회의비', description: '인당 1,000원 × 1회 기준. 회의가 4시간을 넘으면 인당 5,000원 식비를 더할 수 있다.' },
  { jang: '운영비', gwan: '조직관리', hang: '복리후생비', description: '조직유지비, 업무유지비, 다과비, 내부행사비 등.' },
  { jang: '운영비', gwan: '조직관리', hang: '교육 훈련비', description: '스태프 교육·훈련에 드는 비용.' },
  { jang: '정기 사업비', gwan: '한스트', hang: '운영비', description: '행사 진행에 필요한 물품 구입·설치·운영 비용.' },
  { jang: '정기 사업비', gwan: '한스트', hang: '인쇄비', description: '리플렛·명찰·자료집 등 인쇄·제본 비용.' },
  { jang: '정기 사업비', gwan: '한스트', hang: '광고 선전비', description: '현수막·배너·홍보물 제작 비용.' },
  { jang: '정기 사업비', gwan: '한스트', hang: '상품비', description: '굿즈·기념품 제작 비용.' },
  { jang: '정기 사업비', gwan: '한스트', hang: '식비', description: '행사 참여자·스태프 대상으로 지출되는 식비.' },
  { jang: '정기 사업비', gwan: '한스트', hang: '보험료', description: '행사 참가자 상해보험 등 보험 가입 비용.' },
  { jang: '정기 사업비', gwan: '한스트', hang: '인건비', description: '강사 사례비, 섭외비, 의뢰비 등의 지출.' },
  { jang: '정기 사업비', gwan: '한스트', hang: '숙박비', description: '외빈·강사 숙박 비용.' },
  { jang: '정기 사업비', gwan: '한스트', hang: '구독비', description: '음원·폰트·소프트웨어 라이선스 및 구독 비용.' },
  { jang: '기타 사업비', gwan: '기타 사업비', hang: '예비비', description: '추가로 지출될 가능성에 대비한 예비 지출.' },
];

/** 항 이름은 같은 관 안에서 유일. 카탈로그 키 = `관/항` */
export function accountKey(a: Pick<AccountHang, 'gwan' | 'hang'>): string {
  return `${a.gwan}/${a.hang}`;
}

const byKey = new Map(EXPENSE_ACCOUNTS.map((a) => [accountKey(a), a]));

export const UNASSIGNED: AccountHang = { jang: '미분류', gwan: '미분류', hang: '비목 미지정', description: '' };

export function getAccount(key: string): AccountHang {
  if (!key) return UNASSIGNED;
  const a = byKey.get(key);
  if (a) return a;
  const [gwan = '기타', hang = key] = key.split('/');
  return { jang: '기타 사업비', gwan, hang, description: '' };
}

export function accountPath(key: string): string {
  const a = getAccount(key);
  return `${a.jang} › ${a.gwan}`;
}

export const JANG_ORDER = ['운영비', '정기 사업비', '비정기 사업비', '기타 사업비', '미분류'];

/** 드롭다운 optgroup 용: `장 > 관` → 항 목록 */
export function groupedAccounts(): { label: string; options: AccountHang[] }[] {
  const groups = new Map<string, AccountHang[]>();
  for (const a of EXPENSE_ACCOUNTS) {
    const label = `${a.jang} > ${a.gwan}`;
    const list = groups.get(label) ?? [];
    list.push(a);
    groups.set(label, list);
  }
  return Array.from(groups, ([label, options]) => ({ label, options }));
}

export const INCOME_JANG: Record<string, string> = {
  이월금: '운영비',
  학생경비: '운영비',
  '사업 수익금': '정기 사업비',
  '교비 지원금': '정기 사업비',
};
