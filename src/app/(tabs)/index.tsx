import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/EmptyState';
import { FilterChips } from '@/components/FilterChips';
import { FilterSheet } from '@/components/FilterSheet';
import { RestaurantCard } from '@/components/RestaurantCard';
import { Palette } from '@/constants/palette';
import { addCandidate, fetchCandidateIds } from '@/lib/api/groups';
import { fetchRestaurantsWithCrowd } from '@/lib/api/restaurants';
import { recommendRestaurants, SORT_LABELS, type SortKey } from '@/lib/recommend';
import { useClassCountdown, useFilterStore, useOrigin } from '@/lib/store/filters';
import type { CrowdInfo, Restaurant } from '@/types/models';

const SORT_KEYS = Object.keys(SORT_LABELS) as SortKey[];

export default function FindRestaurantsScreen() {
  const params = useLocalSearchParams<{ group?: string; groupId?: string }>();
  const groupCode = typeof params.group === 'string' ? params.group : undefined;
  const groupId = typeof params.groupId === 'string' ? params.groupId : undefined;

  const maxDistanceM = useFilterStore((s) => s.maxDistanceM);
  const maxPrice = useFilterStore((s) => s.maxPrice);
  const minRating = useFilterStore((s) => s.minRating);
  const sortBy = useFilterStore((s) => s.sortBy);
  const setSortBy = useFilterStore((s) => s.setSortBy);
  const resetFilters = useFilterStore((s) => s.resetFilters);
  const { origin } = useOrigin();
  const countdown = useClassCountdown();

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [crowdList, setCrowdList] = useState<CrowdInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  const applyData = useCallback(
    (res: { restaurants: Restaurant[]; crowdList: CrowdInfo[] }) => {
      setRestaurants(res.restaurants);
      setCrowdList(res.crowdList);
    },
    [],
  );

  useEffect(() => {
    let active = true;
    fetchRestaurantsWithCrowd()
      .then((res) => {
        if (active) applyData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyData]);

  function handleRefresh() {
    setRefreshing(true);
    fetchRestaurantsWithCrowd()
      .then(applyData)
      .finally(() => setRefreshing(false));
  }

  // Chế độ thêm quán cho nhóm: đánh dấu các quán đã là ứng viên (kể cả quán thêm từ màn chi tiết)
  useFocusEffect(
    useCallback(() => {
      if (!groupId) return undefined;
      let active = true;
      fetchCandidateIds(groupId).then((ids) => {
        if (!active) return;
        setAddedIds(Object.fromEntries(ids.map((id) => [id, true])));
      });
      return () => {
        active = false;
      };
    }, [groupId]),
  );

  const recommended = useMemo(
    () =>
      recommendRestaurants(restaurants, crowdList, {
        origin,
        maxDistanceM,
        maxPrice,
        minRating,
        minutesUntilClass: countdown.minutes,
        query,
        sortBy,
      }),
    [restaurants, crowdList, origin, maxDistanceM, maxPrice, minRating, countdown.minutes, query, sortBy],
  );

  const sureCount = recommended.filter(
    (r) => r.timeStatus === 'ok' || r.timeStatus === 'tight',
  ).length;
  const unknownCount = recommended.filter((r) => r.timeStatus === 'unknown').length;

  async function handleAddCandidate(restaurantId: string) {
    if (!groupId) return;
    try {
      await addCandidate(groupId, restaurantId);
      setAddedIds((prev) => ({ ...prev, [restaurantId]: true }));
    } catch (err) {
      Alert.alert(
        'Không thể thêm quán',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    }
  }

  function handleBackToGroup() {
    if (router.canGoBack()) router.back();
    else if (groupCode) router.replace(`/g/${groupCode}`);
  }

  const addedCount = Object.keys(addedIds).length;

  function renderEmpty() {
    if (restaurants.length === 0) {
      return (
        <EmptyState
          title="Chưa có dữ liệu quán ăn"
          description="Không tải được danh sách quán. Kéo xuống để thử lại, hoặc kiểm tra kết nối mạng."
        />
      );
    }
    if (countdown.passed) {
      return (
        <EmptyState
          title={`Đã qua giờ vào lớp ${countdown.classTime}`}
          description="Hãy chỉnh lại giờ vào lớp, hoặc chọn lọc theo số phút còn lại."
          actionLabel="Chỉnh giờ vào lớp"
          onAction={() => setSheetOpen(true)}
        />
      );
    }
    if (query.trim()) {
      return (
        <EmptyState
          title={`Không có quán nào khớp "${query.trim()}"`}
          description="Thử từ khóa khác (gõ không dấu cũng được), hoặc nới bộ lọc."
          actionLabel="Xóa từ khóa"
          onAction={() => setQuery('')}
        />
      );
    }
    return (
      <EmptyState
        title="Không có quán kịp giờ"
        description="Không quán nào đáp ứng đủ tiêu chí hiện tại. Bạn có thể nới khoảng cách, ngân sách hoặc thời gian còn lại."
        actionLabel="Đặt lại bộ lọc"
        onAction={resetFilters}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {groupCode ? (
        <View style={styles.groupBar}>
          <View style={styles.groupBarInfo}>
            <Text style={styles.groupBarTitle}>Chọn quán cho nhóm {groupCode}</Text>
            <Text style={styles.groupBarSub}>
              {addedCount > 0
                ? `Nhóm đang có ${addedCount} quán ứng viên`
                : 'Bấm "+ Thêm vào nhóm" ở quán bạn muốn đề xuất'}
            </Text>
          </View>
          <Pressable style={styles.groupBarBtn} onPress={handleBackToGroup}>
            <Text style={styles.groupBarBtnText}>Xong, về nhóm</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Chọn quán kịp giờ học</Text>
          <Text style={styles.heroSub}>
            Ăn trưa quanh Bách Khoa, có tính sẵn thời gian đi bộ đến quán và quay lại lớp
          </Text>
        </View>
      )}

      <FilterChips onOpenSheet={() => setSheetOpen(true)} />

      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm theo tên quán hoặc tên đường (gõ không dấu được)"
          placeholderTextColor={Palette.textMuted}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          autoCorrect={false}
        />
        {query ? (
          <Pressable style={styles.clearBtn} onPress={() => setQuery('')} hitSlop={8}>
            <Text style={styles.clearBtnText}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.sortRow}
        style={styles.sortScroll}
      >
        {SORT_KEYS.map((key) => {
          const active = sortBy === key;
          return (
            <Pressable
              key={key}
              style={[styles.sortPill, active && styles.sortPillActive]}
              onPress={() => setSortBy(key)}
            >
              <Text style={[styles.sortText, active && styles.sortTextActive]}>
                {SORT_LABELS[key]}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {!loading && recommended.length > 0 ? (
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>{recommended.length} quán phù hợp</Text>
          <Text style={styles.summarySub}>
            {countdown.minutes == null
              ? 'Chưa lọc theo giờ học. Đặt giờ vào lớp trong Bộ lọc để loại quán không kịp.'
              : `${sureCount} quán tính đủ là kịp giờ · ${unknownCount} quán mới tính được thời gian đi bộ (chưa có số liệu chờ món, ăn)`}
          </Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : (
        <FlatList
          data={recommended}
          keyExtractor={(item) => item.restaurant.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={Palette.primary}
              colors={[Palette.primary]}
            />
          }
          renderItem={({ item }) => (
            <RestaurantCard
              item={item}
              onPress={() =>
                router.push({
                  pathname: '/restaurants/[id]',
                  params: {
                    id: item.restaurant.id,
                    ...(groupId ? { groupId } : {}),
                    ...(groupCode ? { group: groupCode } : {}),
                  },
                })
              }
              onAddToGroup={
                groupId
                  ? () => handleAddCandidate(item.restaurant.id)
                  : undefined
              }
              addedToGroup={Boolean(addedIds[item.restaurant.id])}
            />
          )}
          ListEmptyComponent={renderEmpty()}
        />
      )}

      <FilterSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  hero: {
    backgroundColor: Palette.surface,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.primary,
  },
  heroSub: {
    marginTop: 4,
    fontSize: 13,
    color: Palette.textSecondary,
  },
  groupBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#FCA5A5',
  },
  groupBarInfo: {
    flex: 1,
  },
  groupBarTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.primary,
  },
  groupBarSub: {
    marginTop: 2,
    fontSize: 12,
    color: Palette.textSecondary,
  },
  groupBarBtn: {
    backgroundColor: Palette.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  groupBarBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  searchRow: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: Palette.text,
  },
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearBtnText: {
    fontSize: 14,
    color: Palette.textMuted,
    fontWeight: '700',
  },
  sortScroll: {
    flexGrow: 0,
  },
  sortRow: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 8,
  },
  sortPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  sortPillActive: {
    borderColor: Palette.text,
    backgroundColor: Palette.text,
  },
  sortText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  sortTextActive: {
    color: '#FFFFFF',
  },
  summary: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.text,
  },
  summarySub: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
    color: Palette.textMuted,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
});
