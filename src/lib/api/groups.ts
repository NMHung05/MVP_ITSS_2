import { ensureAnonymousSession, getSupabaseClient } from '@/lib/supabase';
import type {
  Group,
  GroupCandidate,
  GroupMember,
  GroupPreview,
  Vote,
} from '@/types/models';

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error(
      'Chưa cấu hình Supabase. Hãy điền EXPO_PUBLIC_SUPABASE_URL và EXPO_PUBLIC_SUPABASE_ANON_KEY vào .env.',
    );
  }
  return supabase;
}

export async function createGroup(name: string, nickname: string): Promise<Group> {
  const supabase = requireClient();
  await ensureAnonymousSession();
  const { data, error } = await supabase.rpc('create_group', {
    p_name: name,
    p_nickname: nickname,
  });
  if (error) throw new Error(error.message);
  return data as Group;
}

export async function joinGroup(code: string, nickname: string): Promise<Group> {
  const supabase = requireClient();
  await ensureAnonymousSession();
  const { data, error } = await supabase.rpc('join_group', {
    p_code: code.trim().toUpperCase(),
    p_nickname: nickname,
  });
  if (error) {
    if (error.message.includes('GROUP_NOT_FOUND')) {
      throw new Error('Mã phòng không hợp lệ hoặc nhóm không tồn tại.');
    }
    throw new Error(error.message);
  }
  return data as Group;
}

export async function fetchMyGroups(): Promise<Group[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const uid = await ensureAnonymousSession();
  if (!uid) return [];

  const { data, error } = await supabase
    .from('groups')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('Failed to fetch groups:', error.message);
    return [];
  }
  return (data as Group[]) ?? [];
}

/**
 * Thông tin tối thiểu của nhóm cho người có mã phòng nhưng chưa là thành viên
 * (RLS không cho họ đọc bảng groups). Trả về null nếu mã không tồn tại.
 */
export async function fetchGroupPreview(code: string): Promise<GroupPreview | null> {
  const supabase = requireClient();
  await ensureAnonymousSession();
  const { data, error } = await supabase.rpc('get_group_preview', {
    p_code: code.trim().toUpperCase(),
  });
  if (error) throw new Error(error.message);
  const rows = (data as GroupPreview[] | null) ?? [];
  return rows[0] ?? null;
}

export async function fetchGroupRoom(code: string): Promise<{
  group: Group | null;
  preview: GroupPreview | null;
  members: GroupMember[];
  candidates: GroupCandidate[];
  votes: Vote[];
}> {
  const supabase = requireClient();
  await ensureAnonymousSession();

  const { data: group, error } = await supabase
    .from('groups')
    .select('*')
    .eq('code', code.trim().toUpperCase())
    .maybeSingle();

  if (error) throw new Error(error.message);

  if (!group) {
    // Không đọc được: hoặc mã sai, hoặc người dùng chưa là thành viên (RLS)
    const preview = await fetchGroupPreview(code);
    return { group: null, preview, members: [], candidates: [], votes: [] };
  }

  const gid = (group as Group).id;
  const [{ data: members }, { data: candidates }, { data: votes }] =
    await Promise.all([
      supabase.from('group_members').select('*').eq('group_id', gid),
      supabase.from('group_candidates').select('*').eq('group_id', gid),
      supabase.from('votes').select('*').eq('group_id', gid),
    ]);

  return {
    group: group as Group,
    preview: null,
    members: (members as GroupMember[]) ?? [],
    candidates: (candidates as GroupCandidate[]) ?? [],
    votes: (votes as Vote[]) ?? [],
  };
}

export async function addCandidate(groupId: string, restaurantId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.rpc('add_candidate', {
    p_group_id: groupId,
    p_restaurant_id: restaurantId,
  });
  if (error) throw new Error(error.message);
}

export async function castVote(groupId: string, restaurantId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.rpc('cast_vote', {
    p_group_id: groupId,
    p_restaurant_id: restaurantId,
  });
  if (error) throw new Error(error.message);
}

export async function confirmChoice(groupId: string, restaurantId: string): Promise<Group> {
  const supabase = requireClient();
  const { data, error } = await supabase.rpc('confirm_choice', {
    p_group_id: groupId,
    p_restaurant_id: restaurantId,
  });
  if (error) throw new Error(error.message);
  return data as Group;
}

/** Id các quán đã là ứng viên của nhóm (để danh sách gợi ý hiện "Đã thêm vào nhóm"). */
export async function fetchCandidateIds(groupId: string): Promise<string[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  await ensureAnonymousSession();
  const { data, error } = await supabase
    .from('group_candidates')
    .select('restaurant_id')
    .eq('group_id', groupId);
  if (error) {
    console.warn('Failed to fetch candidates:', error.message);
    return [];
  }
  return ((data as { restaurant_id: string }[] | null) ?? []).map((c) => c.restaurant_id);
}
