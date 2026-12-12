import type { GroupCandidate, Vote } from '@/types/models';

export interface RankedCandidate {
  restaurant_id: string;
  count: number;
}

export interface VoteTally {
  /** Ứng viên xếp theo số phiếu giảm dần; bằng phiếu thì quán được thêm trước đứng trước. */
  ranked: RankedCandidate[];
  totalVotes: number;
  maxVotes: number;
  /** Các quán đang dẫn đầu (rỗng nếu chưa có phiếu). */
  leaders: string[];
  /** Có từ 2 quán trở lên cùng dẫn đầu. App không tự chốt trong trường hợp này. */
  isTie: boolean;
}

/**
 * Tổng hợp phiếu bầu hợp lệ của một nhóm (Task #11).
 * Phiếu cho quán không nằm trong danh sách ứng viên bị bỏ qua.
 */
export function tallyVotes(candidates: GroupCandidate[], votes: Vote[]): VoteTally {
  const candidateIds = new Set(candidates.map((c) => c.restaurant_id));
  const counts = new Map<string, number>();
  for (const c of candidates) counts.set(c.restaurant_id, 0);

  let totalVotes = 0;
  for (const v of votes) {
    if (!candidateIds.has(v.restaurant_id)) continue;
    counts.set(v.restaurant_id, (counts.get(v.restaurant_id) ?? 0) + 1);
    totalVotes += 1;
  }

  const addedOrder = new Map(
    [...candidates]
      .sort((a, b) => a.added_at.localeCompare(b.added_at))
      .map((c, i) => [c.restaurant_id, i]),
  );

  const ranked = [...counts.entries()]
    .map(([restaurant_id, count]) => ({ restaurant_id, count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (addedOrder.get(a.restaurant_id) ?? 0) - (addedOrder.get(b.restaurant_id) ?? 0),
    );

  const maxVotes = ranked[0]?.count ?? 0;
  const leaders =
    maxVotes > 0 ? ranked.filter((r) => r.count === maxVotes).map((r) => r.restaurant_id) : [];

  return { ranked, totalVotes, maxVotes, leaders, isTie: leaders.length > 1 };
}
