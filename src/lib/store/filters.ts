import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import campusBuildings from '@/data/campus.json';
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
  minutesUntilClass: number | null;
  maxDistanceM: number | null;
  maxPrice: number | null;
  minRating: number | null;

  setBuilding: (buildingId: string) => void;
  setGpsCoords: (coords: { lat: number; lng: number } | null) => void;
  setUseGps: (useGps: boolean) => void;
  setMinutesUntilClass: (minutes: number | null) => void;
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
  maxDistanceM: 1000 as number | null,
  maxPrice: null as number | null,
  minRating: null as number | null,
};

export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      ...INITIAL_FILTERS,
      setBuilding: (buildingId) => set({ buildingId, useGps: false }),
      setGpsCoords: (gpsCoords) => set({ gpsCoords }),
      setUseGps: (useGps) => set({ useGps }),
      setMinutesUntilClass: (minutesUntilClass) => set({ minutesUntilClass }),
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
        maxDistanceM: state.maxDistanceM,
        maxPrice: state.maxPrice,
        minRating: state.minRating,
      }),
    },
  ),
);
