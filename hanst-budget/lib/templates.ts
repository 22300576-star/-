import type { IncomeGwan, TeamId } from './types';

/** 팀별 '자주 쓰는 항목' — 이름과 비목만 미리 채워 주는 입력 도우미 (금액은 비어 있음) */
export const TEAM_TEMPLATES: Record<TeamId, { name: string; hang: string; unitLabel: string }[]> = {
  hq: [
    { name: '행사 상해보험 가입', hang: '한스트/보험료', unitLabel: '명' },
    { name: '강사 사례비', hang: '한스트/인건비', unitLabel: '명' },
    { name: '강사 숙박비', hang: '한스트/숙박비', unitLabel: '박' },
    { name: '스태프 식비', hang: '한스트/식비', unitLabel: '명' },
    { name: '예비비', hang: '기타 사업비/예비비', unitLabel: '식' },
  ],
  plan: [
    { name: '프로그램 진행 소품', hang: '한스트/운영비', unitLabel: '개' },
    { name: '행사장·장비 대관', hang: '사업보조/대여비', unitLabel: '식' },
    { name: '리플렛·명찰 인쇄', hang: '한스트/인쇄비', unitLabel: '부' },
    { name: '사무용품', hang: '사무환경/사무용품비', unitLabel: '개' },
  ],
  deco: [
    { name: '무대·공간 장식 제작', hang: '한스트/운영비', unitLabel: '개' },
    { name: '현수막·배너 출력', hang: '한스트/광고 선전비', unitLabel: '장' },
    { name: '공간 연출 소품', hang: '한스트/운영비', unitLabel: '개' },
  ],
  saesum: [
    { name: '새섬 교육 자료 인쇄', hang: '한스트/인쇄비', unitLabel: '부' },
    { name: '팀별 모임 다과', hang: '조직관리/복리후생비', unitLabel: '조' },
    { name: '새섬 굿즈 제작', hang: '한스트/상품비', unitLabel: '개' },
    { name: '새섬 식대', hang: '한스트/식비', unitLabel: '명' },
  ],
  media: [
    { name: '촬영 장비 대여', hang: '사업보조/대여비', unitLabel: '일' },
    { name: '음향 장비 대여', hang: '사업보조/대여비', unitLabel: '일' },
    { name: '음원·폰트 라이선스', hang: '한스트/구독비', unitLabel: '건' },
    { name: '케이블·배터리 등 소모품', hang: '사무환경/소모품비', unitLabel: '개' },
  ],
  support: [
    { name: '생수·간식 구매', hang: '한스트/식비', unitLabel: '개' },
    { name: '운반 차량 임차', hang: '사업보조/대여비', unitLabel: '일' },
    { name: '구급·안전 물품', hang: '사무환경/소모품비', unitLabel: '식' },
    { name: '무전기 대여', hang: '사업보조/대여비', unitLabel: '대' },
  ],
};

export const INCOME_TEMPLATES: { gwan: IncomeGwan; name: string }[] = [
  { gwan: '이월금', name: '전년도 이월금' },
  { gwan: '학생경비', name: '총학생회 지원금' },
  { gwan: '교비 지원금', name: '학교 지원금' },
  { gwan: '사업 수익금', name: '참가비' },
];
