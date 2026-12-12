import { describe, expect, it } from '@jest/globals';
import {
  formatClock,
  minutesUntilClassTime,
  parseClassTime,
  shiftClassTime,
  suggestClassTime,
} from '@/lib/classTime';
import { buildDirectionsUrl } from '@/lib/directions';
import {
  describeTimeVerdict,
  estimateTrip,
  judgeTime,
  recommendRestaurants,
} from '@/lib/recommend';
import { matchesQuery, normalizeSearch } from '@/lib/search';
import type { Restaurant } from '@/types/models';

const ORIGIN = { lat: 21.0044, lng: 105.8442 };

const makeRestaurant = (overrides: Partial<Restaurant> = {}): Restaurant => ({
  id: 'r1',
  name: 'Cơm Tấm Đỏ',
  image_url: null,
  address: 'Ngõ 17 Tạ Quang Bửu, Hai Bà Trưng, Hà Nội',
  lat: 21.0048,
  lng: 105.845,
  price_min: 30000,
  price_max: 45000,
  rating: 4.0,
  avg_serve_min: null,
  avg_eat_min: null,
  verified: false,
  source: 'test',
  updated_at: '2026-12-10T00:00:00Z',
  ...overrides,
});

const at = (h: number, m: number, s = 0) => new Date(2026, 11, 12, h, m, s);

const baseFilters = {
  origin: ORIGIN,
  maxDistanceM: null,
  maxPrice: null,
  minRating: null,
  minutesUntilClass: null,
  currentTimeSlot: '11:30-12:00',
};

describe('class time', () => {
  it('parses only valid HH:MM strings', () => {
    expect(parseClassTime('12:30')).toBe(750);
    expect(parseClassTime('07:05')).toBe(425);
    expect(parseClassTime('24:00')).toBeNull();
    expect(parseClassTime('12:60')).toBeNull();
    expect(parseClassTime('9:30')).toBeNull();
  });

  it('counts whole minutes left until class, negative once it has passed', () => {
    expect(minutesUntilClassTime('12:30', at(11, 45))).toBe(45);
    expect(minutesUntilClassTime('12:30', at(11, 45, 30))).toBe(44);
    expect(minutesUntilClassTime('12:30', at(12, 30))).toBe(0);
    expect(minutesUntilClassTime('12:30', at(12, 40))).toBe(-10);
    expect(minutesUntilClassTime('abc', at(12, 0))).toBeNull();
  });

  it('shifts and wraps around midnight, and suggests a rounded time ~45 min ahead', () => {
    expect(shiftClassTime('12:30', 15)).toBe('12:45');
    expect(shiftClassTime('00:05', -10)).toBe('23:55');
    expect(formatClock(24 * 60 + 5)).toBe('00:05');
    expect(suggestClassTime(at(11, 40))).toBe('12:30');
    expect(suggestClassTime(at(11, 45))).toBe('12:30');
  });
});

describe('search', () => {
  it('matches Vietnamese text without diacritics', () => {
    expect(normalizeSearch('  Cơm Tấm   ĐỎ ')).toBe('com tam do');
    expect(matchesQuery('com tam', ['Cơm Tấm Đỏ'])).toBe(true);
    expect(matchesQuery('tạ quang', ['Cơm Tấm Đỏ', 'Ngõ 17 Tạ Quang Bửu'])).toBe(true);
    expect(matchesQuery('bun', ['Cơm Tấm Đỏ'])).toBe(false);
    expect(matchesQuery('   ', ['anything'])).toBe(true);
  });

  it('filters recommendations by name or address query', () => {
    const list = [
      makeRestaurant({ id: 'a', name: 'Bún riêu Huyền Anh', address: '179 Trần Đại Nghĩa' }),
      makeRestaurant({ id: 'b', name: 'Cơm Thố', address: 'Ngõ 48 Tạ Quang Bửu' }),
    ];
    const byName = recommendRestaurants(list, [], { ...baseFilters, query: 'bun rieu' });
    expect(byName.map((r) => r.restaurant.id)).toEqual(['a']);
    const byStreet = recommendRestaurants(list, [], { ...baseFilters, query: 'tran dai nghia' });
    expect(byStreet.map((r) => r.restaurant.id)).toEqual(['a']);
  });
});

describe('sorting', () => {
  const near = makeRestaurant({ id: 'near', lat: 21.0045, lng: 105.8443, price_min: 50000, rating: null });
  const cheap = makeRestaurant({ id: 'cheap', lat: 21.007, lng: 105.847, price_min: 25000, rating: 3.8 });
  const unknownPrice = makeRestaurant({
    id: 'unknown',
    lat: 21.006,
    lng: 105.846,
    price_min: null,
    price_max: null,
    rating: 4.5,
  });
  const list = [cheap, unknownPrice, near];
  const ids = (sortBy: 'distance' | 'price' | 'rating') =>
    recommendRestaurants(list, [], { ...baseFilters, sortBy }).map((r) => r.restaurant.id);

  it('sorts by distance', () => {
    expect(ids('distance')).toEqual(['near', 'unknown', 'cheap']);
  });

  it('sorts by price with unknown prices last', () => {
    expect(ids('price')).toEqual(['cheap', 'near', 'unknown']);
  });

  it('sorts by rating with unrated restaurants last', () => {
    expect(ids('rating')).toEqual(['unknown', 'cheap', 'near']);
  });
});

describe('time verdict', () => {
  it('judges ok / tight / late with full data', () => {
    const trip = { walkMinExact: 2, totalMin: 30 };
    expect(judgeTime(trip, 50)).toEqual({ status: 'ok', remainingBufferMin: 20 });
    expect(judgeTime(trip, 38)).toEqual({ status: 'tight', remainingBufferMin: 8 });
    expect(judgeTime(trip, 34).status).toBe('late');
    expect(judgeTime(trip, null)).toEqual({ status: 'ok', remainingBufferMin: null });
  });

  it('explains unknown and late cases without inventing serve/eat times', () => {
    const r = makeRestaurant();
    const trip = estimateTrip(r, ORIGIN, [], '11:30-12:00');
    expect(trip.totalMin).toBeNull();

    const unknown = describeTimeVerdict(trip, 40);
    expect(unknown.tone).toBe('neutral');
    expect(unknown.text).toContain(`~${trip.walkRoundTripMin} phút`);
    expect(unknown.text).toContain(`${40 - 5 - trip.walkRoundTripMin} phút`);

    const late = describeTimeVerdict({ walkMinExact: 20, walkRoundTripMin: 40, totalMin: null }, 30);
    expect(late.tone).toBe('late');

    expect(describeTimeVerdict(trip, null).tone).toBe('neutral');
  });
});

describe('directions link', () => {
  it('uses name + address (without trailing notes) and walking mode', () => {
    const url = buildDirectionsUrl(
      { name: 'Bún Ốc', address: 'Gần Tạ Quang Bửu, Hà Nội (chưa có số nhà)' },
      ORIGIN,
    );
    expect(url.startsWith('https://www.google.com/maps/dir/?api=1')).toBe(true);
    expect(url).toContain('travelmode=walking');
    expect(url).toContain(`destination=${encodeURIComponent('Bún Ốc, Gần Tạ Quang Bửu, Hà Nội')}`);
    expect(url).toContain('origin=21.004400,105.844200');
  });
});
