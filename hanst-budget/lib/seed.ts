import type { BudgetDocument, BudgetItem, Fund, IncomeItem, PaymentMethod, StoredStatus, TeamId } from './types';

/** 외부 이미지 의존 없이 쓰는 가짜 영수증 (SVG data URL) */
export function sampleReceiptSvg(vendor: string, date: string, title: string, amount: number): string {
  const nf = new Intl.NumberFormat('ko-KR');
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="520" viewBox="0 0 360 520">
<rect width="360" height="520" fill="#ffffff"/>
<rect x="0.5" y="0.5" width="359" height="519" fill="none" stroke="#cbd5e1"/>
<text x="180" y="56" font-family="sans-serif" font-size="22" font-weight="700" text-anchor="middle" fill="#0f172a">영 수 증</text>
<text x="180" y="84" font-family="sans-serif" font-size="13" text-anchor="middle" fill="#475569">${esc(vendor)}</text>
<line x1="24" y1="104" x2="336" y2="104" stroke="#94a3b8" stroke-dasharray="4 4"/>
<text x="24" y="136" font-family="sans-serif" font-size="13" fill="#334155">거래일시</text>
<text x="336" y="136" font-family="sans-serif" font-size="13" text-anchor="end" fill="#334155">${esc(date)} 14:12</text>
<text x="24" y="168" font-family="sans-serif" font-size="13" fill="#334155">품목</text>
<text x="336" y="168" font-family="sans-serif" font-size="13" text-anchor="end" fill="#334155">${esc(title.slice(0, 18))}</text>
<text x="24" y="200" font-family="sans-serif" font-size="13" fill="#334155">결제</text>
<text x="336" y="200" font-family="sans-serif" font-size="13" text-anchor="end" fill="#334155">승인 완료</text>
<line x1="24" y1="224" x2="336" y2="224" stroke="#94a3b8" stroke-dasharray="4 4"/>
<text x="24" y="262" font-family="sans-serif" font-size="16" font-weight="700" fill="#0f172a">합계</text>
<text x="336" y="262" font-family="sans-serif" font-size="18" font-weight="700" text-anchor="end" fill="#0f172a">${nf.format(amount)}원</text>
<text x="180" y="400" font-family="sans-serif" font-size="46" font-weight="800" text-anchor="middle" fill="#e2e8f0" transform="rotate(-18 180 400)">SAMPLE</text>
<text x="180" y="490" font-family="sans-serif" font-size="11" text-anchor="middle" fill="#94a3b8">2027 HanST 예결산 데모용 가짜 영수증</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

interface Row {
  teamId: TeamId;
  hang: string;
  name: string;
  vendor: string;
  fund: Fund;
  unitPrice: number;
  quantity: number;
  unitLabel: string;
  actual: number | null;
  date: string | null;
  pay: PaymentMethod | null;
  receipt: 'image' | 'url' | null;
  status: StoredStatus;
  reason: string;
  note?: string;
}

const ROWS: Row[] = [
  { teamId: 'hq', hang: '한스트/보험료', name: '전체 행사 상해보험 가입', vendor: 'DB손해보험', fund: '비학생회비', unitPrice: 4500, quantity: 520, unitLabel: '명', actual: 2288000, date: '2027-02-10', pay: '계좌이체', receipt: 'url', status: '정산완료', reason: '새내기·스태프 전원 단체 상해보험. 최종 가입 인원 508명으로 줄어 예산보다 적게 집행.' },
  { teamId: 'hq', hang: '한스트/인건비', name: '강사 사례비 및 숙박비', vendor: '강사 3인', fund: '비학생회비', unitPrice: 550000, quantity: 3, unitLabel: '명', actual: 1650000, date: '2027-02-17', pay: '계좌이체', receipt: 'url', status: '정산완료', reason: '주제 강연 강사 3인 사례비(1인 450,000원)와 1박 숙박비(1인 100,000원).' },
  { teamId: 'hq', hang: '한스트/식비', name: '전체 스태프 OT 식비', vendor: '한동 맘스터치', fund: '학생회비', unitPrice: 9000, quantity: 120, unitLabel: '명', actual: 1152000, date: '2027-02-08', pay: '공용카드', receipt: 'image', status: '영수증검토', reason: 'OT 참석 인원이 108명에서 128명으로 늘어 식비가 초과됨.' },
  { teamId: 'plan', hang: '한스트/운영비', name: '프로그램 진행 소품 구입', vendor: '다이소 포항양덕점', fund: '비학생회비', unitPrice: 3500, quantity: 150, unitLabel: '개', actual: 498700, date: '2027-02-12', pay: '공용카드', receipt: 'image', status: '영수증검토', reason: '레크리에이션·조별 미션용 소품(호루라기, 색 테이프, 집게 등) 구입.' },
  { teamId: 'plan', hang: '사업보조/대여비', name: '효암채플 음향·조명 추가 임차', vendor: '사운드웍스', fund: '비학생회비', unitPrice: 1800000, quantity: 1, unitLabel: '식', actual: 1800000, date: '2027-02-16', pay: '계좌이체', receipt: 'url', status: '정산완료', reason: '개회·폐회 예배용 무빙라이트 8대와 추가 스피커 임차.' },
  { teamId: 'plan', hang: '한스트/인쇄비', name: '행사 리플렛·명찰 인쇄', vendor: '한동인쇄', fund: '비학생회비', unitPrice: 1900, quantity: 600, unitLabel: '부', actual: null, date: null, pay: null, receipt: null, status: '지출대기', reason: '시안 확정 후 2월 넷째 주 발주 예정.' },
  { teamId: 'deco', hang: '한스트/운영비', name: '캠퍼스 포토존 목재·시트지 제작', vendor: '포항목재상사', fund: '비학생회비', unitPrice: 425000, quantity: 2, unitLabel: '개', actual: 912300, date: '2027-02-11', pay: '개인선결제', receipt: null, status: '지출대기', reason: '목재 단가 인상과 시트지 재출력으로 초과. 팀장 개인카드 선결제, 영수증 제출 대기.' },
  { teamId: 'deco', hang: '한스트/광고 선전비', name: '대형 현수막 및 X배너 출력', vendor: '애드프린트', fund: '비학생회비', unitPrice: 68000, quantity: 10, unitLabel: '장', actual: 642000, date: '2027-02-09', pay: '공용카드', receipt: 'url', status: '정산완료', reason: '정문·학관 대형 현수막 4장, 건물별 X배너 6장 출력.' },
  { teamId: 'deco', hang: '한스트/운영비', name: '무대 배경 데코 소품', vendor: '미정', fund: '비학생회비', unitPrice: 12000, quantity: 45, unitLabel: '개', actual: null, date: null, pay: null, receipt: null, status: '예산편성', reason: '무대 디자인 확정 후 구입 예정.' },
  { teamId: 'saesum', hang: '한스트/인쇄비', name: '새섬 사전 교육 자료집 제본', vendor: '한동인쇄', fund: '비학생회비', unitPrice: 4200, quantity: 130, unitLabel: '부', actual: 520000, date: '2027-02-05', pay: '계좌이체', receipt: 'url', status: '정산완료', reason: '새섬 130명 사전 교육용 48쪽 자료집 무선 제본.' },
  { teamId: 'saesum', hang: '조직관리/복리후생비', name: '새섬 팀별 조모임 다과비', vendor: '쿠팡', fund: '학생회비', unitPrice: 30000, quantity: 26, unitLabel: '조', actual: 754800, date: '2027-02-13', pay: '개인선결제', receipt: 'image', status: '영수증검토', reason: '26개 조 사전 모임 다과. 새섬팀장이 일괄 주문 후 선결제.' },
  { teamId: 'saesum', hang: '한스트/상품비', name: '새섬 단체 식별 굿즈 제작', vendor: '마플샵', fund: '비학생회비', unitPrice: 9800, quantity: 130, unitLabel: '개', actual: null, date: null, pay: null, receipt: null, status: '지출대기', reason: '새섬 식별용 반다나 제작. 시안 승인 완료, 결제 대기.' },
  { teamId: 'media', hang: '사업보조/대여비', name: '행사 기록용 카메라·렌즈 대여', vendor: '렌탈스튜디오 포항', fund: '비학생회비', unitPrice: 180000, quantity: 4, unitLabel: '일', actual: 720000, date: '2027-02-14', pay: '계좌이체', receipt: 'url', status: '정산완료', reason: '풀프레임 바디 2대·줌렌즈 2개 4일 대여.' },
  { teamId: 'media', hang: '한스트/구독비', name: '홍보 영상용 음원·폰트 라이선스', vendor: 'Artlist', fund: '비학생회비', unitPrice: 99000, quantity: 2, unitLabel: '건', actual: 214500, date: '2027-02-03', pay: '공용카드', receipt: 'url', status: '정산완료', reason: '홍보 영상 배경음원 1년 라이선스와 상업용 폰트 1종.', note: '달러 결제 환율 변동으로 초과' },
  { teamId: 'media', hang: '사무환경/소모품비', name: '무대 중계 케이블·배터리', vendor: '쿠 팡', fund: '비학생회비', unitPrice: 23000, quantity: 12, unitLabel: '개', actual: 251600, date: '2027-02-07', pay: '공용카드', receipt: 'image', status: '영수증검토', reason: 'SDI 케이블 20m 4개, NP-F 배터리 8개 구입.' },
  { teamId: 'support', hang: '한스트/식비', name: '생수 및 간식 대량 구매', vendor: '이마트 포항점', fund: '비학생회비', unitPrice: 2100, quantity: 600, unitLabel: '개', actual: 1198400, date: '2027-02-15', pay: '공용카드', receipt: 'url', status: '정산완료', reason: '3일간 참가자·스태프 보급용 생수 500ml와 개별 포장 간식.' },
  { teamId: 'support', hang: '사업보조/대여비', name: '물품 운반용 1톤 트럭 임차', vendor: '포항렌트카', fund: '비학생회비', unitPrice: 110000, quantity: 3, unitLabel: '일', actual: 330000, date: '2027-02-15', pay: '계좌이체', receipt: 'url', status: '정산완료', reason: '무대 자재·보급품 운반용 1톤 트럭 3일 임차.' },
  { teamId: 'support', hang: '사업보조/대여비', name: '구급약품·안전조끼·무전기 대여', vendor: '세이프티렌탈', fund: '비학생회비', unitPrice: 485000, quantity: 1, unitLabel: '식', actual: null, date: null, pay: null, receipt: null, status: '지출대기', reason: '무전기 20대·안전조끼 40벌 대여와 구급함 보충. 행사 종료 후 반납 시 결제.' },
];

const SEED_TIME = '2027-02-21T14:30:00+09:00';

function buildItems(): BudgetItem[] {
  return ROWS.map((r, idx) => {
    const n = String(idx + 1).padStart(2, '0');
    const budgetAmount = r.unitPrice * r.quantity;
    return {
      id: `seed-${n}`,
      teamId: r.teamId,
      hang: r.hang,
      name: r.name,
      vendor: r.vendor,
      fund: r.fund,
      unitPrice: r.unitPrice,
      quantity: r.quantity,
      unitLabel: r.unitLabel,
      budgetAmount,
      revisedAmount: null,
      actualAmount: r.actual,
      executedAt: r.date,
      paymentMethod: r.pay,
      reason: r.reason,
      receipt:
        r.receipt === 'image'
          ? {
              kind: 'image',
              dataUrl: sampleReceiptSvg(r.vendor, r.date ?? '', r.name, r.actual ?? 0),
              fileName: `receipt-${n}.svg`,
              uploadedAt: SEED_TIME,
            }
          : r.receipt === 'url'
            ? { kind: 'url', url: `https://example.com/receipts/hanst-2027-${n}.pdf`, uploadedAt: SEED_TIME }
            : null,
      status: r.status,
      note: r.note ?? '',
      createdAt: `2027-01-${String(10 + idx).padStart(2, '0')}T09:00:00+09:00`,
      updatedAt: SEED_TIME,
    };
  });
}

const INCOMES: IncomeItem[] = [
  { id: 'inc-01', gwan: '이월금', name: '2026 한스트 이월금', fund: '학생회비', amount: 1840000, actualAmount: 1840000, basis: '2026 결산 잔액 이월', note: '' },
  { id: 'inc-02', gwan: '학생경비', name: '총학생회 한스트 지원금', fund: '학생회비', amount: 4000000, actualAmount: 4000000, basis: '총학생회 정기 지원', note: '' },
  { id: 'inc-03', gwan: '교비 지원금', name: '학생지원팀 행사 지원금', fund: '비학생회비', amount: 12000000, actualAmount: 12000000, basis: '학생지원팀 지원 결정액', note: '' },
  { id: 'inc-04', gwan: '사업 수익금', name: '새내기 참가비', fund: '비학생회비', amount: 5660000, actualAmount: 5420000, basis: '20,000원 × 283명 (실납부 271명)', note: '미납 12명 독려 중' },
];

export function createSeedDocument(): BudgetDocument {
  return {
    meta: {
      title: '2027 한동대학교 한스트(HanST) 예결산안',
      orgName: '2027 한스트 기획운영팀',
      fiscalYear: 2027,
      version: 1,
      updatedAt: SEED_TIME,
    },
    incomes: INCOMES.map((i) => ({ ...i })),
    allocations: [
      { teamId: 'hq', amount: 6000000 },
      { teamId: 'plan', amount: 4500000 },
      { teamId: 'deco', amount: 3500000 },
      { teamId: 'saesum', amount: 3000000 },
      { teamId: 'media', amount: 2500000 },
      { teamId: 'support', amount: 4000000 },
    ],
    items: buildItems(),
    shareLinks: [{ shareId: 'hanst-2027', createdAt: SEED_TIME, mode: 'live' }],
  };
}
