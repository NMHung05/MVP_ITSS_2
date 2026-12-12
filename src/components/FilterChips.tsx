import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import campusBuildings from '@/data/campus.json';
import { Palette } from '@/constants/palette';
import { useClassCountdown, useFilterStore } from '@/lib/store/filters';
import type { CampusBuilding } from '@/types/models';

const BUILDINGS = campusBuildings as CampusBuilding[];

interface Props {
  onOpenSheet: () => void;
}

export function FilterChips({ onOpenSheet }: Props) {
  const {
    buildingId,
    useGps,
    maxDistanceM,
    maxPrice,
    minRating,
  } = useFilterStore();
  const countdown = useClassCountdown();

  const building = BUILDINGS.find((b) => b.id === buildingId);
  const originLabel = useGps
    ? 'Vị trí GPS'
    : `Từ ${building?.shortName ?? 'D3'}`;

  const chips: { key: string; label: string; highlight?: boolean }[] = [
    { key: 'origin', label: originLabel, highlight: true },
    {
      key: 'time',
      label: countdown.classTime
        ? `Vào lớp ${countdown.classTime} · còn ${countdown.minutes}p`
        : countdown.minutes != null
          ? `Còn ${countdown.minutes}p vào lớp`
          : 'Không giới hạn giờ',
      highlight: countdown.minutes != null,
    },
  ];

  if (maxDistanceM != null) {
    chips.push({
      key: 'dist',
      label:
        maxDistanceM >= 1000
          ? `≤ ${(maxDistanceM / 1000).toFixed(1)}km`
          : `≤ ${maxDistanceM}m`,
    });
  }

  if (maxPrice != null) {
    chips.push({
      key: 'price',
      label: `≤ ${Math.round(maxPrice / 1000)}k`,
    });
  }

  if (minRating != null) {
    chips.push({
      key: 'rating',
      label: `≥ ${minRating.toFixed(1)}★`,
    });
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      <Pressable style={styles.filterBtn} onPress={onOpenSheet}>
        <Text style={styles.filterBtnText}>Bộ lọc</Text>
      </Pressable>
      {chips.map((c) => (
        <Pressable
          key={c.key}
          style={[styles.chip, c.highlight && styles.chipHighlight]}
          onPress={onOpenSheet}
        >
          <Text
            style={[styles.chipText, c.highlight && styles.chipTextHighlight]}
          >
            {c.label}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    alignItems: 'center',
  },
  filterBtn: {
    backgroundColor: Palette.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  filterBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  chip: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  chipHighlight: {
    backgroundColor: Palette.primarySoft,
    borderColor: '#FCA5A5',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  chipTextHighlight: {
    color: Palette.primary,
  },
});
