import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/EmptyState';
import { FilterChips } from '@/components/FilterChips';
import { FilterSheet } from '@/components/FilterSheet';
import { RestaurantCard } from '@/components/RestaurantCard';
import { Palette } from '@/constants/palette';
import campusBuildings from '@/data/campus.json';
import { addCandidate } from '@/lib/api/groups';
import { fetchRestaurantsWithCrowd } from '@/lib/api/restaurants';
import { recommendRestaurants } from '@/lib/recommend';
import { useFilterStore } from '@/lib/store/filters';
import type { CampusBuilding, CrowdInfo, Restaurant } from '@/types/models';

const BUILDINGS = campusBuildings as CampusBuilding[];

export default function FindRestaurantsScreen() {
  const params = useLocalSearchParams<{ group?: string; groupId?: string }>();
  const groupCode = typeof params.group === 'string' ? params.group : undefined;
  const groupId = typeof params.groupId === 'string' ? params.groupId : undefined;

  const {
    buildingId,
    useGps,
    gpsCoords,
    minutesUntilClass,
    maxDistanceM,
    maxPrice,
    minRating,
    resetFilters,
  } = useFilterStore();

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [crowdList, setCrowdList] = useState<CrowdInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    fetchRestaurantsWithCrowd()
      .then((res) => {
        if (!active) return;
        setRestaurants(res.restaurants);
        setCrowdList(res.crowdList);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const origin = useMemo(() => {
    if (useGps && gpsCoords) return gpsCoords;
    const b = BUILDINGS.find((item) => item.id === buildingId) ?? BUILDINGS[0];
    return { lat: b.lat, lng: b.lng };
  }, [buildingId, useGps, gpsCoords]);

  const recommended = useMemo(
    () =>
      recommendRestaurants(restaurants, crowdList, {
        origin,
        maxDistanceM,
        maxPrice,
        minRating,
        minutesUntilClass,
      }),
    [
      restaurants,
      crowdList,
      origin,
      maxDistanceM,
      maxPrice,
      minRating,
      minutesUntilClass,
    ],
  );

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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Chọn quán kịp giờ học</Text>
        <Text style={styles.heroSub}>
          {groupCode
            ? `Đang chọn quán thêm vào nhóm ${groupCode}`
            : 'Ăn trưa quanh Bách Khoa — tính sẵn đi bộ, chờ món & thời gian ăn'}
        </Text>
      </View>

      <FilterChips onOpenSheet={() => setSheetOpen(true)} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : (
        <FlatList
          data={recommended}
          keyExtractor={(item) => item.restaurant.id}
          contentContainerStyle={styles.listContent}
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
          ListEmptyComponent={
            restaurants.length === 0 ? (
              <EmptyState
                title="Chưa có dữ liệu quán ăn"
                description="Hãy nạp dữ liệu thật 20 quán quanh ĐHBK vào src/data/restaurants.json (Task #4) hoặc kết nối Supabase."
              />
            ) : (
              <EmptyState
                title="Không có quán phù hợp"
                description="Không tìm thấy quán nào đáp ứng đủ các tiêu chí hiện tại. Bạn có thể nới khoảng cách, ngân sách hoặc thời gian còn lại."
                actionLabel="Đặt lại bộ lọc"
                onAction={resetFilters}
              />
            )
          }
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
