/**
 * 2027 HanST 예산요청서 양식(설정 시트)의 목록을 그대로 옮겼다.
 * 세부팀만 기획운영팀에 맞게 바꿨다 (양식 안내: "팀은 노란색 '세부팀' 목록만 고쳐 주세요").
 */

export const TEAM = { name: '기획운영팀', code: '기운' } as const;

export const SUBTEAMS = [
  { id: 'day15', name: 'Day1&5' },
  { id: 'day2', name: 'Day2' },
  { id: 'day3', name: 'Day3' },
  { id: 'day4', name: 'Day4' },
  { id: 'chapel', name: '채플팀' },
  { id: 'lead', name: '기운 팀장진' },
] as const;

export type SubteamId = (typeof SUBTEAMS)[number]['id'];

export const CATEGORIES = [
  { name: '운영비', rule: '프로그램 진행에 드는 소모품·진행 경비' },
  { name: '식비', rule: '끼니가 되는 식사' },
  { name: '간식비', rule: '간식·음료·다과' },
  { name: '상품비', rule: '참가자에게 주는 상품·기념품' },
  { name: '인쇄비', rule: '현수막·포스터·책자·명찰 등 출력물' },
  { name: '기자재비', rule: '장비 구매·대여 (다시 쓰는 물품)' },
  { name: '무대설치비', rule: '무대·음향·조명 설치' },
  { name: '부스설치비', rule: '부스·천막·테이블 설치와 대여' },
  { name: '기타', rule: '위에 해당 없음 (산출근거에 사유 기재)' },
] as const;

export const UNITS = ['개', '봉', '박스', '세트', '장', '부', '병', '롤', '대', '인분', '명', '회', '식'] as const;
export const PRIORITIES = ['상', '중', '하'] as const;
export const METHODS = ['선결제 필수', '후결제 가능', '확인 중'] as const;
/** 재원: 본부 회계가 적는다 */
export const FUNDS = ['후원금', 'OT비', '지원금', '교비비', '국고'] as const;
/** 학교 증빙 대상 재원 (요약 시트 H5 = 교비비 + 국고 승인액) */
export const SCHOOL_FUNDS: readonly string[] = ['교비비', '국고'];

/** 양식의 입력 줄: 10행 ~ 209행 */
export const FIRST_ROW = 10;
export const MAX_ROWS = 200;

/** 양식 날짜 목록 범위 (설정!P4:P123 = 2027-01-01부터 120일) */
export const DATE_MIN = '2027-01-01';
export const DATE_MAX = '2027-04-30';

export const categoryRule = (name: string) => CATEGORIES.find((c) => c.name === name)?.rule ?? '';
export const subteamById = (id: string) => SUBTEAMS.find((s) => s.id === id);
export const subteamIndex = (name: string) => SUBTEAMS.findIndex((s) => s.name === name);
