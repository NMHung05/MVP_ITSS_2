import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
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
import { buildDirectionsUrl } from '@/lib/directions';
import { formatPriceRange } from '@/lib/format';
import { estimateTrip, getCurrentTimeSlot, judgeTime } from '@/lib/recommend';
import { useClassCountdown, useOrigin } from '@/lib/store/filters';
import { useProfileStore } from '@/lib/store/profile';
import { ensureAnonymousSession, getSupabaseClient } from '@/lib/supabase';
import { tallyVotes } from '@/lib/votes';
import type {
  CrowdInfo,
  Group,
  GroupCandidate,
  GroupMember,
  GroupPreview,
  Restaurant,
  Vote,
} from '@/types/models';

interface RoomData {
  userId: string | null;
  restaurants: Restaurant[];
  crowdList: CrowdInfo[];
  group: Group | null;
  preview: GroupPreview | null;
  members: GroupMember[];
  candidates: GroupCandidate[];
  votes: Vote[];
}

/** Tải toàn bộ dữ liệu phòng. Không set state ở đây để effect chỉ set state trong callback. */
async function loadRoomData(code: string): Promise<RoomData> {
  const userId = await ensureAnonymousSession();
  const [{ restaurants, crowdList }, room] = await Promise.all([
    fetchRestaurantsWithCrowd(),
    fetchGroupRoom(code),
  ]);
  return { userId, restaurants, crowdList, ...room };
}

export default function GroupRoomScreen() {
  const params = useLocalSearchParams<{ code: string }>();
  const code = typeof params.code === 'string' ? params.code.toUpperCase() : '';

  const [data, setData] = useState<RoomData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const nickname = useProfileStore((s) => s.nickname);
  const setNickname = useProfileStore((s) => s.setNickname);
  const [joining, setJoining] = useState(false);
  const { origin, label: originLabel } = useOrigin();
  const countdown = useClassCountdown();

  const applyResult = useCallback((promise: Promise<RoomData>) => {
    return promise
      .then((next) => {
        setData(next);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu nhóm.');
      });
  }, []);

  const refresh = useCallback(
    () => applyResult(loadRoomData(code)),
    [applyResult, code],
  );

  useEffect(() => {
    void applyResult(loadRoomData(code));
  }, [applyResult, code]);

  const group = data?.group ?? null;
  const groupId = group?.id;

  // Realtime: tải lại khi nhóm, thành viên, ứng viên hoặc phiếu thay đổi
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !groupId) return;

    const onChange = () => void refresh();
    const channel = supabase
      .channel(`group-room-${groupId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'groups', filter: `id=eq.${groupId}` }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members', filter: `group_id=eq.${groupId}` }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_candidates', filter: `group_id=eq.${groupId}` }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'votes', filter: `group_id=eq.${groupId}` }, onChange)
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [groupId, refresh]);

  const members = useMemo(() => data?.members ?? [], [data]);
  const candidates = useMemo(() => data?.candidates ?? [], [data]);
  const votes = useMemo(() => data?.votes ?? [], [data]);
  const restaurants = useMemo(() => data?.restaurants ?? [], [data]);
  const crowdList = useMemo(() => data?.crowdList ?? [], [data]);
  const userId = data?.userId ?? null;

  const isMember = Boolean(userId && members.some((m) => m.user_id === userId));
  const myVote = votes.find((v) => v.user_id === userId)?.restaurant_id ?? null;
  const tally = useMemo(() => tallyVotes(candidates, votes), [candidates, votes]);
  const findRestaurant = (id: string) => restaurants.find((r) => r.id === id);
  const isDecided = group?.status === 'decided';

  async function handleJoin() {
    if (!nickname.trim()) {
      Alert.alert('Thiếu biệt danh', 'Vui lòng nhập biệt danh của bạn.');
      return;
    }
    setJoining(true);
    try {
      await joinGroup(code, nickname.trim());
      await refresh();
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
    // Expo Go: exp://<ip>:8081/--/g/CODE (chỉ mở được khi dev server đang chạy);
    // bản build/APK: itssn-teama://g/CODE. Mã phòng luôn kèm theo để nhập tay.
    const deepLink = Linking.createURL(`g/${code}`);
    await Share.share({
      message: `Mời bạn vào nhóm ăn trưa "${group?.name ?? ''}"!\nMã phòng: ${code}\nLink mở app: ${deepLink}\n(Nếu chưa có app, hãy mở Expo Go hoặc cài bản APK từ nhóm, rồi nhập mã phòng ở tab "Nhóm")`,
    });
  }

  // Thông tin so sánh của từng ứng viên, tính từ điểm xuất phát của chính người xem
  function describeCandidateTime(r: Restaurant): { text: string; color: string } {
    const trip = estimateTrip(r, origin, crowdList, getCurrentTimeSlot());
    const base =
      trip.totalMin != null
        ? `Cách ${originLabel} ${trip.distanceM}m · đi + ăn ~${trip.totalMin}p`
        : `Cách ${originLabel} ${trip.distanceM}m · đi bộ khứ hồi ~${trip.walkRoundTripMin}p`;
    if (countdown.minutes == null) return { text: base, color: Palette.textMuted };
    const { status } = judgeTime(trip, countdown.minutes);
    if (status === 'late') return { text: `${base} · không kịp giờ`, color: Palette.dangerText };
    if (status === 'tight') return { text: `${base} · sát giờ`, color: Palette.tightText };
    if (status === 'ok') return { text: `${base} · kịp giờ`, color: Palette.okText };
    return { text: `${base} · chưa rõ chờ món, ăn`, color: Palette.textMuted };
  }

  async function handleDirections(r: Restaurant) {
    try {
      await Linking.openURL(buildDirectionsUrl(r, origin));
    } catch {
      Alert.alert('Không mở được bản đồ', 'Hãy tìm địa chỉ quán trên Google Maps.');
    }
  }

  async function handleCopyCode() {
    await Clipboard.setStringAsync(code);
    Alert.alert('Đã sao chép', `Mã phòng ${code} đã được sao chép.`);
  }

  async function handleVote(restaurantId: string) {
    if (!group || isDecided) return;
    try {
      await castVote(group.id, restaurantId);
      await refresh();
    } catch (err) {
      Alert.alert(
        'Lỗi bình chọn',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    }
  }

  async function doConfirm(restaurantId: string) {
    if (!group) return;
    try {
      await confirmChoice(group.id, restaurantId);
      await refresh();
    } catch (err) {
      Alert.alert(
        'Không thể chốt quán',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    }
  }

  // Chốt quán là quyết định chung của nhóm: luôn hỏi lại, và cảnh báo nếu quán chưa dẫn đầu
  function handleConfirm(restaurantId: string) {
    const name = findRestaurant(restaurantId)?.name ?? restaurantId;
    const count = tally.ranked.find((r) => r.restaurant_id === restaurantId)?.count ?? 0;
    const isLeader = tally.leaders.includes(restaurantId);
    let message = `Cả nhóm sẽ thấy "${name}" là quán đã chốt (${count} phiếu).`;
    if (tally.totalVotes === 0) {
      message = `Chưa có ai bình chọn. Vẫn chốt "${name}"?`;
    } else if (!isLeader) {
      message = `"${name}" chưa dẫn đầu (${count}/${tally.maxVotes} phiếu). Nhóm đã thống nhất chọn quán này?`;
    } else if (tally.isTie) {
      message = `"${name}" đang đồng phiếu với quán khác (${count} phiếu). Nhóm đã thống nhất chọn quán này?`;
    }
    Alert.alert('Chốt quán cho cả nhóm?', message, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Chốt quán', onPress: () => void doConfirm(restaurantId) },
    ]);
  }

  if (!data && !loadError) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Palette.primary} />
      </View>
    );
  }

  if (loadError && !data) {
    return (
      <View style={styles.pad}>
        <EmptyState
          title="Không tải được phòng nhóm"
          description={`Kiểm tra kết nối mạng rồi thử lại. (${loadError})`}
          actionLabel="Thử lại"
          onAction={() => void refresh()}
        />
      </View>
    );
  }

  if (!group && !data?.preview) {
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

  if (!group || !isMember) {
    const preview = data?.preview;
    return (
      <View style={styles.pad}>
        <View style={styles.card}>
          <Text style={styles.title}>{preview?.name ?? group?.name ?? 'Nhóm ăn trưa'}</Text>
          <Text style={styles.sub}>
            Mã phòng: {code}
            {preview ? ` · ${preview.member_count} thành viên` : ''}
          </Text>
          {preview?.status === 'decided' ? (
            <Text style={styles.tieText}>Nhóm này đã chốt quán. Bạn vẫn có thể vào xem.</Text>
          ) : null}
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

  const decidedRestaurant = group.decided_restaurant_id
    ? findRestaurant(group.decided_restaurant_id)
    : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {isDecided ? (
        <View style={styles.decidedBanner}>
          <Text style={styles.decidedTitle}>
            Đã chốt: {decidedRestaurant?.name ?? group.decided_restaurant_id}
          </Text>
          {decidedRestaurant?.address ? (
            <Text style={styles.decidedSub}>{decidedRestaurant.address}</Text>
          ) : null}
          {group.decided_restaurant_id ? (
            <View style={styles.rowBtns}>
              <Pressable
                style={styles.decidedBtn}
                onPress={() =>
                  router.push({
                    pathname: '/restaurants/[id]',
                    params: { id: group.decided_restaurant_id as string },
                  })
                }
              >
                <Text style={styles.decidedBtnText}>Xem chi tiết quán</Text>
              </Pressable>
              {decidedRestaurant ? (
                <Pressable
                  style={styles.decidedBtn}
                  onPress={() => void handleDirections(decidedRestaurant)}
                >
                  <Text style={styles.decidedBtnText}>Chỉ đường</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.title}>{group.name}</Text>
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
              <Text style={styles.memberText}>
                {m.nickname}
                {m.user_id === userId ? ' (bạn)' : ''}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>
            {isDecided ? 'Kết quả bình chọn' : 'Ứng viên bình chọn'} ({tally.ranked.length})
          </Text>
          {!isDecided ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(tabs)',
                  params: { group: code, groupId: group.id },
                })
              }
            >
              <Text style={styles.linkText}>+ Thêm quán</Text>
            </Pressable>
          ) : null}
        </View>

        {tally.ranked.length > 0 ? (
          <Text style={styles.sub}>
            {tally.totalVotes}/{members.length} thành viên đã bình chọn
            {myVote ? '' : isDecided ? '' : ' · Bạn chưa bình chọn'}
          </Text>
        ) : null}

        {!isDecided && tally.totalVotes === 0 && tally.ranked.length > 0 ? (
          <Text style={styles.sub}>Chưa có phiếu bầu nào. Hãy chọn quán bạn thích!</Text>
        ) : null}

        {!isDecided && tally.isTie ? (
          <Text style={styles.tieText}>
            Đang đồng phiếu ({tally.maxVotes} phiếu). App không tự chốt: nhóm có thể bình chọn thêm hoặc thống nhất rồi xác nhận quán.
          </Text>
        ) : null}

        {tally.ranked.length === 0 ? (
          <Text style={styles.sub}>
            Chưa có quán ứng viên. Bấm &quot;+ Thêm quán&quot; để chọn từ danh sách gợi ý.
          </Text>
        ) : (
          tally.ranked.map(({ restaurant_id, count }) => {
            const r = findRestaurant(restaurant_id);
            const votedByMe = myVote === restaurant_id;
            const share = tally.totalVotes > 0 ? count / tally.totalVotes : 0;
            const isChosen = isDecided && group.decided_restaurant_id === restaurant_id;

            return (
              <View key={restaurant_id} style={styles.candidateRow}>
                <Pressable
                  style={styles.candidateInfo}
                  onPress={() =>
                    router.push({ pathname: '/restaurants/[id]', params: { id: restaurant_id } })
                  }
                >
                  <Text style={styles.candidateName}>
                    {isChosen ? '✓ ' : ''}
                    {r?.name ?? restaurant_id}
                  </Text>
                  {r ? (
                    <Text style={styles.sub}>
                      {formatPriceRange(r.price_min, r.price_max)}
                      {r.rating != null ? ` · ${r.rating.toFixed(1)}★` : ''}
                    </Text>
                  ) : null}
                  {r ? (() => {
                    const info = describeCandidateTime(r);
                    return <Text style={[styles.timeInfo, { color: info.color }]}>{info.text}</Text>;
                  })() : null}
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${Math.round(share * 100)}%` }]} />
                  </View>
                  <Text style={styles.voteCount}>
                    {count} phiếu{votedByMe ? ' · bạn đã chọn' : ''}
                  </Text>
                </Pressable>

                {!isDecided ? (
                  <View style={styles.candidateActions}>
                    <Pressable
                      style={[styles.voteBtn, votedByMe && styles.voteBtnActive]}
                      onPress={() => handleVote(restaurant_id)}
                    >
                      <Text style={[styles.voteBtnText, votedByMe && styles.voteBtnTextActive]}>
                        {votedByMe ? 'Đã chọn' : 'Bình chọn'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.confirmBtn}
                      onPress={() => handleConfirm(restaurant_id)}
                    >
                      <Text style={styles.confirmBtnText}>Xác nhận quán</Text>
                    </Pressable>
                  </View>
                ) : null}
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
  decidedBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: Palette.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  decidedBtnText: { fontSize: 13, fontWeight: '700', color: Palette.okText },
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
  timeInfo: { fontSize: 12, fontWeight: '600' },
  voteCount: { fontSize: 13, fontWeight: '700', color: Palette.primary },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.surfaceAlt,
    overflow: 'hidden',
    marginTop: 4,
  },
  barFill: { height: 6, borderRadius: 3, backgroundColor: Palette.primary },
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
