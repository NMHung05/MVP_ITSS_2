import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import campusBuildings from '@/data/campus.json';
import { minutesUntilClassTime } from '@/lib/classTime';
import type { LatLng } from '@/lib/geo';
import type { SortKey } from '@/lib/recommend';
import type { CampusBuilding } from '@/types/models';

const BUILDINGS = campusBuildings as CampusBuilding[];
const DEFAULT_BUILDING = BUILDINGS[0] ?? {
  id: 'd3',
  name: 'Tòa D3 - D3-5 (ĐHBK Hà Nội)',
  shortName: 'D3',
  lat: 21.0044,
  lng: 105.8442,
};

export interface FilterState {
  buildingId: string;
  useGps: boolean;
  gpsCoords: { lat: number; lng: number } | null;
  /** Số phút còn lại chọn tay; chỉ dùng khi classTime = null. */
  minutesUntilClass: number | null;
  /** Giờ vào lớp "HH:MM"; khi có thì số phút còn lại tính theo đồng hồ. */
  classTime: string | null;
  maxDistanceM: number | null;
  maxPrice: number | null;
  minRating: number | null;
  sortBy: SortKey;

  setBuilding: (buildingId: string) => void;
  setGpsCoords: (coords: { lat: number; lng: number } | null) => void;
  setUseGps: (useGps: boolean) => void;
  setMinutesUntilClass: (minutes: number | null) => void;
  setClassTime: (classTime: string | null) => void;
  setSortBy: (sortBy: SortKey) => void;
  setMaxDistanceM: (distanceM: number | null) => void;
  setMaxPrice: (price: number | null) => void;
  setMinRating: (rating: number | null) => void;
  resetFilters: () => void;
}

const INITIAL_FILTERS = {
  buildingId: DEFAULT_BUILDING.id,
  useGps: false,
  gpsCoords: null as { lat: number; lng: number } | null,
  minutesUntilClass: 45 as number | null,
  classTime: null as string | null,
  maxDistanceM: 1000 as number | null,
  maxPrice: null as number | null,
  minRating: null as number | null,
  sortBy: 'best' as SortKey,
};

export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      ...INITIAL_FILTERS,
      setBuilding: (buildingId) => set({ buildingId, useGps: false }),
      setGpsCoords: (gpsCoords) => set({ gpsCoords }),
      setUseGps: (useGps) => set({ useGps }),
      // Chọn số phút tay thì tắt chế độ giờ vào lớp
      setMinutesUntilClass: (minutesUntilClass) =>
        set({ minutesUntilClass, classTime: null }),
      setClassTime: (classTime) => set({ classTime }),
      setSortBy: (sortBy) => set({ sortBy }),
      setMaxDistanceM: (maxDistanceM) => set({ maxDistanceM }),
      setMaxPrice: (maxPrice) => set({ maxPrice }),
      setMinRating: (minRating) => set({ minRating }),
      resetFilters: () => set(INITIAL_FILTERS),
    }),
    {
      name: 'itssn-teama-filters',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        buildingId: state.buildingId,
        minutesUntilClass: state.minutesUntilClass,
        classTime: state.classTime,
        maxDistanceM: state.maxDistanceM,
        maxPrice: state.maxPrice,
        minRating: state.minRating,
        sortBy: state.sortBy,
      }),
    },
  ),
);

/** Điểm xuất phát hiện tại (GPS hoặc tòa nhà đã chọn) và nhãn ngắn để hiển thị. */
export function useOrigin(): { origin: LatLng; label: string } {
  const buildingId = useFilterStore((s) => s.buildingId);
  const useGps = useFilterStore((s) => s.useGps);
  const gpsCoords = useFilterStore((s) => s.gpsCoords);
  return useMemo(() => {
    if (useGps && gpsCoords) return { origin: gpsCoords, label: 'vị trí của bạn' };
    const b = BUILDINGS.find((item) => item.id === buildingId) ?? DEFAULT_BUILDING;
    return { origin: { lat: b.lat, lng: b.lng }, label: b.shortName };
  }, [buildingId, useGps, gpsCoords]);
}

/** Đồng hồ cập nhật định kỳ (mặc định 30 giây) để số phút còn lại tự giảm. */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export interface ClassCountdown {
  /** Số phút còn lại dùng để lọc; null = không giới hạn. */
  minutes: number | null;
  classTime: string | null;
  /** Đã tới / quá giờ vào lớp đã đặt. */
  passed: boolean;
}

/** Số phút còn lại trước giờ học: theo giờ vào lớp (nếu đặt) hoặc số phút chọn tay. */
export function useClassCountdown(): ClassCountdown {
  const classTime = useFilterStore((s) => s.classTime);
  const manualMinutes = useFilterStore((s) => s.minutesUntilClass);
  const now = useNow();
  if (classTime) {
    const left = minutesUntilClassTime(classTime, now);
    if (left != null) {
      return { minutes: Math.max(0, left), classTime, passed: left <= 0 };
    }
  }
  return { minutes: manualMinutes, classTime: null, passed: false };
}
