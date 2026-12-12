# Plan phát triển MVP (app điện thoại) – Team A (ITSSN)

## Context

**Nguồn:** Google Sheet môn ITSSN, tab `A: MVP(Phase2)開発進捗管理シート` + `ソリューションインタビューサマリ`.
**Team A:** Dong Xuan Duc, Nguyen Manh Hung, Tran Trung Hieu (15h/người).

**Chủ đề:** App điện thoại giúp **sinh viên ĐH Bách khoa Hà Nội chọn quán ăn trưa nhanh – một mình hoặc theo nhóm – mà không lo trễ giờ học.**

- **Vấn đề:** Sinh viên mất nhiều thời gian chọn quán và chờ đợi giờ trưa (quán đông, thiếu thông tin), dẫn tới thiếu nghỉ ngơi và trễ học.
- **Thách thức (sau phỏng vấn giải pháp lần 1):**
  1. Nhanh chóng, chủ động thống nhất quán cùng bạn bè, không lo ảnh hưởng giờ học.
  2. Tự tin chọn quán hợp thời gian, ngân sách và độ đông.
- **5 chức năng MVP đã chốt:**
  1. Gợi ý và lọc quán theo khoảng cách, giá, đánh giá, thời gian còn lại trước giờ học
  2. Chi tiết quán: thực đơn, giá, mô tả món, ảnh, nhận xét
  3. Tạo nhóm và chia sẻ link mời
  4. Bình chọn, hiển thị kết quả, xác nhận lựa chọn chung
  5. Độ đông và thời gian chờ ước tính (**chỉ khi có nguồn tin cậy**)
- **Ràng buộc rút ra từ phỏng vấn và sheet (bắt buộc tuân theo):**
  - KHÔNG làm giới hạn 3 phút hay tự động chốt quán. KHÔNG làm đặt món, thanh toán hay mã chia tiền.
  - Nhóm là tùy chọn: người dùng vẫn chọn quán một mình được.
  - Không tạo số liệu giả. Dữ liệu chưa xác minh phải gắn nhãn. Khi thiếu dữ liệu thời gian thì ghi "Chưa xác định".
  - Giao diện phải làm nổi bật giá trị "kịp giờ học" (Q2: nhiều người tưởng đây là app giao đồ ăn hoặc app bản đồ).
  - Quay lại từ màn chi tiết không được làm mất bộ lọc (bài học từ lỗi ở Task 2).
  - Dữ liệu: 20 quán phổ biến quanh Bách Khoa (Task 4). Độ đông lấy từ khung giờ cao điểm tham khảo (Google Popular Times kết hợp khảo sát thực tế), kèm thời điểm cập nhật (Task 14).
- **Quyết định đã chốt:**
  - App điện thoại, không phải web, dùng **React Native + Expo**.
  - Người được mời **phải cài app**. Link mời là deep link kèm mã phòng nhập tay. Ý kiến "chia sẻ không cần cài app" (1/12 người) được ghi lại để hỏi tiếp trong phỏng vấn giải pháp lần 2.

**Mục tiêu:** Dựng toàn bộ MVP Team A từ đầu trong `d:\Hoc\2026.1\ITSSN\MVP`, bám theo 20 task của sheet, chạy được trên Android và iOS, sẵn sàng để so sánh với Team B (14/12) và cho phỏng vấn giải pháp lần 2 (17/12).

## Cập nhật 12/12/2026: quyết định phát sinh khi triển khai

- **Đường dẫn thực tế:** code nằm trong `src/` (`src/app`, `src/lib`, `src/data`...), không phải ở thư mục gốc như bản plan đầu. Các mục bên dưới đã được sửa theo.
- **UI dùng `StyleSheet`** của React Native, không dùng NativeWind.
- **Phải cấp quyền thủ công trong database.** Project Supabase mới không tự cấp quyền bảng, nên phải có migration `GRANT`:
  - `0002_grants.sql`: cho `anon` và `authenticated` (app).
  - `0004_service_role_grants.sql`: cho `service_role` (seed).
  - `0005_group_preview.sql`: RPC `get_group_preview` để người mở link mời (chưa là thành viên, RLS không cho đọc `groups`) vẫn thấy tên nhóm và tham gia được.
  - Từ nay, mỗi bảng hoặc hàm mới đều phải kèm `GRANT`.
- **Giá được phép để trống** (`0003_nullable_price.sql`). Nhiều quán thật chưa có nguồn công khai ghi giá. Theo quy tắc "không tạo số liệu giả", giá chưa biết để `null`, app hiển thị "Giá chưa xác định", và bộ lọc ngân sách vẫn giữ lại các quán này (giống cách xử lý thời gian chưa xác định).
- **Nguồn dữ liệu ban đầu:** 20 quán thật lấy từ toplist.vn và OpenStreetMap. Tất cả đặt `verified=false`, tọa độ của nhiều quán là gần đúng, mỗi quán ghi rõ nguồn trong trường `source`. Vẫn cần khảo sát thực tế để bổ sung và xác minh.
- **Supabase dùng chung:** cả team dùng một project. Publishable key gửi nội bộ qua Slack; secret key chỉ người seed giữ.
- **Quy trình Git:** mỗi người làm trên nhánh `dev-<tên>`, rồi tạo Pull Request vào `main`.

**Tiến độ:** xem bảng ở mục "Tiến độ" trong [README.md](README.md).

---

## Tech stack

- **React Native + Expo** (SDK 58, TypeScript)
  - **Expo Router:** điều hướng theo file, hỗ trợ deep link.
  - `expo-image`: hiển thị ảnh, cố định khung bằng `contentFit="cover"` + `aspectRatio`.
  - `expo-clipboard` và API `Share` của React Native: chia sẻ link mời.
  - `expo-location` (tùy chọn): lấy vị trí hiện tại thay cho việc chọn tòa nhà.
- **UI:** `StyleSheet` của React Native, màu sắc khai báo trong `src/constants/palette.ts`.
- **State:** Zustand giữ bộ lọc (store toàn cục, nên back từ chi tiết không bị reset). Lưu thêm bằng AsyncStorage để mở lại app vẫn còn.
- **Backend: Supabase**
  - Postgres
  - **Anonymous Auth:** mỗi máy có một `user_id` ổn định (session lưu trong AsyncStorage), dùng để chống trùng thành viên và trùng phiếu
  - **Realtime:** cập nhật thành viên và phiếu bầu tức thì
  - **RPC** (Postgres function): `create_group`, `join_group`, `add_candidate`, `cast_vote`, `confirm_choice`, kiểm tra quyền ở phía server
- **Test:** Jest (`jest-expo`) cho logic. **Maestro** (tùy chọn) cho test E2E trên máy thật hoặc giả lập.
- **Lint:** ESLint với `eslint-config-expo` (`npx expo lint`).
- **Phân phối demo:**
  - Expo Go: chạy `npx expo start --tunnel`, quét QR là dùng được trên cả Android và iOS.
  - EAS Build (profile `preview`): xuất file APK Android để người phỏng vấn cài thử.

## Cấu trúc thư mục

```
MVP/
├─ app.json                          # name "Bách Khoa Ăn Gì?", scheme "itssn-teama" cho deep link
├─ src/
│  ├─ app/                           # Expo Router
│  │  ├─ _layout.tsx                 # Stack gốc; đăng nhập ẩn danh Supabase khi khởi động
│  │  ├─ (tabs)/_layout.tsx          # Tab bar: "Tìm quán" | "Nhóm"
│  │  ├─ (tabs)/index.tsx            # Màn gợi ý: hero "Chọn quán kịp giờ học" + bộ lọc + danh sách
│  │  ├─ (tabs)/groups.tsx           # Tạo nhóm, nhập mã phòng, danh sách nhóm đã tham gia
│  │  ├─ restaurants/[id].tsx        # Chi tiết quán (menu, nhận xét, độ đông)
│  │  └─ g/[code].tsx                # Phòng nhóm: thành viên, ứng viên, bình chọn, kết quả, chốt quán
│  ├─ components/                    # RestaurantCard, FilterSheet, FilterChips, CrowdBadge,
│  │                                 # UnverifiedBadge, EmptyState
│  ├─ constants/palette.ts           # màu sắc
│  ├─ lib/
│  │  ├─ supabase.ts                 # client + AsyncStorage session + đăng nhập ẩn danh
│  │  ├─ geo.ts                      # haversine, thời gian đi bộ
│  │  ├─ recommend.ts                # Hàm thuần: tính thời gian, lọc, chấm điểm, lý do phù hợp
│  │  ├─ format.ts                   # định dạng giá (hỗ trợ giá chưa xác định)
│  │  ├─ votes.ts                    # tổng hợp phiếu: xếp hạng, dẫn đầu, đồng phiếu
│  │  ├─ store/filters.ts            # Zustand + persist
│  │  └─ api/{restaurants,groups}.ts # truy vấn quán; nhóm + ứng viên + phiếu (RPC)
│  ├─ data/
│  │  ├─ restaurants.json            # 20 quán thật (Task 4), menu, reviews
│  │  ├─ crowd.json                  # khung giờ đông + nguồn + updated_at (Task 14)
│  │  └─ campus.json                 # tọa độ các tòa nhà ĐHBK (D3, D5, D9, C7, C1, TC, B1)
│  └─ types/models.ts
├─ supabase/
│  ├─ migrations/
│  │  ├─ 0001_init.sql               # schema + RLS + RPC + Realtime
│  │  ├─ 0002_grants.sql             # quyền cho anon/authenticated (app)
│  │  ├─ 0003_nullable_price.sql     # cho phép giá null
│  │  ├─ 0004_service_role_grants.sql# quyền cho service_role (seed)
│  │  └─ 0005_group_preview.sql      # RPC xem trước nhóm cho người mở link mời
│  └─ seed.ts                        # đẩy src/data/*.json vào DB (máy dev, secret key)
└─ __tests__/recommend.test.ts
```

## Mô hình dữ liệu (Postgres)

| Bảng | Cột chính |
|---|---|
| `restaurants` | id, name, image_url, address, lat, lng, price_min, price_max, rating, avg_serve_min, avg_eat_min, verified, source, updated_at. Các trường giá, đánh giá và thời gian được phép `null`, hiển thị là "Chưa xác định" |
| `menu_items` | id, restaurant_id, name, price, description, image_url, verified |
| `reviews` | id, restaurant_id, author, rating, content, source, verified |
| `crowd_info` | restaurant_id, time_slot (vd `11:30-12:00`), level (`low/medium/high`), est_wait_min, source, reliable, updated_at |
| `groups` | id, code (unique, 6 ký tự, dễ đọc), name, creator_id, status (`voting`/`decided`), decided_restaurant_id, decided_at |
| `group_members` | group_id, user_id, nickname, joined_at. **PK(group_id, user_id)**: chống trùng khi mở lại link hoặc bấm tham gia 2 lần |
| `group_candidates` | group_id, restaurant_id, added_by. **PK(group_id, restaurant_id)** |
| `votes` | group_id, user_id, restaurant_id, updated_at. **PK(group_id, user_id)**: 1 phiếu/người, được đổi phiếu. Có FK tới `group_candidates` để chặn bầu quán ngoài danh sách |

**RLS:** bảng quán và menu ai cũng đọc được. Bảng nhóm, thành viên và phiếu chỉ thành viên của nhóm đọc được.

**Quyền (GRANT):** RLS chỉ lọc dòng; role vẫn cần được cấp quyền ở mức bảng và hàm (`0002`, `0004`). Thiếu quyền sẽ báo lỗi `42501 permission denied`.

**Ghi dữ liệu nhóm qua RPC** (`create_group` và `add_candidate` hoạt động tương tự):
- `join_group(code, nickname)`: báo lỗi nếu code không tồn tại; dùng `on conflict do nothing` để không ghi trùng thành viên.
- `cast_vote(group_id, restaurant_id)`: chỉ thành viên mới bầu được, chỉ bầu quán có trong danh sách ứng viên.
- `confirm_choice(group_id, restaurant_id)`: chỉ thành viên mới gọi được, quán phải là ứng viên. Hàm set `status='decided'`.

## Logic cốt lõi: `src/lib/recommend.ts`

**Đầu vào:**
- `origin`: tòa nhà đang học (chọn từ `campus.json`) hoặc vị trí GPS
- `maxDistanceM`
- `maxPrice`
- `minRating`
- `minutesUntilClass`

**Cách tính cho từng quán:**
- `walkMin = haversine(origin, quán) × 1.3 / 80 m/phút`
- `waitMin`: lấy `crowd_info.est_wait_min` của khung giờ hiện tại nếu `reliable`, nếu không thì lấy `avg_serve_min`
- `totalMin = walkMin × 2 + waitMin + avg_eat_min`

**Quy tắc lọc:**
- `totalMin > minutesUntilClass − 5 phút dự phòng`: loại quán.
- Thiếu dữ liệu để tính thời gian: **không loại**, gắn trạng thái `timeStatus: 'unknown'` và hiển thị "Chưa xác định".
- Lọc kết hợp các tiêu chí còn lại: khoảng cách, giá, đánh giá.
- Thiếu dữ liệu chờ món hoặc ăn: vẫn tính **đi bộ khứ hồi**. Nếu riêng phần này đã vượt `minutesUntilClass − 5` thì chắc chắn trễ, nên loại quán; nếu không, giữ lại với trạng thái `unknown` và hiện "Đi bộ khứ hồi ~X phút".
- Giá chưa xác định (`null`): **không loại** khỏi bộ lọc ngân sách, nhưng được ít điểm hơn và có lý do "Giá: Chưa xác định".

**Sắp xếp:** điểm phù hợp. Ưu tiên quán đạt giới hạn thời gian, rồi đến ngân sách, đánh giá, khoảng cách.

**Đầu ra:** mỗi quán kèm `reasons[]`, ví dụ "Đi + ăn ≈ 35 phút, còn dư 10 phút", "Giá trong ngân sách".

---

## Lộ trình triển khai (mỗi phase ánh xạ tới task trong sheet)

### Phase 0: Khởi tạo ✅ Xong
- Tạo project bằng `npx create-expo-app` (template có Expo Router + TypeScript).
- Cài các thư viện: `@supabase/supabase-js`, `@react-native-async-storage/async-storage`, `zustand`, `expo-image`, `expo-clipboard`, `jest-expo`, ESLint.
- Khai báo `scheme` trong `app.json` để dùng deep link.
- Tạo Supabase project dùng chung, chạy migration `0001`→`0005`, bật Anonymous Auth.
- Tạo `.env` chứa `EXPO_PUBLIC_SUPABASE_URL` và `EXPO_PUBLIC_SUPABASE_ANON_KEY` (không commit).
- Repo GitHub: nhánh `main` + nhánh `dev-<tên>` cho từng người. Hướng dẫn setup nằm trong `README.md`.

### Phase 1: Dữ liệu (Task #4, #14, phụ trách: Hùng) 🟡 Đang làm
- ✅ Đã có 20 quán thật trong `src/data/restaurants.json` (toplist.vn + OpenStreetMap, `verified=false`), đã seed lên Supabase.
- ⬜ Khảo sát thực tế: bổ sung giá (mới có 4/20 quán), thời gian phục vụ và thời gian ăn, ảnh, menu, nhận xét. Quán nào đã kiểm chứng thì đặt `verified=true`.
- ⬜ Upload ảnh lên Supabase Storage, lưu URL vào dữ liệu.
- ⬜ Lập `src/data/crowd.json`: khung giờ đông tham khảo, `source`, `updated_at`, `reliable`. Quán không có nguồn tin cậy thì để trống.
- ✅ `src/data/campus.json`: tọa độ các tòa nhà học.
- ✅ `supabase/seed.ts`: nạp dữ liệu vào DB bằng `npx tsx --env-file=.env supabase/seed.ts` (upsert, chạy lại an toàn).
- ✅ `supabase/survey.ts`: xuất file CSV khảo sát; nhập kết quả có kiểm tra hợp lệ, nếu có lỗi thì không ghi gì.
- **Lưu ý:** không bịa quán hay số liệu. Thông tin chưa có nguồn thì để `null`.

### Phase 2: Gợi ý và lọc (Task #1, #2, #3) 🟡 Đủ chức năng, cần test trên máy thật
- ✅ (12/12) Lọc theo **giờ vào lớp** (`src/lib/classTime.ts`): sinh viên nhập "12:30", app tự đếm ngược số phút còn lại; vẫn giữ cách chọn theo số phút. Khi đã qua giờ vào lớp thì báo để chỉnh lại.
- ✅ (12/12) Tìm kiếm theo tên quán, tên đường, không dấu (`src/lib/search.ts`); sắp xếp: phù hợp nhất / gần nhất / rẻ nhất / đánh giá cao (giá, đánh giá chưa xác định xếp cuối).
- ✅ (12/12) Dòng tóm tắt "X quán phù hợp · Y quán tính đủ là kịp giờ · Z quán mới tính được đi bộ"; kéo xuống để tải lại.
- `src/lib/geo.ts`, `src/lib/recommend.ts` kèm unit test (`__tests__/recommend.test.ts`, `__tests__/class-time-search.test.ts`).
- `src/lib/store/filters.ts`: Zustand + persist.
- Tab "Tìm quán":
  - Hero nêu rõ mục đích "Chọn quán kịp giờ học".
  - FilterSheet (bottom sheet): tòa nhà, số phút còn lại, khoảng cách, giá, đánh giá.
  - FilterChips: hiển thị các điều kiện đang áp dụng.
  - `FlatList` RestaurantCard: tên, ảnh, khoảng cách, giá, đánh giá, thời gian dự kiến, lý do phù hợp.
  - Khi không có quán phù hợp: dùng EmptyState kèm gợi ý nới tiêu chí.
- Khi mở danh sách từ phòng nhóm (`?group=CODE`), mỗi thẻ có thêm nút "Thêm vào nhóm".

### Phase 3: Chi tiết quán + độ đông (Task #5, #15) 🟡 Có màn hình, thiếu dữ liệu menu và độ đông
- ✅ (12/12) Thẻ "Có kịp giờ học không?": đi bộ một chiều và khứ hồi, chờ món, ăn, tổng, kết luận kịp / sát giờ / không kịp / chưa chắc (khi thiếu số liệu thì nói rõ còn bao nhiêu phút cho chờ món và ăn, không tự bịa số).
- ✅ (12/12) Nút chỉ đường đi bộ Google Maps (điểm đến theo tên + địa chỉ vì tọa độ trong dữ liệu là ước lượng); hiện nguồn và ngày cập nhật dữ liệu.
- Màn `restaurants/[id]`:
  - Phần tổng quan.
  - MenuList: tên món, giá, mô tả, ảnh. Khung ảnh cố định tỉ lệ, tránh lỗi cắt ảnh dọc.
  - ReviewList.
  - `UnverifiedBadge` cho dữ liệu chưa xác minh.
  - Nút back của Stack quay về danh sách, bộ lọc vẫn giữ nguyên nhờ Zustand.
- `CrowdBadge`: mức độ đông + "chờ ~X phút" + "cập nhật lúc …". Nếu thiếu dữ liệu hoặc dữ liệu không tin cậy thì hiện "Chưa có thông tin". Badge này dùng ở cả danh sách và màn chi tiết.

### Phase 4: Nhóm và link mời (Task #7, #8) 🟡 Đã sửa lỗi link mời và lỗi trùng user ẩn danh, cần test với 3 máy
- Tab "Nhóm":
  - **Tạo nhóm:** nhập tên nhóm và nickname, sinh `code` duy nhất, người tạo tự động là thành viên. Sau đó chuyển tới `g/[code]`.
  - **Tham gia bằng mã:** ô nhập mã phòng gọi `join_group`.
  - Danh sách các nhóm đã tham gia.
- Màn `g/[code]`:
  - Mở được qua deep link `itssn-teama://g/CODE`.
  - Người chưa tham gia: hiện form nhập nickname, rồi gọi `join_group`.
  - Code sai: hiện màn "Mã không hợp lệ hoặc nhóm không tồn tại".
  - MemberList cập nhật realtime.
- **ShareInviteButton:** `Share.share()` gửi một tin nhắn gồm mã phòng, deep link và hướng dẫn cài app (link Expo Go hoặc APK). Có thêm nút copy mã bằng `expo-clipboard`.
- **Lưu ý:** khi chạy qua Expo Go, deep link có dạng `exp://…/--/g/CODE`. Vì vậy mã phòng nhập tay là phương án chính khi demo.

### Phase 5: Bình chọn, kết quả, chốt quán (Task #10, #11, #12) 🟡 Đã hoàn thiện giao diện và logic, cần test luồng đầy đủ trên máy thật
- ✅ (12/12) Ứng viên hiện khoảng cách + thời gian + kịp giờ hay không, tính theo điểm xuất phát và giờ vào lớp của từng người xem. Danh sách gợi ý ở chế độ nhóm đánh dấu quán đã là ứng viên và có nút "Xong, về nhóm". Quán đã chốt có nút chỉ đường.
- **Thêm ứng viên:** từ danh sách gợi ý (`?group=CODE`) hoặc màn chi tiết. Trùng thì bỏ qua.
- **Bình chọn:**
  - CandidateList hiện cùng một danh sách cho mọi thành viên, kèm thông tin so sánh: giá, thời gian, độ đông.
  - Bình chọn gọi `cast_vote`. Có toast hoặc haptic báo thành công hay thất bại.
- **Kết quả (VoteResult):**
  - Đếm phiếu theo quán, sắp theo số phiếu, cập nhật realtime.
  - Xử lý rõ 2 trường hợp: chưa có phiếu, và đồng phiếu (không tự chốt).
- **Chốt quán:**
  - Nút "Xác nhận quán" gọi `confirm_choice`.
  - Mọi thành viên thấy banner "Đã chốt: …" kể cả khi mở lại nhóm.
  - Không có đồng hồ 3 phút, không auto-decide.

### Phase 6: Kiểm thử, tích hợp, phân phối (Task #3, #6, #9, #13, #16, #17) ⬜ Chưa làm

| Task | Nội dung kiểm thử |
|---|---|
| #3 | Jest test `recommend.ts`: từng tiêu chí, tổ hợp tiêu chí, sắp xếp, trường hợp thiếu dữ liệu, trường hợp không có quán. Thêm test thủ công: back từ chi tiết vẫn giữ bộ lọc |
| #6 | Đối chiếu màn chi tiết với `restaurants.json`; thử thiếu ảnh, menu, review; thử ảnh dọc và menu dài |
| #9 | Tạo nhóm trên máy A, tham gia từ máy B và C (bằng mã và bằng link); mở lại link, bấm tham gia 2 lần; thử mã sai |
| #13 | Luồng đầy đủ trên 3 máy: thêm ứng viên → bình chọn → kết quả → chốt. Thử 0 phiếu và đồng phiếu |
| #16 | Độ đông: có dữ liệu, thiếu dữ liệu, không tin cậy, dữ liệu cũ |

- **#17 Tích hợp:** chạy cả 2 luồng end-to-end: chọn quán một mình và chọn quán theo nhóm. Sửa lỗi, rồi build APK bằng EAS (`preview`) và chuẩn bị QR Expo Go cho iOS.
- **#18–#20** (so sánh với Team B, hợp nhất, kiểm tra cuối): làm thủ công theo sheet, ngoài phạm vi code ban đầu.

### Thứ tự ưu tiên khi thiếu thời gian
1. Phase 2 (gợi ý và lọc)
2. Phase 4 + Phase 5 (nhóm và bình chọn)
3. Phase 3 (chi tiết quán)
4. Phần độ đông (CrowdBadge)

Thứ tự này dựa trên Q5 của phỏng vấn: 6/12 người ưu tiên chức năng nhóm, 4/12 ưu tiên gợi ý.

---

## Verification
1. `npm test`: Jest pass cho `recommend.ts` và `geo.ts`.
2. `npx expo start`: mở trên Expo Go (Android và iOS), kiểm tra thủ công từng luồng theo bảng Phase 6.
   - Bộ lọc giữ nguyên sau khi xem chi tiết rồi back.
   - Nhãn "Chưa xác định" và "Chưa có thông tin" hiển thị đúng.
3. Dùng 3 điện thoại cùng vào một nhóm: thành viên và phiếu cập nhật realtime, không trùng thành viên, chốt quán đồng bộ giữa các máy.
4. `npx tsc --noEmit` không lỗi. Build EAS `preview` thành công, cài APK lên máy thật và chạy lại luồng nhóm.
5. (Tùy chọn) Viết Maestro flow cho luồng tạo nhóm → bình chọn → chốt.
