import type { TeamId } from './types';

export interface TeamInfo {
  id: TeamId;
  name: string;
  color: string;
  duty: string;
}

export const TEAMS: TeamInfo[] = [
  { id: 'hq', name: '본부팀', color: '#1E3A8A', duty: '전체 총괄, 보험, 외빈·강사 사례비, 예비비' },
  { id: 'plan', name: '기획운영팀', color: '#2563EB', duty: '프로그램 운영, 행사장·장비 대관, 인쇄물' },
  { id: 'deco', name: '데코팀', color: '#7C3AED', duty: '포토존·무대 제작, 현수막·배너, 공간 연출 소품' },
  { id: 'saesum', name: '새섬팀', color: '#059669', duty: '새섬 교육 자료, 팀별 모임 지원, 새섬 굿즈·식대' },
  { id: 'media', name: '미디어팀', color: '#D97706', duty: '촬영·음향 장비 임차, 라이선스, 홍보 콘텐츠 제작' },
  { id: 'support', name: '지원팀', color: '#DC2626', duty: '식음료·간식 보급, 운반·차량, 안전·구급 물품' },
];

export const TEAM_IDS: TeamId[] = TEAMS.map((t) => t.id);

const byId = new Map(TEAMS.map((t) => [t.id, t]));

export function getTeam(id: TeamId): TeamInfo {
  const t = byId.get(id);
  if (!t) throw new Error(`Unknown team: ${id}`);
  return t;
}

export function isTeamId(v: string | null | undefined): v is TeamId {
  return !!v && byId.has(v as TeamId);
}

export function teamOrder(id: TeamId): number {
  return TEAM_IDS.indexOf(id);
}

/** hex → rgba with alpha */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
