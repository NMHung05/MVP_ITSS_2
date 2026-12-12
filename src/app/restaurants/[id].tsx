import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CrowdBadge } from '@/components/CrowdBadge';
import { EmptyState } from '@/components/EmptyState';
import { UnverifiedBadge } from '@/components/UnverifiedBadge';
import { Palette } from '@/constants/palette';
import { addCandidate } from '@/lib/api/groups';
import { fetchRestaurantDetail } from '@/lib/api/restaurants';
import { buildDirectionsUrl } from '@/lib/directions';
import { formatPriceRange } from '@/lib/format';
import {
  describeTimeVerdict,
  estimateTrip,
  getCurrentTimeSlot,
  type VerdictMessage,
} from '@/lib/recommend';
import { useClassCountdown, useOrigin } from '@/lib/store/filters';
import type { CrowdInfo, MenuItem, Restaurant, Review } from '@/types/models';

export default function RestaurantDetailScreen() {
  const params = useLocalSearchParams<{ id: string; groupId?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const groupId = typeof params.groupId === 'string' ? params.groupId : undefined;

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [crowdList, setCrowdList] = useState<CrowdInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false);
  const { origin, label: originLabel } = useOrigin();
  const countdown = useClassCountdown();

  useEffect(() => {
    if (!id) return; // không có id: màn hình hiển thị "Không tìm thấy quán" (xem bên dưới)
    let active = true;
    fetchRestaurantDetail(id)
      .then((res) => {
        if (!active) return;
        setRestaurant(res.restaurant);
        setMenuItems(res.menuItems);
        setReviews(res.reviews);
        setCrowdList(res.crowd);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading && id) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Palette.primary} />
      </View>
    );
  }

  if (!restaurant) {
    return (
      <View style={styles.pad}>
        <EmptyState
          title="Không tìm thấy quán"
          description="Quán ăn này không tồn tại hoặc chưa có trong dữ liệu."
        />
      </View>
    );
  }

  const slot = getCurrentTimeSlot();
  const currentCrowd =
    crowdList.find((c) => c.time_slot === slot) ?? crowdList[0] ?? null;
  const trip = estimateTrip(restaurant, origin, crowdList, slot);
  const verdict = describeTimeVerdict(trip, countdown.minutes);

  async function handleDirections() {
    if (!restaurant) return;
    const url = buildDirectionsUrl(restaurant, origin);
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Không mở được bản đồ', 'Hãy tìm địa chỉ quán trên Google Maps.');
    }
  }

  async function handleAddToGroup() {
    if (!groupId || !restaurant) return;
    try {
      await addCandidate(groupId, restaurant.id);
      setAdded(true);
    } catch (err) {
      Alert.alert(
        'Không thể thêm quán',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {restaurant.image_url ? (
        <Image
          source={{ uri: restaurant.image_url }}
          style={styles.heroImage}
          contentFit="cover"
        />
      ) : (
        <View style={styles.imagePlaceholder}>
          <Text style={styles.muted}>Chưa có ảnh quán</Text>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.titleRow}>
          <Text style={styles.name}>{restaurant.name}</Text>
          {restaurant.rating != null ? (
            <Text style={styles.rating}>{restaurant.rating.toFixed(1)}★</Text>
          ) : null}
        </View>
        <Text style={styles.address}>{restaurant.address}</Text>
        <Text style={styles.meta}>
          Giá: {formatPriceRange(restaurant.price_min, restaurant.price_max)} · Phục vụ:{' '}
          {restaurant.avg_serve_min != null
            ? `~${restaurant.avg_serve_min}p`
            : 'Chưa xác định'}{' '}
          · Ăn:{' '}
          {restaurant.avg_eat_min != null
            ? `~${restaurant.avg_eat_min}p`
            : 'Chưa xác định'}
        </Text>

        <View style={styles.badges}>
          <CrowdBadge crowd={currentCrowd} />
          {!restaurant.verified ? <UnverifiedBadge /> : null}
        </View>

        <Pressable style={styles.directionsBtn} onPress={handleDirections}>
          <Text style={styles.directionsBtnText}>Chỉ đường đi bộ (Google Maps)</Text>
        </Pressable>

        {groupId ? (
          <Pressable
            style={[styles.groupBtn, added && styles.groupBtnDone]}
            onPress={handleAddToGroup}
            disabled={added}
          >
            <Text style={[styles.groupBtnText, added && styles.groupBtnTextDone]}>
              {added ? 'Đã thêm vào nhóm' : '+ Thêm vào danh sách bình chọn'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Có kịp giờ học không?</Text>
        {countdown.classTime ? (
          <Text style={styles.muted}>
            Vào lớp lúc {countdown.classTime}
            {countdown.passed ? ' (đã qua giờ này)' : ` · còn ${countdown.minutes} phút`}
          </Text>
        ) : countdown.minutes != null ? (
          <Text style={styles.muted}>Còn {countdown.minutes} phút trước giờ học</Text>
        ) : null}
        <TripRow
          label={`Đi bộ từ ${originLabel}`}
          value={`~${trip.walkMin} phút (${trip.distanceM}m)`}
        />
        <TripRow label="Đi bộ khứ hồi" value={`~${trip.walkRoundTripMin} phút`} />
        <TripRow
          label="Chờ món"
          value={trip.waitMin != null ? `~${trip.waitMin} phút` : 'Chưa xác định'}
        />
        <TripRow
          label="Ăn"
          value={trip.eatMin != null ? `~${trip.eatMin} phút` : 'Chưa xác định'}
        />
        <TripRow
          label="Tổng cộng"
          value={trip.totalMin != null ? `~${trip.totalMin} phút` : 'Chưa đủ số liệu'}
          strong
        />
        <VerdictBox verdict={verdict} />
        <Text style={styles.note}>
          Thời gian đi bộ ước lượng từ khoảng cách theo đường thẳng × 1.3, tốc độ 80 m/phút.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Thực đơn ({menuItems.length})</Text>
        {menuItems.length === 0 ? (
          <Text style={styles.muted}>Chưa có thông tin thực đơn.</Text>
        ) : (
          menuItems.map((m) => (
            <View key={m.id} style={styles.menuRow}>
              {m.image_url ? (
                <Image
                  source={{ uri: m.image_url }}
                  style={styles.menuImg}
                  contentFit="cover"
                />
              ) : null}
              <View style={styles.menuInfo}>
                <View style={styles.menuHeader}>
                  <Text style={styles.menuName}>{m.name}</Text>
                  <Text style={styles.menuPrice}>
                    {Math.round(m.price / 1000)}k
                  </Text>
                </View>
                {m.description ? (
                  <Text style={styles.menuDesc}>{m.description}</Text>
                ) : null}
                {!m.verified ? <UnverifiedBadge /> : null}
              </View>
            </View>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Nhận xét ({reviews.length})</Text>
        {reviews.length === 0 ? (
          <Text style={styles.muted}>Chưa có nhận xét nào.</Text>
        ) : (
          reviews.map((rv) => (
            <View key={rv.id} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewAuthor}>{rv.author}</Text>
                <Text style={styles.rating}>{rv.rating.toFixed(1)}★</Text>
              </View>
              <Text style={styles.reviewContent}>{rv.content}</Text>
              {!rv.verified ? <UnverifiedBadge /> : null}
            </View>
          ))
        )}
      </View>

      <View style={styles.sourceBox}>
        <Text style={styles.note}>
          Nguồn dữ liệu: {restaurant.source ?? 'Chưa ghi nguồn'}
        </Text>
        <Text style={styles.note}>
          Cập nhật: {restaurant.updated_at ? restaurant.updated_at.slice(0, 10) : 'Chưa rõ'}
          {restaurant.verified ? ' · Đã xác minh' : ' · Chưa xác minh tại quán'}
        </Text>
      </View>
    </ScrollView>
  );
}

function TripRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.tripRow}>
      <Text style={[styles.tripLabel, strong && styles.tripStrong]}>{label}</Text>
      <Text style={[styles.tripValue, strong && styles.tripStrong]}>{value}</Text>
    </View>
  );
}

const VERDICT_COLORS: Record<VerdictMessage['tone'], { bg: string; fg: string }> = {
  ok: { bg: Palette.okBg, fg: Palette.okText },
  tight: { bg: Palette.tightBg, fg: Palette.tightText },
  late: { bg: Palette.dangerBg, fg: Palette.dangerText },
  neutral: { bg: Palette.neutralBg, fg: Palette.neutralText },
};

function VerdictBox({ verdict }: { verdict: VerdictMessage }) {
  const colors = VERDICT_COLORS[verdict.tone];
  return (
    <View style={[styles.verdict, { backgroundColor: colors.bg }]}>
      <Text style={[styles.verdictText, { color: colors.fg }]}>{verdict.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.bg },
  content: { paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pad: { padding: 16 },
  heroImage: { width: '100%', aspectRatio: 16 / 9 },
  imagePlaceholder: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: Palette.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    backgroundColor: Palette.surface,
    marginTop: 12,
    padding: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Palette.border,
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  name: { flex: 1, fontSize: 20, fontWeight: '800', color: Palette.text },
  rating: { fontSize: 15, fontWeight: '700', color: '#D97706' },
  address: { fontSize: 14, color: Palette.textSecondary },
  meta: { fontSize: 13, color: Palette.textMuted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  muted: { fontSize: 13, color: Palette.textMuted },
  groupBtn: {
    marginTop: 8,
    backgroundColor: Palette.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  groupBtnDone: { backgroundColor: Palette.okBg },
  groupBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  groupBtnTextDone: { color: Palette.okText },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Palette.text },
  directionsBtn: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: Palette.primary,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  directionsBtnText: { color: Palette.primary, fontWeight: '700', fontSize: 14 },
  tripRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 2,
  },
  tripLabel: { fontSize: 14, color: Palette.textSecondary },
  tripValue: { fontSize: 14, color: Palette.text, fontWeight: '600' },
  tripStrong: { fontWeight: '800', color: Palette.text },
  verdict: { marginTop: 6, padding: 12, borderRadius: 10 },
  verdictText: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
  note: { fontSize: 12, color: Palette.textMuted, lineHeight: 17 },
  sourceBox: { paddingHorizontal: 16, paddingTop: 12, gap: 2 },
  menuRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  menuImg: {
    width: 72,
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: Palette.surfaceAlt,
  },
  menuInfo: { flex: 1, gap: 4 },
  menuHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  menuName: { fontSize: 15, fontWeight: '700', color: Palette.text },
  menuPrice: { fontSize: 14, fontWeight: '700', color: Palette.primary },
  menuDesc: { fontSize: 13, color: Palette.textSecondary },
  reviewCard: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    gap: 4,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reviewAuthor: { fontSize: 14, fontWeight: '700', color: Palette.text },
  reviewContent: { fontSize: 13, color: Palette.textSecondary, lineHeight: 19 },
});
