import * as Location from 'expo-location';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import campusBuildings from '@/data/campus.json';
import { Palette } from '@/constants/palette';
import { shiftClassTime, suggestClassTime } from '@/lib/classTime';
import { useClassCountdown, useFilterStore } from '@/lib/store/filters';
import type { CampusBuilding } from '@/types/models';

const BUILDINGS = campusBuildings as CampusBuilding[];

const TIME_OPTIONS: { label: string; value: number | null }[] = [
  { label: '30 phút', value: 30 },
  { label: '45 phút', value: 45 },
  { label: '60 phút', value: 60 },
  { label: '90 phút', value: 90 },
  { label: 'Không giới hạn', value: null },
];

const DISTANCE_OPTIONS: { label: string; value: number | null }[] = [
  { label: '≤ 300m', value: 300 },
  { label: '≤ 500m', value: 500 },
  { label: '≤ 1km', value: 1000 },
  { label: '≤ 1.5km', value: 1500 },
  { label: 'Tất cả', value: null },
];

const PRICE_OPTIONS: { label: string; value: number | null }[] = [
  { label: '≤ 35k', value: 35000 },
  { label: '≤ 50k', value: 50000 },
  { label: '≤ 70k', value: 70000 },
  { label: 'Tất cả', value: null },
];

const RATING_OPTIONS: { label: string; value: number | null }[] = [
  { label: '≥ 3.5★', value: 3.5 },
  { label: '≥ 4.0★', value: 4.0 },
  { label: '≥ 4.5★', value: 4.5 },
  { label: 'Tất cả', value: null },
];

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function FilterSheet({ visible, onClose }: Props) {
  const {
    buildingId,
    useGps,
    minutesUntilClass,
    classTime,
    maxDistanceM,
    maxPrice,
    minRating,
    setBuilding,
    setUseGps,
    setGpsCoords,
    setMinutesUntilClass,
    setClassTime,
    setMaxDistanceM,
    setMaxPrice,
    setMinRating,
    resetFilters,
  } = useFilterStore();

  const countdown = useClassCountdown();
  const [locating, setLocating] = useState(false);

  async function handleSelectGps() {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Chưa cấp quyền vị trí',
          'Bạn có thể chọn tòa nhà học ở danh sách bên dưới.',
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      setGpsCoords({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      });
      setUseGps(true);
    } catch {
      Alert.alert('Không lấy được GPS', 'Vui lòng chọn tòa nhà học.');
    } finally {
      setLocating(false);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropDismiss} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Lọc quán kịp giờ học</Text>
            <Pressable onPress={resetFilters}>
              <Text style={styles.resetText}>Đặt lại</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <Text style={styles.sectionLabel}>Điểm xuất phát (tòa nhà ĐHBK)</Text>
            <View style={styles.optionWrap}>
              <Pressable
                style={[styles.pill, useGps && styles.pillActive]}
                onPress={handleSelectGps}
                disabled={locating}
              >
                <Text
                  style={[styles.pillText, useGps && styles.pillTextActive]}
                >
                  {locating ? 'Đang định vị...' : 'Vị trí GPS'}
                </Text>
              </Pressable>
              {BUILDINGS.map((b) => {
                const active = !useGps && buildingId === b.id;
                return (
                  <Pressable
                    key={b.id}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => setBuilding(b.id)}
                  >
                    <Text
                      style={[styles.pillText, active && styles.pillTextActive]}
                    >
                      {b.shortName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>
              Thời gian trước giờ học (app chừa sẵn 5p dự phòng)
            </Text>
            <View style={styles.segment}>
              <Pressable
                style={[styles.segmentItem, classTime != null && styles.segmentItemActive]}
                onPress={() => {
                  if (classTime == null) setClassTime(suggestClassTime(new Date()));
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    classTime != null && styles.segmentTextActive,
                  ]}
                >
                  Theo giờ vào lớp
                </Text>
              </Pressable>
              <Pressable
                style={[styles.segmentItem, classTime == null && styles.segmentItemActive]}
                onPress={() => {
                  if (classTime != null) setMinutesUntilClass(minutesUntilClass);
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    classTime == null && styles.segmentTextActive,
                  ]}
                >
                  Theo số phút
                </Text>
              </Pressable>
            </View>

            {classTime != null ? (
              <View style={styles.clockBox}>
                <Text style={styles.clockHint}>Bạn vào lớp lúc</Text>
                <View style={styles.clockRow}>
                  {[-15, -5].map((d) => (
                    <Pressable
                      key={d}
                      style={styles.stepBtn}
                      onPress={() => setClassTime(shiftClassTime(classTime, d))}
                    >
                      <Text style={styles.stepBtnText}>{d}p</Text>
                    </Pressable>
                  ))}
                  <Text style={styles.clockText}>{classTime}</Text>
                  {[5, 15].map((d) => (
                    <Pressable
                      key={d}
                      style={styles.stepBtn}
                      onPress={() => setClassTime(shiftClassTime(classTime, d))}
                    >
                      <Text style={styles.stepBtnText}>+{d}p</Text>
                    </Pressable>
                  ))}
                </View>
                <Text
                  style={[styles.clockHint, countdown.passed && styles.clockWarn]}
                >
                  {countdown.passed
                    ? 'Đã tới hoặc đã qua giờ này, hãy chỉnh lại giờ vào lớp.'
                    : `Còn ${countdown.minutes} phút, tự cập nhật theo đồng hồ.`}
                </Text>
              </View>
            ) : (
              <View style={styles.optionWrap}>
                {TIME_OPTIONS.map((opt) => {
                  const active = minutesUntilClass === opt.value;
                  return (
                    <Pressable
                      key={String(opt.value)}
                      style={[styles.pill, active && styles.pillActive]}
                      onPress={() => setMinutesUntilClass(opt.value)}
                    >
                      <Text
                        style={[styles.pillText, active && styles.pillTextActive]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <Text style={styles.sectionLabel}>Khoảng cách tối đa</Text>
            <View style={styles.optionWrap}>
              {DISTANCE_OPTIONS.map((opt) => {
                const active = maxDistanceM === opt.value;
                return (
                  <Pressable
                    key={String(opt.value)}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => setMaxDistanceM(opt.value)}
                  >
                    <Text
                      style={[styles.pillText, active && styles.pillTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>Ngân sách / người</Text>
            <View style={styles.optionWrap}>
              {PRICE_OPTIONS.map((opt) => {
                const active = maxPrice === opt.value;
                return (
                  <Pressable
                    key={String(opt.value)}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => setMaxPrice(opt.value)}
                  >
                    <Text
                      style={[styles.pillText, active && styles.pillTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>Đánh giá tối thiểu</Text>
            <View style={styles.optionWrap}>
              {RATING_OPTIONS.map((opt) => {
                const active = minRating === opt.value;
                return (
                  <Pressable
                    key={String(opt.value)}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => setMinRating(opt.value)}
                  >
                    <Text
                      style={[styles.pillText, active && styles.pillTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable style={styles.applyBtn} onPress={onClose}>
              <Text style={styles.applyBtnText}>Áp dụng bộ lọc</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    backgroundColor: Palette.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '82%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.text,
  },
  resetText: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.primary,
  },
  body: {
    padding: 20,
    gap: 12,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.textSecondary,
    marginTop: 6,
  },
  optionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: Palette.surfaceAlt,
    borderRadius: 10,
    padding: 3,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentItemActive: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.primary,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  segmentTextActive: {
    color: Palette.primary,
  },
  clockBox: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  clockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clockText: {
    fontSize: 30,
    fontWeight: '800',
    color: Palette.primary,
    minWidth: 96,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  clockHint: {
    fontSize: 13,
    color: Palette.textSecondary,
  },
  clockWarn: {
    color: Palette.dangerText,
    fontWeight: '700',
  },
  stepBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Palette.surfaceAlt,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  stepBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.textSecondary,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Palette.surfaceAlt,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  pillActive: {
    backgroundColor: Palette.primarySoft,
    borderColor: Palette.primary,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  pillTextActive: {
    color: Palette.primary,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  applyBtn: {
    backgroundColor: Palette.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
