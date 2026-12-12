import type { LatLng } from '@/lib/geo';
import type { Restaurant } from '@/types/models';

/**
 * Link chỉ đường đi bộ trên Google Maps (mở app Google Maps nếu có, nếu không mở trình duyệt).
 * Điểm đến dùng tên + địa chỉ quán thay vì tọa độ, vì tọa độ trong dữ liệu chỉ là ước lượng.
 */
export function buildDirectionsUrl(
  restaurant: Pick<Restaurant, 'name' | 'address'>,
  origin?: LatLng | null,
): string {
  const address = restaurant.address.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const destination = address ? `${restaurant.name}, ${address}` : restaurant.name;
  const params = [
    'api=1',
    `destination=${encodeURIComponent(destination)}`,
    'travelmode=walking',
  ];
  if (origin) {
    params.push(`origin=${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`);
  }
  return `https://www.google.com/maps/dir/?${params.join('&')}`;
}
