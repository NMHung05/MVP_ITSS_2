import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CrowdBadge } from '@/components/CrowdBadge';
import { UnverifiedBadge } from '@/components/UnverifiedBadge';
import { Palette } from '@/constants/palette';
import type { RecommendedRestaurant } from '@/types/models';

interface Props {
  item: RecommendedRestaurant;
  onPress: () => void;
  onAddToGroup?: () => void;
  addedToGroup?: boolean;
}

function formatPriceRange(min: number, max: number): string {
  const minK = Math.round(min / 1000);
  const maxK = Math.round(max / 1000);
  return minK === maxK ? `${minK}k` : `${minK}k–${maxK}k`;
}

export function RestaurantCard({
  item,
  onPress,
  onAddToGroup,
  addedToGroup,
}: Props) {
  const { restaurant, distanceM, totalMin, timeStatus, crowd, reasons } = item;

  const timeBadgeBg =
    timeStatus === 'ok'
      ? Palette.okBg
      : timeStatus === 'tight'
        ? Palette.tightBg
        : Palette.neutralBg;
  const timeBadgeFg =
    timeStatus === 'ok'
      ? Palette.okText
      : timeStatus === 'tight'
        ? Palette.tightText
        : Palette.neutralText;

  const timeLabel =
    totalMin != null ? `Đi + ăn ~${totalMin}p` : 'Thời gian: Chưa xác định';

  return (
    <Pressable style={styles.card} onPress={onPress}>
      {restaurant.image_url ? (
        <Image
          source={{ uri: restaurant.image_url }}
          style={styles.image}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View style={styles.imagePlaceholder}>
          <Text style={styles.placeholderText}>Chưa có ảnh quán</Text>
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {restaurant.name}
          </Text>
          {restaurant.rating != null ? (
            <Text style={styles.rating}>{restaurant.rating.toFixed(1)}★</Text>
          ) : null}
        </View>

        <Text style={styles.meta} numberOfLines={1}>
          {distanceM}m · {formatPriceRange(restaurant.price_min, restaurant.price_max)} ·{' '}
          {restaurant.address}
        </Text>

        <View style={styles.badgesRow}>
          <View style={[styles.timeBadge, { backgroundColor: timeBadgeBg }]}>
            <Text style={[styles.timeBadgeText, { color: timeBadgeFg }]}>
              {timeLabel}
            </Text>
          </View>
          <CrowdBadge crowd={crowd} />
          {!restaurant.verified ? <UnverifiedBadge /> : null}
        </View>

        {reasons.length > 0 ? (
          <Text style={styles.reasons} numberOfLines={2}>
            {reasons.join(' · ')}
          </Text>
        ) : null}

        {onAddToGroup ? (
          <Pressable
            style={[styles.groupBtn, addedToGroup && styles.groupBtnDone]}
            onPress={onAddToGroup}
            disabled={addedToGroup}
          >
            <Text
              style={[
                styles.groupBtnText,
                addedToGroup && styles.groupBtnTextDone,
              ]}
            >
              {addedToGroup ? 'Đã thêm vào nhóm' : '+ Thêm vào nhóm'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    overflow: 'hidden',
    marginBottom: 14,
  },
  image: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: Palette.surfaceAlt,
  },
  imagePlaceholder: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: Palette.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    color: Palette.textMuted,
    fontSize: 13,
  },
  body: {
    padding: 14,
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: Palette.text,
  },
  rating: {
    fontSize: 14,
    fontWeight: '700',
    color: '#D97706',
  },
  meta: {
    fontSize: 13,
    color: Palette.textSecondary,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  timeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  timeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  reasons: {
    fontSize: 12,
    color: Palette.textMuted,
    lineHeight: 17,
  },
  groupBtn: {
    marginTop: 4,
    backgroundColor: Palette.primarySoft,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  groupBtnDone: {
    backgroundColor: Palette.okBg,
  },
  groupBtnText: {
    color: Palette.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  groupBtnTextDone: {
    color: Palette.okText,
  },
});
