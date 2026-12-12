import { describe, expect, it } from '@jest/globals';
import { tallyVotes } from '@/lib/votes';
import type { GroupCandidate, Vote } from '@/types/models';

const cand = (restaurant_id: string, added_at: string): GroupCandidate => ({
  group_id: 'g1',
  restaurant_id,
  added_by: 'u1',
  added_at,
});
const vote = (user_id: string, restaurant_id: string): Vote => ({
  group_id: 'g1',
  user_id,
  restaurant_id,
  updated_at: '2026-12-12T11:00:00Z',
});

const candidates = [
  cand('a', '2026-12-12T10:00:00Z'),
  cand('b', '2026-12-12T10:01:00Z'),
  cand('c', '2026-12-12T10:02:00Z'),
];

describe('tallyVotes', () => {
  it('handles no votes: no leaders, no tie, keeps candidates in added order', () => {
    const t = tallyVotes(candidates, []);
    expect(t.totalVotes).toBe(0);
    expect(t.leaders).toEqual([]);
    expect(t.isTie).toBe(false);
    expect(t.ranked.map((r) => r.restaurant_id)).toEqual(['a', 'b', 'c']);
  });

  it('ranks by vote count and finds a single leader', () => {
    const t = tallyVotes(candidates, [vote('u1', 'b'), vote('u2', 'b'), vote('u3', 'c')]);
    expect(t.ranked).toEqual([
      { restaurant_id: 'b', count: 2 },
      { restaurant_id: 'c', count: 1 },
      { restaurant_id: 'a', count: 0 },
    ]);
    expect(t.leaders).toEqual(['b']);
    expect(t.isTie).toBe(false);
  });

  it('detects a tie between leaders', () => {
    const t = tallyVotes(candidates, [vote('u1', 'a'), vote('u2', 'c')]);
    expect(t.isTie).toBe(true);
    expect(t.leaders).toEqual(['a', 'c']);
    expect(t.maxVotes).toBe(1);
  });

  it('ignores votes for restaurants that are not candidates', () => {
    const t = tallyVotes(candidates, [vote('u1', 'zzz'), vote('u2', 'a')]);
    expect(t.totalVotes).toBe(1);
    expect(t.leaders).toEqual(['a']);
  });
});
