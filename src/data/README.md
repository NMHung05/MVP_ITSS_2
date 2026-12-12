# Dữ liệu MVP (Task #4 & Task #14)

## `restaurants.json`
- `restaurants[]`: `id`, `name`, `image_url`, `address`, `lat`, `lng`, `price_min` (nullable), `price_max` (nullable), `rating` (nullable), `avg_serve_min` (nullable), `avg_eat_min` (nullable), `verified` (boolean), `source`, `updated_at`
- `menu_items[]`: `id`, `restaurant_id`, `name`, `price`, `description`, `image_url`, `verified`
- `reviews[]`: `id`, `restaurant_id`, `author`, `rating`, `content`, `source`, `verified`

> **Lưu ý:** Không tạo số liệu giả. Dữ liệu chưa xác minh đặt `verified: false`. Quán chưa đo được thời gian phục vụ/ăn thì để `null` (app sẽ hiển thị "Chưa xác định").

## `crowd.json`
- `crowd_info[]`: `restaurant_id`, `time_slot` (vd `"11:30-12:00"`), `level` (`"low" | "medium" | "high"`), `est_wait_min` (nullable), `source`, `reliable` (boolean), `updated_at`

## Khảo sát thực tế
Dùng `supabase/survey.ts` để xuất file CSV mẫu và nhập kết quả khảo sát (xem mục 6 trong README gốc của repo).

## Nạp dữ liệu lên Supabase
```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx supabase/seed.ts
```
