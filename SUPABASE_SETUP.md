# Panduan Setup Supabase untuk FreshG

FreshG sudah terintegrasi penuh dengan Supabase (**Auth, Profile, Stok Bahan/Ingredients, Daftar Belanja/Todos, Preferensi & Notifikasi**). Selama file `.env.local` belum diisi, aplikasi otomatis berjalan dalam mode lokal/demo agar tidak crash.

## 1. Isi Kredensial Supabase di `.env.local`

Salin `.env.example` menjadi `.env.local`:

```bash
cp .env.example .env.local
```

Lalu isi nilai dari **Supabase Dashboard > Connect** (atau **Settings > API Keys**):

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

> **Penting:** Jangan pernah menaruh `service_role` atau `sb_secret_xxx` di dalam `.env.local` atau kode aplikasi Expo.

## 2. Jalankan Migrasi Database

Buka **Supabase Dashboard > SQL Editor**, salin isi file berikut, lalu klik **Run**:

- `supabase/migrations/20261222000000_initial_freshg_schema.sql`

Migrasi ini akan membuat:
- Tabel `public.profiles`, `public.ingredients`, `public.todos`, `public.user_preferences`, dan `public.notifications`.
- Row Level Security (RLS) ketat untuk peran `authenticated` (`(select auth.uid()) = user_id` / `id`).
- Trigger `private.handle_new_user()` (di skema `private`, tidak diekspos via Data API) yang otomatis membuat baris `profiles` dan `user_preferences` saat pengguna baru mendaftar.
- Index performa pada `user_id`, status/tanggal kedaluwarsa, dan `dedupe_key` notifikasi.

## 3. Pengaturan Auth (Opsional untuk Development)

Untuk mempermudah pengujian registrasi di aplikasi mobile tanpa setup deep link email terlebih dahulu, Anda dapat menonaktifkan sementara **Confirm email** di:

- **Supabase Dashboard > Authentication > Sign In / Providers > Email > Confirm email**

## 4. Jalankan Aplikasi dengan Cache Bersih

Setelah mengubah `.env.local`, restart Expo dev server:

```bash
npx expo start -c
```

## 5. Catatan Penghapusan Akun Penuh

Di aplikasi client (`password-security.tsx`), tombol **Hapus Akun** menghapus seluruh data pengguna di tabel `public.*` lalu memanggil `supabase.auth.signOut()`. Untuk menghapus entri di `auth.users` secara permanen, buat **Supabase Edge Function** terproteksi yang memanggil `supabaseAdmin.auth.admin.deleteUser(userId)` dengan `service_role` di sisi server.

## 6. Setup Google Auth (Hybrid: Expo Go, Web, APK & IPA)

Aplikasi memakai mode **Hybrid** di `src/lib/google-auth.ts`:
- **APK / IPA / Development Build**: menampilkan **Native Google Account Picker** (`@react-native-google-signin/google-signin` + `supabase.auth.signInWithIdToken`) yang langsung mengambil daftar email Google tersambung di perangkat.
- **Expo Go & Web**: otomatis fallback ke **Browser OAuth** (`expo-auth-session` + `supabase.auth.signInWithOAuth`).

### Langkah di Google Cloud Console
1. Di **Auth Platform > Data Access (Scopes)**, pastikan `openid`, `.../auth/userinfo.email`, dan `.../auth/userinfo.profile` aktif.
2. Buat OAuth Client ID:
   - **Web application**: isi Authorized Redirect URI dari Supabase (`https://<PROJECT_REF>.supabase.co/auth/v1/callback`). Salin **Client ID** & **Client Secret**.
   - **Android**: package name **`com.freshg.app`** + **SHA-1 fingerprint** dari keystore (untuk build APK via EAS, ambil dari `eas credentials`).
   - **iOS**: bundle ID **`com.freshg.app`**. Salin **iOS Client ID** dan **Reversed Client ID** (`com.googleusercontent.apps.xxx`).

### Langkah di Supabase Dashboard
1. **Authentication > Providers > Google**: aktifkan Google.
   - Isi **Client IDs** dipisah koma dengan **Web Client ID di urutan pertama** (contoh: `WEB_ID,ANDROID_ID,IOS_ID`).
   - Isi **Client Secret** dari Web Client ID.
2. **Authentication > URL Configuration > Redirect URLs**: tambahkan:
   - `freshg://auth/callback`
   - `exp://**` (saat testing lewat Expo Go)
   - `http://localhost:8081/login` (saat testing lewat Web)

### Langkah di Project FreshG
1. Isi di `.env` (atau `.env.local`):
   ```env
   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=YOUR_WEB_CLIENT_ID.apps.googleusercontent.com
   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=YOUR_IOS_CLIENT_ID.apps.googleusercontent.com
   ```
2. Untuk build **IPA (iOS)**, ganti nilai `iosUrlScheme` di `app.json` dengan **Reversed Client ID** iOS Anda (`com.googleusercontent.apps.xxx`).
3. Untuk build **APK / IPA** dengan EAS (`eas.json` sudah disiapkan):
   ```bash
   npx eas-cli@latest build --profile preview --platform android
   npx eas-cli@latest build --profile production --platform ios
   ```
