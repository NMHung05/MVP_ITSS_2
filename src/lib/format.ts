/**
 * Định dạng khoảng giá (VND) thành chuỗi ngắn, vd "25k–65k".
 * Giá có thể chưa thu thập được (null): hiển thị "Chưa xác định" thay vì đoán.
 */
export function formatPriceRange(
  min: number | null,
  max: number | null,
): string {
  if (min == null && max == null) return 'Giá chưa xác định';
  const toK = (v: number) => `${Math.round(v / 1000)}k`;
  if (min != null && max != null) {
    return toK(min) === toK(max) ? toK(min) : `${toK(min)}–${toK(max)}`;
  }
  return min != null ? `từ ${toK(min)}` : `đến ${toK(max as number)}`;
}
