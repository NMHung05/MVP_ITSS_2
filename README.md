# Bách Khoa Ăn Gì? – MVP Team A (ITSSN)

App điện thoại giúp sinh viên ĐH Bách khoa Hà Nội chọn quán ăn trưa nhanh, một mình hoặc theo nhóm, mà không lo trễ giờ học.

- **Công nghệ:** React Native + Expo SDK 58 (Expo Router, TypeScript). Backend là Supabase (Postgres, đăng nhập ẩn danh, Realtime).
- **Kế hoạch chi tiết:** [PLAN.md](PLAN.md)
- **Định dạng dữ liệu quán:** [src/data/README.md](src/data/README.md)

---

## 1. Thiết lập (mỗi thành viên làm một lần)

### Yêu cầu
- **Node.js LTS (20 trở lên) và Git.**
- **Điện thoại cài Expo Go bản mới nhất** (App Store hoặc Google Play).
- **Tài khoản Expo miễn phí:** đăng ký tại https://expo.dev/signup.

### Các bước
1. **Clone repo và cài thư viện:**
   ```powershell
   git clone https://github.com/NMHung05/MVP_ITSS_2.git
   cd MVP_ITSS_2
   npm install
   ```
2. **Tạo file `.env`:**
   ```powershell
   Copy-Item .env.example .env
   ```
   - Mở `.env` và điền `EXPO_PUBLIC_SUPABASE_URL` cùng `EXPO_PUBLIC_SUPABASE_ANON_KEY` (publishable key `sb_publishable_...`). **Xin Hùng hai giá trị này qua Slack của team.**
   - Cả team dùng chung một Supabase project, đã có sẵn bảng và dữ liệu. **Không cần tạo project riêng, không cần chạy SQL.**
   - File `.env` đã nằm trong `.gitignore`, tuyệt đối không commit.
3. **Đăng nhập Expo trên máy tính:**
   ```powershell
   npx expo login
   ```
   Trong app Expo Go trên điện thoại, đăng nhập **đúng tài khoản đó** (Settings → Sign in). Thiếu bước này, iOS sẽ báo *"You need to be signed in to Expo Go and Expo CLI"*.
4. **Chạy app:**
   ```powershell
   npx expo start -c
   ```
   Quét mã QR bằng Expo Go (Android) hoặc Camera (iOS).

### Kiểm tra đã setup đúng
- **Tab "Tìm quán":** thấy danh sách khoảng 20 quán quanh ĐHBK. Nếu danh sách trống, xem mục 7 (Lỗi thường gặp).
- **Tab "Nhóm":** tạo được nhóm và có mã phòng. Thành viên khác nhập mã đó là vào được.

---

## 2. Lệnh thường dùng

| Lệnh | Tác dụng |
|---|---|
| `npx expo start -c` | Chạy dev server, xóa cache (dùng sau khi sửa `.env`) |
| `npx expo start --tunnel` | Khi điện thoại không cùng wifi với máy tính |
| `npm test` | Chạy unit test (Jest) |
| `npx expo lint` | Kiểm tra lint |
| `npx tsc --noEmit` | Kiểm tra kiểu TypeScript |
| `npx expo install <gói>` | Cài thư viện (**luôn dùng lệnh này** thay cho `npm install <gói>` để đúng phiên bản SDK) |

Theo [AGENTS.md](AGENTS.md), hãy chạy lint và typecheck trước khi push.

---

## 3. Quy trình Git

- Mỗi người làm trên nhánh riêng `dev-<tên>`, ví dụ `dev-hung`, `dev-duc`, `dev-hieu`.
- Bắt đầu việc mới thì lấy code mới nhất về:
  ```powershell
  git switch main
  git pull
  git switch -c dev-<tên>
  ```
  Nếu nhánh của bạn đã có sẵn: `git switch dev-<tên>` rồi `git merge main`.
- Xong việc: commit, push nhánh của mình, rồi tạo Pull Request vào `main` để team xem.
- Không commit `.env`, secret key hay file build.

---

## 4. Cấu trúc thư mục

```
src/
├─ app/                      # Màn hình (Expo Router)
│  ├─ (tabs)/index.tsx       # Tab "Tìm quán": gợi ý + bộ lọc
│  ├─ (tabs)/groups.tsx      # Tab "Nhóm": tạo nhóm / nhập mã phòng
│  ├─ restaurants/[id].tsx   # Chi tiết quán
│  └─ g/[code].tsx           # Phòng nhóm: thành viên, ứng viên, bình chọn, chốt quán
├─ components/               # RestaurantCard, FilterSheet, CrowdBadge, UnverifiedBadge...
├─ lib/
│  ├─ recommend.ts           # Lọc, gợi ý, sắp xếp, ước lượng thời gian và "có kịp giờ không" (có unit test)
│  ├─ classTime.ts           # Giờ vào lớp "HH:MM" → số phút còn lại (có unit test)
│  ├─ search.ts              # Tìm kiếm tiếng Việt không dấu
│  ├─ directions.ts          # Link chỉ đường đi bộ Google Maps
│  ├─ votes.ts               # Tổng hợp phiếu, tìm quán dẫn đầu, đồng phiếu (có unit test)
│  ├─ geo.ts, format.ts      # Tính khoảng cách và thời gian đi bộ; định dạng giá
│  ├─ store/filters.ts       # Bộ lọc (Zustand, lưu lại khi mở lại app) + hook useOrigin, useClassCountdown
│  ├─ supabase.ts            # Supabase client + đăng nhập ẩn danh
│  └─ api/                   # Truy vấn quán, nhóm, phiếu bầu
├─ data/                     # Dữ liệu gốc: restaurants.json, crowd.json, campus.json
└─ types/models.ts
supabase/
├─ migrations/               # SQL: 0001 schema+RLS+RPC, 0002 quyền app, 0003 giá nullable, 0004 quyền seed, 0005 xem trước nhóm từ link mời
├─ seed.ts                   # Nạp src/data/*.json lên Supabase
└─ survey.ts                 # Xuất/nhập file CSV khảo sát quán (mục 6)
__tests__/                   # Unit test
```

Khi chưa có `.env`, app tự dùng dữ liệu trong `src/data/*.json`. Ở chế độ này các chức năng nhóm không hoạt động.

---

## 5. Database (chỉ người quản lý Supabase project, hiện là Hùng)

Project dùng chung **đã được thiết lập xong**. Phần này chỉ cần khi tạo project mới hoặc cập nhật dữ liệu.

1. Trong **SQL Editor**, chạy lần lượt `supabase/migrations/0001` → `0005`. Mỗi file chạy **một lần**.
2. Bật **Authentication → Sign In / Providers → Allow anonymous sign-ins**.
3. Nạp hoặc cập nhật dữ liệu quán sau khi sửa `src/data/*.json`:
   ```powershell
   npx tsx --env-file=.env supabase/seed.ts
   ```
   - Lệnh này cần dòng `SUPABASE_SERVICE_ROLE_KEY=sb_secret_...` trong `.env`. Đây là secret key: **chỉ người seed giữ**, không đặt tiền tố `EXPO_PUBLIC_`, không gửi qua chat.
   - Seed dùng upsert, nên chạy lại nhiều lần không bị trùng dữ liệu.
4. Khi thêm bảng hoặc hàm mới, nhớ thêm `GRANT` cho `anon`, `authenticated` và `service_role`. Project Supabase mới **không tự cấp quyền**; thiếu `GRANT` sẽ gặp lỗi `42501 permission denied`.

---

## 6. Khảo sát quán (Task #4)

Để bổ sung số liệu thật (giá, thời gian phục vụ, thời gian ăn, đánh giá) cho 20 quán:

1. **Xuất file mẫu:**
   ```powershell
   npx tsx supabase/survey.ts export khao-sat-quan.csv
   ```
2. **Mở bằng Excel hoặc Google Sheets** rồi điền khi đi khảo sát tại quán:
   - `gia_min`, `gia_max`: giá một suất, ví dụ `35000` hoặc `35k`.
   - `phut_phuc_vu`: số phút từ lúc gọi món đến lúc có món; `phut_an`: số phút ăn.
   - `danh_gia` (0–5) và `ghi_chu` (tùy chọn).
   - Ghi `x` vào cột `da_xac_minh` nếu đã kiểm tra tận nơi.
   - **Ô để trống thì giữ nguyên giá trị cũ. Không sửa cột `id`. Chỉ ghi số liệu đo hoặc thấy thật.**
3. **Lưu file dạng CSV, rồi nhập vào dữ liệu:**
   ```powershell
   npx tsx supabase/survey.ts import khao-sat-quan.csv 2026-12-13
   ```
   - Tham số cuối là ngày khảo sát.
   - Nếu file có lỗi (ví dụ chữ trong cột số, `gia_min` lớn hơn `gia_max`), script **không ghi gì** mà in danh sách lỗi để sửa.
4. **Kiểm tra và nạp lên Supabase:** xem lại bằng `git diff src/data/restaurants.json`, rồi chạy `npx tsx --env-file=.env supabase/seed.ts` (người giữ secret key). Cuối cùng commit file `restaurants.json`.

Khi một quán có đủ `phut_phuc_vu` và `phut_an`, app sẽ tính được tổng thời gian "đi + chờ + ăn" và lọc theo số phút còn lại trước giờ học. Trước đó app chỉ hiện thời gian đi bộ khứ hồi.

## 7. Lỗi thường gặp

| Lỗi | Cách xử lý |
|---|---|
| *You need to be signed in to Expo Go and Expo CLI* | Chạy `npx expo login` và đăng nhập cùng tài khoản đó trong Expo Go |
| Danh sách quán trống hoặc không có chức năng nhóm | Kiểm tra `.env` đã điền đúng chưa, rồi chạy lại `npx expo start -c` |
| `42501 permission denied for table ...` | Thiếu `GRANT` trong database. Báo Hùng (xem mục 5, bước 4) |
| `Authentication required` khi tạo nhóm | Đăng nhập ẩn danh trên Supabase chưa bật |
| Mở link mời báo *"Không tải được phòng nhóm"* | Database thiếu migration `0005_group_preview.sql`. Báo Hùng |
| Điện thoại không kết nối được dev server | Cho điện thoại và máy tính dùng cùng wifi, hoặc chạy `npx expo start --tunnel` |

Hiện tại `npx tsc --noEmit` và `npx expo lint` đều sạch lỗi; nếu thấy lỗi mới thì sửa trước khi push.

---

## 8. Tiến độ (cập nhật 12/12/2026)

| Phase | Nội dung | Trạng thái |
|---|---|---|
| 0 | Khởi tạo Expo, Supabase, migration, đăng nhập ẩn danh | ✅ Xong |
| 1 | Dữ liệu quán (Task #4, #14) | 🟡 Có 20 quán thật từ web (`verified=false`). Mới 4 quán có giá; chưa có thời gian phục vụ, ảnh, nhận xét, độ đông. Đã có công cụ khảo sát CSV (mục 6). **Cần đi khảo sát thực tế** |
| 2 | Gợi ý và lọc (Task #1–#3) | 🟡 Đủ chức năng, có unit test: lọc theo **giờ vào lớp** (vd 12:30, tự đếm ngược) hoặc số phút còn lại, khoảng cách, giá, đánh giá; tìm kiếm không dấu; sắp xếp (phù hợp / gần / rẻ / đánh giá); dòng tóm tắt số quán kịp giờ; kéo để tải lại. Khi thiếu dữ liệu chờ món và ăn, app hiện thời gian đi bộ khứ hồi và loại quán mà riêng đi bộ đã trễ giờ học. Cần test trên máy thật |
| 3 | Chi tiết quán và độ đông (Task #5, #6, #15, #16) | 🟡 Có thẻ "Có kịp giờ học không?" (đi bộ, chờ món, ăn, tổng, kết luận), nút chỉ đường Google Maps, nguồn và ngày cập nhật dữ liệu. Thiếu dữ liệu menu và độ đông |
| 4 | Nhóm và link mời (Task #7–#9) | 🟡 Đã sửa lỗi link mời và lỗi tạo trùng user ẩn danh. Link mời mở được trong Expo Go, app nhớ biệt danh. Cần test với 3 máy |
| 5 | Bình chọn và chốt quán (Task #10–#13) | 🟡 Mỗi ứng viên hiện khoảng cách, thời gian và kịp giờ hay không (tính theo bộ lọc của từng người); danh sách gợi ý ở chế độ nhóm đánh dấu quán đã thêm và có nút "Xong, về nhóm"; quán đã chốt có nút chỉ đường. Có thanh tỉ lệ phiếu, xử lý đồng phiếu, hỏi xác nhận trước khi chốt, khóa bình chọn sau khi chốt; logic đếm phiếu có unit test. Cần test luồng đầy đủ trên máy thật |
| 6 | Tích hợp, build APK, so sánh với Team B (Task #17–#20) | ⬜ Chưa làm |

Danh sách task chi tiết theo người phụ trách nằm trong Google Sheet quản lý tiến độ của môn.
