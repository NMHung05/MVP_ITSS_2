/**
 * Công cụ khảo sát quán (Task #4).
 *
 *   Xuất file mẫu:  npx tsx supabase/survey.ts export [khao-sat-quan.csv]
 *   Nhập kết quả:   npx tsx supabase/survey.ts import khao-sat-quan.csv [YYYY-MM-DD]
 *
 * Sau khi nhập: kiểm tra `git diff src/data/restaurants.json`, rồi chạy
 *   npx tsx --env-file=.env supabase/seed.ts
 * Nếu file CSV có lỗi, không ghi gì cả và in danh sách lỗi để sửa.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { applySurvey, parseCsv, toSurveyCsv, type SurveyRestaurant } from './survey-core';

const DATA_FILE = path.resolve(__dirname, '../src/data/restaurants.json');

function readData(): { restaurants: SurveyRestaurant[]; [key: string]: unknown } {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function main() {
  const [cmd, fileArg, dateArg] = process.argv.slice(2);

  if (cmd === 'export') {
    const out = path.resolve(fileArg ?? 'khao-sat-quan.csv');
    const data = readData();
    fs.writeFileSync(out, toSurveyCsv(data.restaurants), 'utf8');
    console.log(`Đã xuất ${data.restaurants.length} quán ra ${out}`);
    console.log('Điền các cột gia_min, gia_max, phut_phuc_vu, phut_an, danh_gia, da_xac_minh (x), ghi_chu.');
    console.log('Ô để trống = giữ nguyên. Không sửa cột id.');
    return;
  }

  if (cmd === 'import') {
    if (!fileArg) {
      console.error('Thiếu đường dẫn file CSV. Ví dụ: npx tsx supabase/survey.ts import khao-sat-quan.csv');
      process.exit(1);
    }
    const surveyDate = dateArg ?? today();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(surveyDate)) {
      console.error(`Ngày khảo sát "${surveyDate}" phải có dạng YYYY-MM-DD`);
      process.exit(1);
    }
    const data = readData();
    const rows = parseCsv(fs.readFileSync(path.resolve(fileArg), 'utf8'));
    const result = applySurvey(data.restaurants, rows, surveyDate);

    if (result.errors.length > 0) {
      console.error(`Có ${result.errors.length} lỗi, KHÔNG ghi thay đổi nào:`);
      result.errors.forEach((e) => console.error(`  - ${e}`));
      process.exit(1);
    }
    if (result.changes.length === 0) {
      console.log('Không có thay đổi nào (các ô đều trống hoặc trùng giá trị cũ).');
      return;
    }
    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify({ ...data, restaurants: result.restaurants }, null, 2) + '\n',
      'utf8',
    );
    console.log(`Đã cập nhật ${result.changes.length} quán (ngày khảo sát ${surveyDate}):`);
    result.changes.forEach((c) => console.log(`  - ${c}`));
    console.log('\nTiếp theo: kiểm tra git diff, rồi chạy  npx tsx --env-file=.env supabase/seed.ts');
    return;
  }

  console.log('Cách dùng:');
  console.log('  npx tsx supabase/survey.ts export [khao-sat-quan.csv]');
  console.log('  npx tsx supabase/survey.ts import khao-sat-quan.csv [YYYY-MM-DD]');
  process.exit(cmd ? 1 : 0);
}

main();
