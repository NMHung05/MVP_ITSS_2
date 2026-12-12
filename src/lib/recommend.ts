import { estimateWalkMinutes, haversineDistanceM, type LatLng } from '@/lib/geo';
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
}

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

/**
 * Pure recommendation & filtering function (Task #1, #2).
 * - Filters by distance, budget, rating, and class-time deadline (with 5-min buffer).
 * - Keeps restaurants with missing time data (timeStatus: 'unknown') rather than dropping them.
 */
export function recommendRestaurants(
  restaurants: Restaurant[],
  crowdList: CrowdInfo[],
  filters: RecommendFilters,
): RecommendedRestaurant[] {
  const timeSlot = filters.currentTimeSlot ?? getCurrentTimeSlot();
  const results: RecommendedRestaurant[] = [];

  for (const restaurant of restaurants) {
    const distanceM = Math.round(
      haversineDistanceM(filters.origin, {
        lat: restaurant.lat,
        lng: restaurant.lng,
      }),
    );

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

    const walkMinExact = estimateWalkMinutes(distanceM);
    const walkMin = Math.max(1, Math.round(walkMinExact));
    const crowd = findCurrentCrowd(restaurant.id, crowdList, timeSlot);

    const waitMin =
      crowd && crowd.reliable && crowd.est_wait_min != null
        ? crowd.est_wait_min
        : restaurant.avg_serve_min;
    const eatMin = restaurant.avg_eat_min;

    let totalMin: number | null = null;
    let remainingBufferMin: number | null = null;
    let timeStatus: TimeStatus = 'unknown';
    // Đi bộ khứ hồi luôn tính được từ tọa độ, kể cả khi chưa có số liệu chờ món / ăn
    const walkRoundTripMin = Math.round(walkMinExact * 2);

    if (waitMin == null || eatMin == null) {
      // Chưa đủ dữ liệu để khẳng định kịp giờ, nhưng nếu riêng đi bộ khứ hồi đã vượt
      // thời gian còn lại thì chắc chắn trễ học: loại quán.
      if (
        filters.minutesUntilClass != null &&
        walkMinExact * 2 > filters.minutesUntilClass - CLASS_BUFFER_MIN
      ) {
        continue;
      }
    } else {
      totalMin = Math.round(walkMinExact * 2 + waitMin + eatMin);
      if (filters.minutesUntilClass != null) {
        if (totalMin > filters.minutesUntilClass - CLASS_BUFFER_MIN) {
          // Exceeds available time before class (including 5-min buffer)
          continue;
        }
        remainingBufferMin = filters.minutesUntilClass - totalMin;
        timeStatus = remainingBufferMin < 10 ? 'tight' : 'ok';
      } else {
        timeStatus = 'ok';
      }
    }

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
      walkMin,
      walkRoundTripMin,
      waitMin,
      eatMin,
      totalMin,
      remainingBufferMin,
      timeStatus,
      crowd,
      score,
      reasons,
    });
  }

  results.sort((a, b) => b.score - a.score || a.distanceM - b.distanceM);
  return results;
}
