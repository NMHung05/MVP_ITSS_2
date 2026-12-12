/**
 * Logic thuần cho công cụ khảo sát quán (Task #4): xuất CSV mẫu và nhập kết quả khảo sát
 * vào src/data/restaurants.json. Không phụ thuộc Node để test được bằng Jest.
 * Quy tắc: ô trống = giữ nguyên giá trị cũ; chỉ ghi số liệu đo/thấy tận nơi.
 */

export interface SurveyRestaurant {
  id: string;
  name: string;
  address: string;
  price_min: number | null;
  price_max: number | null;
  avg_serve_min: number | null;
  avg_eat_min: number | null;
  rating: number | null;
  verified: boolean;
  source: string | null;
  updated_at: string;
  [key: string]: unknown;
}

export const SURVEY_COLUMNS = [
  'id',
  'ten_quan',
  'dia_chi',
  'gia_min',
  'gia_max',
  'phut_phuc_vu',
  'phut_an',
  'danh_gia',
  'da_xac_minh',
  'ghi_chu',
] as const;

const BOM = '﻿';

function csvCell(value: unknown): string {
  const s = value == null ? '' : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV mẫu (UTF-8 có BOM để Excel hiển thị đúng tiếng Việt). Cột số để trống cho người khảo sát điền. */
export function toSurveyCsv(restaurants: SurveyRestaurant[]): string {
  const lines = [SURVEY_COLUMNS.join(',')];
  for (const r of restaurants) {
    lines.push(
      [r.id, r.name, r.address, r.price_min, r.price_max, r.avg_serve_min, r.avg_eat_min, r.rating, r.verified ? 'x' : '', '']
        .map(csvCell)
        .join(','),
    );
  }
  return BOM + lines.join('\r\n') + '\r\n';
}

/** Parser CSV tối giản: hỗ trợ ngoặc kép, dấu phẩy/xuống dòng trong ô, CRLF, BOM, dấu phân cách ',' hoặc ';'. */
export function parseCsv(text: string): string[][] {
  const src = text.startsWith(BOM) ? text.slice(1) : text;
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  // Excel bản tiếng Việt/Châu Âu thường xuất bằng dấu ';'
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export interface SurveyResult<T extends SurveyRestaurant> {
  restaurants: T[];
  changes: string[];
  errors: string[];
}

/** Chuyển "35.000", "35,000", "35k", "35000đ" thành 35000. Trả về null nếu không hiểu. */
export function parsePrice(raw: string): number | null {
  const s = raw.trim().toLowerCase().replace(/\s|đ|vnd|vnđ/g, '');
  const k = /^(\d+(?:[.,]\d+)?)k$/.exec(s);
  if (k) return Math.round(parseFloat(k[1].replace(',', '.')) * 1000);
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return parseInt(s.replace(/[.,]/g, ''), 10);
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  return null;
}

function parseIntInRange(raw: string, min: number, max: number): number | null {
  const s = raw.trim();
  if (!/^\d+$/.test(s)) return null;
  const n = parseInt(s, 10);
  return n >= min && n <= max ? n : null;
}

function parseRating(raw: string): number | null {
  const n = parseFloat(raw.trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 5 ? Math.round(n * 10) / 10 : null;
}

/**
 * Gộp kết quả khảo sát vào danh sách quán. Không thêm/xóa quán (quán mới cần tọa độ, thêm tay).
 * @param surveyDate ngày khảo sát, vd "2026-12-13", ghi vào source và updated_at
 */
export function applySurvey<T extends SurveyRestaurant>(
  restaurants: T[],
  rows: string[][],
  surveyDate: string,
): SurveyResult<T> {
  const errors: string[] = [];
  const changes: string[] = [];
  if (rows.length === 0) return { restaurants, changes, errors: ['File CSV trống'] };

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: (typeof SURVEY_COLUMNS)[number]) => header.indexOf(name);
  if (col('id') < 0) {
    return { restaurants, changes, errors: ['Thiếu cột "id" ở dòng tiêu đề'] };
  }

  const byId = new Map(restaurants.map((r) => [r.id, { ...r }]));

  rows.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (name: (typeof SURVEY_COLUMNS)[number]) => {
      const idx = col(name);
      return idx >= 0 ? (cells[idx] ?? '').trim() : '';
    };
    const id = get('id');
    const r = byId.get(id);
    if (!r) {
      errors.push(`Dòng ${line}: không có quán với id "${id}"`);
      return;
    }

    const updates: Partial<SurveyRestaurant> = {};
    const fail = (field: string, value: string, hint: string) =>
      errors.push(`Dòng ${line} (${r.name}): ${field} = "${value}" không hợp lệ (${hint})`);

    const priceFields = [
      ['gia_min', 'price_min'],
      ['gia_max', 'price_max'],
    ] as const;
    for (const [csvName, key] of priceFields) {
      const raw = get(csvName);
      if (!raw) continue;
      const v = parsePrice(raw);
      if (v == null || v < 1000 || v > 1_000_000) fail(csvName, raw, 'số tiền VND, vd 35000 hoặc 35k');
      else updates[key] = v;
    }
    const minuteFields = [
      ['phut_phuc_vu', 'avg_serve_min'],
      ['phut_an', 'avg_eat_min'],
    ] as const;
    for (const [csvName, key] of minuteFields) {
      const raw = get(csvName);
      if (!raw) continue;
      const v = parseIntInRange(raw, 1, 120);
      if (v == null) fail(csvName, raw, 'số phút nguyên từ 1 đến 120');
      else updates[key] = v;
    }
    const ratingRaw = get('danh_gia');
    if (ratingRaw) {
      const v = parseRating(ratingRaw);
      if (v == null) fail('danh_gia', ratingRaw, 'số từ 0 đến 5');
      else updates.rating = v;
    }

    const min = updates.price_min ?? r.price_min;
    const max = updates.price_max ?? r.price_max;
    if (min != null && max != null && min > max) {
      errors.push(`Dòng ${line} (${r.name}): gia_min (${min}) lớn hơn gia_max (${max})`);
      return;
    }

    const verifiedRaw = get('da_xac_minh').toLowerCase();
    const markVerified = ['x', '1', 'có', 'co', 'yes', 'true'].includes(verifiedRaw);
    const note = get('ghi_chu');

    const changedKeys = (Object.keys(updates) as (keyof SurveyRestaurant)[]).filter(
      (k) => updates[k] !== r[k],
    );
    if (changedKeys.length === 0 && !(markVerified && !r.verified) && !note) return;

    Object.assign(r, updates);
    if (markVerified) r.verified = true;
    const tag = `Khảo sát thực tế ${surveyDate}${note ? `: ${note}` : ''}`;
    r.source = r.source ? `${r.source} | ${tag}` : tag;
    r.updated_at = `${surveyDate}T00:00:00+07:00`;
    byId.set(id, r);
    const parts = changedKeys.map((k) => `${String(k)}=${String(updates[k])}`);
    if (markVerified) parts.push('verified=true');
    if (note) parts.push(`ghi chú`);
    changes.push(`${r.name}: ${parts.join(', ')}`);
  });

  return {
    restaurants: restaurants.map((r) => (byId.get(r.id) as T) ?? r),
    changes,
    errors,
  };
}
