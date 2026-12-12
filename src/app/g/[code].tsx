import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import { Palette } from '@/constants/palette';
import {
  castVote,
  confirmChoice,
  fetchGroupRoom,
  joinGroup,
} from '@/lib/api/groups';
import { fetchRestaurantsWithCrowd } from '@/lib/api/restaurants';
import { formatPriceRange } from '@/lib/format';
import { ensureAnonymousSession, getSupabaseClient } from '@/lib/supabase';
import type {
  Group,
  GroupCandidate,
  GroupMember,
  Restaurant,
  Vote,
} from '@/types/models';

export default function GroupRoomScreen() {
  const params = useLocalSearchParams<{ code: string }>();
  const code = typeof params.code === 'string' ? params.code.toUpperCase() : '';

  const [userId, setUserId] = useState<string | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [candidates, setCandidates] = useState<GroupCandidate[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [nickname, setNickname] = useState('');
  const [joining, setJoining] = useState(false);

  const loadRoom = useCallback(async () => {
    try {
      const uid = await ensureAnonymousSession();
      setUserId(uid);

      const [{ restaurants: restList }, room] = await Promise.all([
        fetchRestaurantsWithCrowd(),
        fetchGroupRoom(code),
      ]);
      setRestaurants(restList);
      if (!room.group) {
        setNotFound(true);
        setGroup(null);
      } else {
        setNotFound(false);
        setGroup(room.group);
        setMembers(room.members);
        setCandidates(room.candidates);
        setVotes(room.votes);
      }
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void loadRoom();
  }, [loadRoom]);

  // Realtime subscription when inside a valid group
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !group?.id) return;

    const channel = supabase
      .channel(`group-room-${group.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'groups', filter: `id=eq.${group.id}` },
        () => void loadRoom(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'group_members', filter: `group_id=eq.${group.id}` },
        () => void loadRoom(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'group_candidates', filter: `group_id=eq.${group.id}` },
        () => void loadRoom(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'votes', filter: `group_id=eq.${group.id}` },
        () => void loadRoom(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [group?.id, loadRoom]);

  const isMember = useMemo(
    () => Boolean(userId && members.some((m) => m.user_id === userId)),
    [userId, members],
  );

  const myVote = useMemo(
    () => votes.find((v) => v.user_id === userId)?.restaurant_id ?? null,
    [votes, userId],
  );

  const voteCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of votes) {
      counts[v.restaurant_id] = (counts[v.restaurant_id] ?? 0) + 1;
    }
    return counts;
  }, [votes]);

  const sortedCandidates = useMemo(() => {
    return [...candidates].sort(
      (a, b) => (voteCounts[b.restaurant_id] ?? 0) - (voteCounts[a.restaurant_id] ?? 0),
    );
  }, [candidates, voteCounts]);

  const maxVotes = useMemo(
    () =>
      sortedCandidates.reduce(
        (max, c) => Math.max(max, voteCounts[c.restaurant_id] ?? 0),
        0,
      ),
    [sortedCandidates, voteCounts],
  );

  const isTie = useMemo(() => {
    if (maxVotes === 0) return false;
    const leaders = sortedCandidates.filter(
      (c) => (voteCounts[c.restaurant_id] ?? 0) === maxVotes,
    );
    return leaders.length > 1;
  }, [sortedCandidates, voteCounts, maxVotes]);

  async function handleJoin() {
    if (!nickname.trim()) {
      Alert.alert('Thiếu biệt danh', 'Vui lòng nhập biệt danh của bạn.');
      return;
    }
    setJoining(true);
    try {
      await joinGroup(code, nickname.trim());
      await loadRoom();
    } catch (err) {
      Alert.alert(
        'Không thể tham gia',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setJoining(false);
    }
  }

  async function handleShareInvite() {
    const deepLink = `itssn-teama://g/${code}`;
    await Share.share({
      message: `Mời bạn vào nhóm ăn trưa "${group?.name ?? ''}"!\nMã phòng: ${code}\nLink mở app: ${deepLink}\n(Nếu chưa có app, hãy mở Expo Go hoặc cài bản APK từ nhóm)`,
    });
  }

  async function handleCopyCode() {
    await Clipboard.setStringAsync(code);
    Alert.alert('Đã sao chép', `Mã phòng ${code} đã được sao chép.`);
  }

  async function handleVote(restaurantId: string) {
    if (!group) return;
    try {
      await castVote(group.id, restaurantId);
      await loadRoom();
    } catch (err) {
      Alert.alert(
        'Lỗi bình chọn',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    }
  }

  async function handleConfirm(restaurantId: string) {
    if (!group) return;
    try {
      await confirmChoice(group.id, restaurantId);
      await loadRoom();
    } catch (err) {
      Alert.alert(
        'Không thể chốt quán',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Palette.primary} />
      </View>
    );
  }

  if (notFound) {
    return (
      <View style={styles.pad}>
        <EmptyState
          title="Mã không hợp lệ hoặc nhóm không tồn tại"
          description={`Không tìm thấy phòng với mã "${code}". Kiểm tra lại mã mời với bạn bè nhé.`}
          actionLabel="Về danh sách nhóm"
          onAction={() => router.replace('/(tabs)/groups')}
        />
      </View>
    );
  }

  if (!isMember) {
    return (
      <View style={styles.pad}>
        <View style={styles.card}>
          <Text style={styles.title}>Tham gia nhóm ({code})</Text>
          <Text style={styles.sub}>
            Nhập biệt danh để vào phòng và cùng bình chọn quán ăn trưa.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Biệt danh của bạn"
            value={nickname}
            onChangeText={setNickname}
            placeholderTextColor={Palette.textMuted}
          />
          <Pressable
            style={styles.primaryBtn}
            onPress={handleJoin}
            disabled={joining}
          >
            <Text style={styles.primaryBtnText}>
              {joining ? 'Đang vào...' : 'Tham gia ngay'}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const decidedRestaurant = group?.decided_restaurant_id
    ? restaurants.find((r) => r.id === group.decided_restaurant_id)
    : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {group?.status === 'decided' ? (
        <View style={styles.decidedBanner}>
          <Text style={styles.decidedTitle}>
            Đã chốt: {decidedRestaurant?.name ?? group.decided_restaurant_id}
          </Text>
          {decidedRestaurant?.address ? (
            <Text style={styles.decidedSub}>{decidedRestaurant.address}</Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.title}>{group?.name}</Text>
        <Text style={styles.sub}>Mã phòng: {code}</Text>
        <View style={styles.rowBtns}>
          <Pressable style={styles.primaryBtnFlex} onPress={handleShareInvite}>
            <Text style={styles.primaryBtnText}>Chia sẻ link mời</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={handleCopyCode}>
            <Text style={styles.secondaryBtnText}>Copy mã</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Thành viên ({members.length})</Text>
        <View style={styles.memberWrap}>
          {members.map((m) => (
            <View key={m.user_id} style={styles.memberPill}>
              <Text style={styles.memberText}>{m.nickname}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>
            Ứng viên bình chọn ({sortedCandidates.length})
          </Text>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(tabs)',
                params: { group: code, groupId: group?.id },
              })
            }
          >
            <Text style={styles.linkText}>+ Thêm quán</Text>
          </Pressable>
        </View>

        {votes.length === 0 && sortedCandidates.length > 0 ? (
          <Text style={styles.sub}>Chưa có phiếu bầu nào. Hãy chọn quán bạn thích!</Text>
        ) : null}

        {isTie ? (
          <Text style={styles.tieText}>
            Đang đồng phiếu ({maxVotes} phiếu). Nhóm có thể bình chọn thêm hoặc xác nhận quán.
          </Text>
        ) : null}

        {sortedCandidates.length === 0 ? (
          <Text style={styles.sub}>
            Chưa có quán ứng viên. Bấm &quot;+ Thêm quán&quot; để chọn từ danh sách gợi ý.
          </Text>
        ) : (
          sortedCandidates.map((c) => {
            const r = restaurants.find((item) => item.id === c.restaurant_id);
            const count = voteCounts[c.restaurant_id] ?? 0;
            const votedByMe = myVote === c.restaurant_id;

            return (
              <View key={c.restaurant_id} style={styles.candidateRow}>
                <View style={styles.candidateInfo}>
                  <Text style={styles.candidateName}>
                    {r?.name ?? c.restaurant_id}
                  </Text>
                  {r ? (
                    <Text style={styles.sub}>
                      {formatPriceRange(r.price_min, r.price_max)}
                      {r.rating != null ? ` · ${r.rating.toFixed(1)}★` : ''}
                    </Text>
                  ) : null}
                  <Text style={styles.voteCount}>{count} phiếu</Text>
                </View>

                <View style={styles.candidateActions}>
                  <Pressable
                    style={[
                      styles.voteBtn,
                      votedByMe && styles.voteBtnActive,
                    ]}
                    onPress={() => handleVote(c.restaurant_id)}
                  >
                    <Text
                      style={[
                        styles.voteBtnText,
                        votedByMe && styles.voteBtnTextActive,
                      ]}
                    >
                      {votedByMe ? 'Đã chọn' : 'Bình chọn'}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.confirmBtn}
                    onPress={() => handleConfirm(c.restaurant_id)}
                  >
                    <Text style={styles.confirmBtnText}>Xác nhận quán</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pad: { flex: 1, padding: 16, backgroundColor: Palette.bg },
  decidedBanner: {
    backgroundColor: Palette.okBg,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  decidedTitle: { fontSize: 17, fontWeight: '800', color: Palette.okText },
  decidedSub: { fontSize: 13, color: Palette.okText, marginTop: 4 },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 10,
  },
  title: { fontSize: 18, fontWeight: '800', color: Palette.text },
  sub: { fontSize: 13, color: Palette.textSecondary },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: Palette.text },
  input: {
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: Palette.text,
    backgroundColor: Palette.bg,
  },
  rowBtns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  primaryBtn: {
    backgroundColor: Palette.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryBtnFlex: {
    flex: 1,
    backgroundColor: Palette.primary,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  secondaryBtn: {
    backgroundColor: Palette.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryBtnText: { color: Palette.primary, fontWeight: '700', fontSize: 14 },
  memberWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  memberPill: {
    backgroundColor: Palette.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  memberText: { fontSize: 13, fontWeight: '600', color: Palette.text },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  linkText: { fontSize: 14, fontWeight: '700', color: Palette.primary },
  tieText: {
    fontSize: 13,
    color: Palette.tightText,
    backgroundColor: Palette.tightBg,
    padding: 8,
    borderRadius: 8,
  },
  candidateRow: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    paddingTop: 12,
    gap: 8,
  },
  candidateInfo: { gap: 2 },
  candidateName: { fontSize: 15, fontWeight: '700', color: Palette.text },
  voteCount: { fontSize: 13, fontWeight: '700', color: Palette.primary },
  candidateActions: { flexDirection: 'row', gap: 8 },
  voteBtn: {
    flex: 1,
    backgroundColor: Palette.surfaceAlt,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  voteBtnActive: { backgroundColor: Palette.primarySoft },
  voteBtnText: { fontSize: 13, fontWeight: '700', color: Palette.text },
  voteBtnTextActive: { color: Palette.primary },
  confirmBtn: {
    backgroundColor: Palette.okBg,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmBtnText: { fontSize: 13, fontWeight: '700', color: Palette.okText },
});
