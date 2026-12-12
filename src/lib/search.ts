/** Chuẩn hóa tiếng Việt để tìm kiếm không dấu: "Cơm Tấm Đỏ" → "com tam do". */
export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Mọi từ trong truy vấn đều phải xuất hiện trong một trong các trường (không phân biệt dấu). */
export function matchesQuery(query: string, fields: (string | null | undefined)[]): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  const haystack = normalizeSearch(fields.filter(Boolean).join(' '));
  return q.split(' ').every((word) => haystack.includes(word));
}
