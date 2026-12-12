# ITSSN Team A – MVP (React Native + Expo + Supabase)

Xem kế hoạch phát triển tại [PLAN.md](PLAN.md).

## Thiết lập cho thành viên team

Cả team dùng chung **một** Supabase project. Không cần tạo project riêng.

1. Clone repo và cài thư viện:
   ```powershell
   git clone https://github.com/NMHung05/MVP_ITSS_2.git
   cd MVP_ITSS_2
   npm install
   ```
2. Tạo file `.env` từ mẫu:
   ```powershell
   Copy-Item .env.example .env
   ```
   Điền `EXPO_PUBLIC_SUPABASE_URL` và `EXPO_PUBLIC_SUPABASE_ANON_KEY` (publishable key). Hai giá trị này xin Hùng qua Slack của team.
   - File `.env` không được commit (đã nằm trong `.gitignore`).
   - Secret key (`sb_secret_...`) chỉ dùng khi seed dữ liệu: không đưa vào app, không gửi lên git.
3. Đăng nhập Expo, cả trên máy tính và trong app Expo Go, bằng cùng một tài khoản:
   ```powershell
   npx expo login
   ```
4. Chạy app: `npx expo start -c`, rồi quét QR bằng Expo Go. Nếu điện thoại không cùng wifi với máy tính, thêm `--tunnel`.

### Database (chỉ người quản lý Supabase project làm)
- Chạy lần lượt `supabase/migrations/0001_init.sql` và `0002_grants.sql` trong SQL Editor.
- Bật **Authentication → Sign In / Providers → Allow anonymous sign-ins**.
- Seed dữ liệu quán: `npx tsx --env-file=.env supabase/seed.ts`. Lệnh này cần `SUPABASE_SERVICE_ROLE_KEY` trong `.env`.

---

# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
