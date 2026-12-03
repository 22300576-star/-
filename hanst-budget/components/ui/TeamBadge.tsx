import { getTeam } from '@/lib/teams';
import type { TeamId } from '@/lib/types';

export function TeamBadge({ teamId, size = 'sm' }: { teamId: TeamId; size?: 'sm' | 'md' }) {
  const t = getTeam(teamId);
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md font-semibold text-white ${
        size === 'md' ? 'px-2.5 py-1 text-sm' : 'px-2 py-0.5 text-xs'
      }`}
      style={{ backgroundColor: t.color }}
    >
      {t.name}
    </span>
  );
}
