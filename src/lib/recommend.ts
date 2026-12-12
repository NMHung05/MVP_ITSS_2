import { estimateWalkMinutes, haversineDistanceM, type LatLng } from '@/lib/geo';
import { matchesQuery } from '@/lib/search';
import type {
  CrowdInfo,
  RecommendedRestaurant,
  Restaurant,
  TimeStatus,
} from '@/types/models';

export const CLASS_BUFFER_MIN = 5;

export interface RecommendFilters {
  origin: LatLng;
  maxDistanceM: number | null;
  maxPrice: number | null;
  minRating: number | null;
  minutesUntilClass: number | null;
  currentTimeSlot?: string;
  /** Tìm theo tên / địa chỉ, không phân biệt dấu. */
  query?: string;
  sortBy?: SortKey;
}

export type SortKey = 'best' | 'distance' | 'price' | 'rating';

export const SORT_LABELS: Record<SortKey, string> = {
  best: 'Phù hợp nhất',
  distance: 'Gần nhất',
  price: 'Rẻ nhất',
  rating: 'Đánh giá cao',
};

/**
 * Returns the current 30-minute lunch slot string, e.g. "11:30-12:00".
 */
export function getCurrentTimeSlot(date: Date = new Date()): string {
  const hours = date.getHours();
  const mins = date.getMinutes();
  const startMin = mins < 30 ? 0 : 30;
  const endHour = startMin === 30 ? hours + 1 : hours;
  const endMin = startMin === 30 ? 0 : 30;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(startMin)}-${pad(endHour)}:${pad(endMin)}`;
}

export function findCurrentCrowd(
  restaurantId: string,
  crowdList: CrowdInfo[],
  timeSlot: string,
): CrowdInfo | null {
  return (
    crowdList.find(
      (c) => c.restaurant_id === restaurantId && c.time_slot === timeSlot,
    ) ?? null
  );
}

/** Ước lượng thời gian cho một quán, không lọc gì. Dùng chung cho danh sách, chi tiết và phòng nhóm. */
export interface TripEstimate {
  distanceM: number;
  walkMinExact: number;
  /** Đi bộ một chiều, làm tròn, tối thiểu 1 phút. */
  walkMin: number;
  walkRoundTripMin: number;
  waitMin: number | null;
  eatMin: number | null;
  /** Đi + về + chờ món + ăn; null khi thiếu số liệu chờ món hoặc ăn. */
  totalMin: number | null;
  crowd: CrowdInfo | null;
}

export function estimateTrip(
  restaurant: Restaurant,
  origin: LatLng,
  crowdList: CrowdInfo[],
  timeSlot: string = getCurrentTimeSlot(),
): TripEstimate {
  const distanceM = Math.round(
    haversineDistanceM(origin, { lat: restaurant.lat, lng: restaurant.lng }),
  );
  const walkMinExact = estimateWalkMinutes(distanceM);
  const crowd = findCurrentCrowd(restaurant.id, crowdList, timeSlot);
  // Độ đông chỉ dùng khi nguồn tin cậy; nếu không thì dùng thời gian phục vụ trung bình
  const waitMin =
    crowd && crowd.reliable && crowd.est_wait_min != null
      ? crowd.est_wait_min
      : restaurant.avg_serve_min;
  const eatMin = restaurant.avg_eat_min;
  const totalMin =
    waitMin == null || eatMin == null
      ? null
      : Math.round(walkMinExact * 2 + waitMin + eatMin);

  return {
    distanceM,
    walkMinExact,
    walkMin: Math.max(1, Math.round(walkMinExact)),
    walkRoundTripMin: Math.round(walkMinExact * 2),
    waitMin,
    eatMin,
    totalMin,
    crowd,
  };
}

export interface TimeVerdict {
  status: TimeStatus;
  /** Số phút còn dư trước giờ vào lớp (âm nếu trễ); null khi không tính được. */
  remainingBufferMin: number | null;
}

/**
 * So thời gian dự kiến với thời gian còn lại (đã chừa 5 phút dự phòng).
 * - Đủ số liệu: ok / tight (dư < 10 phút) / late.
 * - Thiếu số liệu chờ món hoặc ăn: late nếu riêng đi bộ khứ hồi đã vượt, còn lại unknown.
 */
export function judgeTime(
  trip: Pick<TripEstimate, 'walkMinExact' | 'totalMin'>,
  minutesUntilClass: number | null,
): TimeVerdict {
  if (trip.totalMin == null) {
    if (
      minutesUntilClass != null &&
      trip.walkMinExact * 2 > minutesUntilClass - CLASS_BUFFER_MIN
    ) {
      return { status: 'late', remainingBufferMin: null };
    }
    return { status: 'unknown', remainingBufferMin: null };
  }
  if (minutesUntilClass == null) {
    return { status: 'ok', remainingBufferMin: null };
  }
  const remainingBufferMin = minutesUntilClass - trip.totalMin;
  if (trip.totalMin > minutesUntilClass - CLASS_BUFFER_MIN) {
    return { status: 'late', remainingBufferMin };
  }
  return {
    status: remainingBufferMin < 10 ? 'tight' : 'ok',
    remainingBufferMin,
  };
}

function compareNullableAsc(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1; // chưa xác định xếp cuối
  if (b == null) return -1;
  return a - b;
}

/**
 * Pure recommendation & filtering function (Task #1, #2).
 * - Filters by name query, distance, budget, rating, and class-time deadline (with 5-min buffer).
 * - Keeps restaurants with missing time data (timeStatus: 'unknown') rather than dropping them,
 *   unless the round-trip walk alone already makes the user late.
 */
export function recommendRestaurants(
  restaurants: Restaurant[],
  crowdList: CrowdInfo[],
  filters: RecommendFilters,
): RecommendedRestaurant[] {
  const timeSlot = filters.currentTimeSlot ?? getCurrentTimeSlot();
  const results: RecommendedRestaurant[] = [];

  for (const restaurant of restaurants) {
    if (
      filters.query &&
      !matchesQuery(filters.query, [restaurant.name, restaurant.address])
    ) {
      continue;
    }

    const trip = estimateTrip(restaurant, filters.origin, crowdList, timeSlot);
    const { distanceM, totalMin, walkRoundTripMin } = trip;

    if (filters.maxDistanceM != null && distanceM > filters.maxDistanceM) {
      continue;
    }

    // Giá chưa xác định (null): không loại, giống cách xử lý thời gian chưa xác định
    if (
      filters.maxPrice != null &&
      restaurant.price_min != null &&
      restaurant.price_min > filters.maxPrice
    ) {
      continue;
    }

    if (
      filters.minRating != null &&
      (restaurant.rating == null || restaurant.rating < filters.minRating)
    ) {
      continue;
    }

    const { status: timeStatus, remainingBufferMin } = judgeTime(
      trip,
      filters.minutesUntilClass,
    );
    if (timeStatus === 'late') continue;

    // Score calculation: time fit > budget > rating > distance
    let score = 0;
    if (timeStatus === 'ok') score += 40;
    else if (timeStatus === 'tight') score += 25;
    else score += 5; // unknown

    const priceKnown = restaurant.price_min != null && restaurant.price_max != null;
    if (filters.maxPrice != null) {
      if (!priceKnown) score += 5;
      else if ((restaurant.price_max as number) <= filters.maxPrice) score += 20;
      else score += 10;
    }

    const ratingVal = restaurant.rating ?? 3.0;
    score += ratingVal * 5; // up to 25

    // Closer distance gets higher score (max 15 points at 0m, 0 at 1500m+)
    score += Math.max(0, 15 * (1 - distanceM / 1500));

    const reasons: string[] = [];
    if (totalMin != null && remainingBufferMin != null) {
      reasons.push(
        `Đi + ăn ≈ ${totalMin} phút, còn dư ${remainingBufferMin} phút`,
      );
    } else if (totalMin != null) {
      reasons.push(`Đi + ăn ≈ ${totalMin} phút`);
    } else {
      reasons.push(`Đi bộ khứ hồi ~${walkRoundTripMin} phút; chờ món & ăn: chưa xác định`);
    }

    if (!priceKnown) {
      reasons.push('Giá: Chưa xác định');
    } else if (filters.maxPrice != null) {
      if ((restaurant.price_max as number) <= filters.maxPrice) {
        reasons.push('Giá trong ngân sách');
      } else {
        reasons.push('Có món trong ngân sách');
      }
    }

    if (distanceM <= 400) {
      reasons.push(`Rất gần (${distanceM}m)`);
    }

    if (restaurant.rating != null && restaurant.rating >= 4.2) {
      reasons.push(`Đánh giá tốt (${restaurant.rating.toFixed(1)}★)`);
    }

    if (!restaurant.verified) {
      reasons.push('Chưa xác minh');
    }

    results.push({
      restaurant,
      distanceM,
      walkMin: trip.walkMin,
      walkRoundTripMin,
      waitMin: trip.waitMin,
      eatMin: trip.eatMin,
      totalMin,
      remainingBufferMin,
      timeStatus,
      crowd: trip.crowd,
      score,
      reasons,
    });
  }

  const sortBy = filters.sortBy ?? 'best';
  results.sort((a, b) => {
    let primary = 0;
    if (sortBy === 'best') primary = b.score - a.score;
    else if (sortBy === 'price') {
      primary = compareNullableAsc(a.restaurant.price_min, b.restaurant.price_min);
    } else if (sortBy === 'rating') {
      // đánh giá cao trước; chưa có đánh giá xếp cuối
      primary = compareNullableAsc(
        a.restaurant.rating == null ? null : -a.restaurant.rating,
        b.restaurant.rating == null ? null : -b.restaurant.rating,
      );
    }
    return primary || a.distanceM - b.distanceM;
  });
  return results;
}

export interface VerdictMessage {
  tone: 'ok' | 'tight' | 'late' | 'neutral';
  text: string;
}

/** Câu trả lời ngắn cho câu hỏi "đi quán này có kịp giờ học không?" (màn chi tiết quán). */
export function describeTimeVerdict(
  trip: Pick<TripEstimate, 'walkMinExact' | 'walkRoundTripMin' | 'totalMin'>,
  minutesUntilClass: number | null,
): VerdictMessage {
  if (minutesUntilClass == null) {
    return {
      tone: 'neutral',
      text: 'Chưa đặt giờ vào lớp. Đặt trong Bộ lọc ở tab "Tìm quán" để app so với thời gian còn lại.',
    };
  }
  const { status, remainingBufferMin } = judgeTime(trip, minutesUntilClass);
  if (status === 'ok' || status === 'tight') {
    return {
      tone: status,
      text:
        status === 'ok'
          ? `Kịp giờ: đi, ăn và quay lại lớp còn dư ~${remainingBufferMin} phút.`
          : `Sát giờ: chỉ dư ~${remainingBufferMin} phút, nên gọi món nhanh.`,
    };
  }
  if (status === 'late') {
    return {
      tone: 'late',
      text:
        trip.totalMin != null
          ? `Không kịp: cần ~${trip.totalMin} phút nhưng chỉ còn ${minutesUntilClass} phút (app chừa ${CLASS_BUFFER_MIN} phút dự phòng).`
          : `Không kịp: riêng đi bộ khứ hồi đã ~${trip.walkRoundTripMin} phút, chỉ còn ${minutesUntilClass} phút (app chừa ${CLASS_BUFFER_MIN} phút dự phòng).`,
    };
  }
  const spare = Math.max(0, minutesUntilClass - CLASS_BUFFER_MIN - trip.walkRoundTripMin);
  return {
    tone: 'neutral',
    text: `Chưa chắc: quán chưa có số liệu chờ món và ăn. Trừ đi bộ khứ hồi ~${trip.walkRoundTripMin} phút, bạn còn khoảng ${spare} phút để chờ món và ăn.`,
  };
}
