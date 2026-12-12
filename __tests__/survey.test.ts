import { describe, expect, it } from '@jest/globals';
import {
  applySurvey,
  parseCsv,
  parsePrice,
  toSurveyCsv,
  type SurveyRestaurant,
} from '../supabase/survey-core';

const base = (overrides: Partial<SurveyRestaurant> = {}): SurveyRestaurant => ({
  id: 'r1',
  name: 'Quán A, "ngon"',
  address: '1 Tạ Quang Bửu',
  price_min: null,
  price_max: null,
  avg_serve_min: null,
  avg_eat_min: null,
  rating: null,
  verified: false,
  source: 'toplist.vn',
  updated_at: '2026-12-12T00:00:00+07:00',
  ...overrides,
});

const HEADER = 'id,ten_quan,dia_chi,gia_min,gia_max,phut_phuc_vu,phut_an,danh_gia,da_xac_minh,ghi_chu';

describe('survey CSV', () => {
  it('round-trips names with commas and quotes through export and parse', () => {
    const rows = parseCsv(toSurveyCsv([base()]));
    expect(rows[0][0]).toBe('id');
    expect(rows[1][1]).toBe('Quán A, "ngon"');
  });

  it('parses semicolon-separated files exported by Excel', () => {
    const rows = parseCsv('id;gia_min\r\nr1;35000\r\n');
    expect(rows).toEqual([['id', 'gia_min'], ['r1', '35000']]);
  });

  it('understands common price spellings', () => {
    expect(parsePrice('35000')).toBe(35000);
    expect(parsePrice('35.000')).toBe(35000);
    expect(parsePrice('35k')).toBe(35000);
    expect(parsePrice('35.000đ')).toBe(35000);
    expect(parsePrice('khoảng 35')).toBeNull();
  });
});

describe('applySurvey', () => {
  it('fills only non-empty cells, marks verified, and records the survey in source', () => {
    const rows = parseCsv(`${HEADER}\nr1,,,30k,45000,8,,4.5,x,đo lúc 11:45\n`);
    const { restaurants, changes, errors } = applySurvey([base()], rows, '2026-12-13');
    expect(errors).toEqual([]);
    expect(changes).toHaveLength(1);
    expect(restaurants[0]).toMatchObject({
      price_min: 30000,
      price_max: 45000,
      avg_serve_min: 8,
      avg_eat_min: null,
      rating: 4.5,
      verified: true,
      updated_at: '2026-12-13T00:00:00+07:00',
    });
    expect(restaurants[0].source).toBe('toplist.vn | Khảo sát thực tế 2026-12-13: đo lúc 11:45');
  });

  it('reports invalid values and unknown ids', () => {
    const rows = parseCsv(`${HEADER}\nr1,,,50000,30000,,,,,\nr1,,,,,200,,,,\nzzz,,,,,,,,,\n`);
    const { errors } = applySurvey([base()], rows, '2026-12-13');
    expect(errors).toHaveLength(3);
    expect(errors[0]).toContain('lớn hơn gia_max');
    expect(errors[1]).toContain('phut_phuc_vu');
    expect(errors[2]).toContain('zzz');
  });

  it('makes no change when all cells are empty', () => {
    const rows = parseCsv(`${HEADER}\nr1,Quán A,1 Tạ Quang Bửu,,,,,,,\n`);
    const { changes } = applySurvey([base()], rows, '2026-12-13');
    expect(changes).toEqual([]);
  });
});
