import { describe, expect, it } from '@jest/globals';
import { formatPriceRange } from '@/lib/format';
import { estimateWalkMinutes, haversineDistanceM } from '@/lib/geo';
import { getCurrentTimeSlot, recommendRestaurants } from '@/lib/recommend';
import type { CrowdInfo, Restaurant } from '@/types/models';

const D3_ORIGIN = { lat: 21.0044, lng: 105.8442 };

const makeRestaurant = (overrides: Partial<Restaurant> = {}): Restaurant => ({
  id: 'r1',
  name: 'Cơm Bình Dân Bách Khoa',
  image_url: null,
  address: 'Ngõ 17 Tạ Quang Bửu',
  lat: 21.0048,
  lng: 105.845,
  price_min: 30000,
  price_max: 45000,
  rating: 4.3,
  avg_serve_min: 10,
  avg_eat_min: 20,
  verified: true,
  source: 'Khảo sát nhóm A',
  updated_at: '2026-12-10T00:00:00Z',
  ...overrides,
});

describe('geo helpers', () => {
  it('computes 0m for identical coordinates', () => {
    expect(haversineDistanceM(D3_ORIGIN, D3_ORIGIN)).toBe(0);
  });

  it('estimates walking minutes with 1.3x detour at 80m/min', () => {
    expect(estimateWalkMinutes(80)).toBeCloseTo(1.3, 5);
  });
});

describe('recommendRestaurants', () => {
  it('excludes restaurants exceeding minutesUntilClass - 5 min buffer', () => {
    const slow = makeRestaurant({
      id: 'slow',
      avg_serve_min: 20,
      avg_eat_min: 25,
    });
    const fast = makeRestaurant({
      id: 'fast',
      avg_serve_min: 5,
      avg_eat_min: 15,
    });

    const result = recommendRestaurants([slow, fast], [], {
      origin: D3_ORIGIN,
      maxDistanceM: 1000,
      maxPrice: null,
      minRating: null,
      minutesUntilClass: 35,
      currentTimeSlot: '11:30-12:00',
    });

    expect(result.map((r) => r.restaurant.id)).toEqual(['fast']);
    expect(result[0].timeStatus).toBe('ok');
  });

  it('keeps restaurants with missing time data and marks timeStatus as unknown', () => {
    const unknownTime = makeRestaurant({
      id: 'u1',
      avg_serve_min: null,
      avg_eat_min: null,
      verified: false,
    });

    const result = recommendRestaurants([unknownTime], [], {
      origin: D3_ORIGIN,
      maxDistanceM: 1000,
      maxPrice: null,
      minRating: null,
      minutesUntilClass: 30,
      currentTimeSlot: '11:30-12:00',
    });

    expect(result).toHaveLength(1);
    expect(result[0].timeStatus).toBe('unknown');
    expect(result[0].totalMin).toBeNull();
    expect(result[0].walkRoundTripMin).toBeGreaterThan(0);
    expect(result[0].reasons).toContain(
      `Đi bộ khứ hồi ~${result[0].walkRoundTripMin} phút; chờ món & ăn: chưa xác định`,
    );
    expect(result[0].reasons).toContain('Chưa xác minh');
  });

  it('drops unknown-time restaurants whose round-trip walk alone exceeds the time left', () => {
    // ~900m north of D3: walk ≈ 900 × 1.3 / 80 ≈ 14.6 min each way, ≈ 29 min round trip
    const far = makeRestaurant({
      id: 'far',
      lat: 21.0125,
      lng: 105.8442,
      avg_serve_min: null,
      avg_eat_min: null,
    });
    const near = makeRestaurant({ id: 'near', avg_serve_min: null, avg_eat_min: null });
    const filters = {
      origin: D3_ORIGIN,
      maxDistanceM: null,
      maxPrice: null,
      minRating: null,
      currentTimeSlot: '11:30-12:00',
    };

    // 30 phút còn lại, trừ 5 phút dự phòng = 25 < 29: chắc chắn trễ
    expect(
      recommendRestaurants([far, near], [], { ...filters, minutesUntilClass: 30 }).map(
        (x) => x.restaurant.id,
      ),
    ).toEqual(['near']);
    // 60 phút còn lại: chưa thể khẳng định trễ, giữ lại với trạng thái unknown
    const relaxed = recommendRestaurants([far], [], { ...filters, minutesUntilClass: 60 });
    expect(relaxed).toHaveLength(1);
    expect(relaxed[0].timeStatus).toBe('unknown');
  });

  it('uses reliable crowd_info wait time over avg_serve_min', () => {
    const r = makeRestaurant({ id: 'r-crowd', avg_serve_min: 5, avg_eat_min: 15 });
    const crowd: CrowdInfo[] = [
      {
        restaurant_id: 'r-crowd',
        time_slot: '11:30-12:00',
        level: 'high',
        est_wait_min: 25,
        source: 'Popular Times',
        reliable: true,
        updated_at: '2026-12-10',
      },
    ];

    const result = recommendRestaurants([r], crowd, {
      origin: D3_ORIGIN,
      maxDistanceM: 1000,
      maxPrice: null,
      minRating: null,
      minutesUntilClass: 35, // 25 + 15 + walk > 35 - 5 => excluded
      currentTimeSlot: '11:30-12:00',
    });

    expect(result).toHaveLength(0);
  });

  it('filters by distance, budget, and rating together', () => {
    const match = makeRestaurant({ id: 'match', price_min: 30000, rating: 4.5 });
    const expensive = makeRestaurant({
      id: 'exp',
      price_min: 60000,
      price_max: 80000,
      rating: 4.8,
    });
    const lowRating = makeRestaurant({ id: 'low', price_min: 25000, rating: 3.2 });

    const result = recommendRestaurants([match, expensive, lowRating], [], {
      origin: D3_ORIGIN,
      maxDistanceM: 1000,
      maxPrice: 40000,
      minRating: 4.0,
      minutesUntilClass: null,
    });

    expect(result.map((x) => x.restaurant.id)).toEqual(['match']);
  });

  it('keeps restaurants with unknown price under a budget filter and labels them', () => {
    const unknownPrice = makeRestaurant({ id: 'unknown', price_min: null, price_max: null });
    const inBudget = makeRestaurant({ id: 'cheap', price_min: 25000, price_max: 35000 });

    const result = recommendRestaurants([unknownPrice, inBudget], [], {
      origin: D3_ORIGIN,
      maxDistanceM: null,
      maxPrice: 40000,
      minRating: null,
      minutesUntilClass: null,
    });

    expect(result.map((x) => x.restaurant.id)).toEqual(['cheap', 'unknown']);
    expect(result[1].reasons).toContain('Giá: Chưa xác định');
  });

  it('formats 30-min time slots properly', () => {
    expect(getCurrentTimeSlot(new Date('2026-12-10T11:42:00'))).toBe('11:30-12:00');
    expect(getCurrentTimeSlot(new Date('2026-12-10T12:10:00'))).toBe('12:00-12:30');
  });
});

describe('formatPriceRange', () => {
  it('formats known, single, and unknown prices', () => {
    expect(formatPriceRange(25000, 65000)).toBe('25k–65k');
    expect(formatPriceRange(40000, 40000)).toBe('40k');
    expect(formatPriceRange(null, null)).toBe('Giá chưa xác định');
  });
});
