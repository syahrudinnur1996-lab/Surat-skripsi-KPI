# Aplikasi Persuratan Program Studi KPI UINKA
Aplikasi manajemen dan pembuatan surat akademik Program Studi Komunikasi dan Penyiaran Islam (KPI) Universitas Islam An-Nadwah (UINKA) Kuala Tungkal.

## Panduan Instalasi & Menjalankan Proyek:
1. Pastikan Anda telah menginstal [Node.js](https://nodejs.org/) di komputer Anda.
2. Ekstrak file zip ini, lalu buka terminal/command prompt di dalam folder proyek.
3. Instal dependensi dengan perintah:
   ```bash
   npm install
   ```
4. Jalankan mode development web:
   ```bash
   npm run dev
   ```
5. Untuk membangun aplikasi Android (menggunakan Capacitor):
   ```bash
   npm run build
   npx cap init
   npx cap add android
   npx cap sync
   npx cap open android
   ```

## Kop Surat Resmi
Pratinjau surat otomatis menggunakan kop surat Universitas Islam An-Nadwah Kuala Tungkal berdasarkan contoh dokumen resmi, termasuk identitas Fakultas Hukum dan Komunikasi Islam serta Program Studi Komunikasi dan Penyiaran Islam. Logo disimpan pada `public/logo-uinka.png`.

## Pembaruan tahap persetujuan Kaprodi
- Dashboard admin menyediakan pemeriksaan detail pengajuan.
- Admin dapat mengisi nama dosen pembimbing, NIPY, dan catatan pemeriksaan.
- Pengajuan dapat disetujui atau ditolak; alasan penolakan wajib diisi.
- Status dan catatan proses ditampilkan pada daftar pengajuan.
- Data tahap ini masih bersifat sementara di state aplikasi dan belum tersinkron ke Supabase.

## Catatan keamanan sebelum penggunaan nyata
Portal admin pada versi ini belum dilindungi autentikasi dan otorisasi Supabase. Jangan publikasikan untuk penggunaan operasional atau memasukkan data mahasiswa sungguhan sebelum tahap integrasi Supabase Auth, database, dan Row Level Security selesai.

## Integrasi Supabase (login, registrasi, database)

### 1. Konfigurasi aplikasi
- Buka Supabase project `buuavqafqbhuowefgjzf`.
- Di SQL Editor jalankan seluruh file `supabase/schema.sql`.
- Pastikan hasil query verifikasi menampilkan `Supriono`, `KPIUINKA`, dan role `admin`.
- Jika hasil verifikasi kosong, pastikan akun Auth `syahrudinnur1996@gmail.com` sudah ada dan ulangi bagian UPDATE admin pada file SQL.

### 2. Edge Function untuk login NIM/username
Aplikasi menerima NIM mahasiswa atau username `KPIUINKA`. Pemetaan ID login ke email dilakukan di server, bukan di aplikasi.
- Deploy folder `supabase/functions/login-with-id` sebagai Edge Function bernama `login-with-id`.
- Atur secrets fungsi: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY`.
- SERVICE_ROLE_KEY hanya boleh disimpan sebagai secret Edge Function. Jangan pernah memasukkannya ke file `.env`, GitHub client secrets, atau kode React.
- Pastikan konfigurasi `supabase/config.toml` untuk fungsi ini menggunakan `verify_jwt = false`; fungsi tetap memverifikasi password melalui Supabase Auth.

Contoh dengan Supabase CLI:
```bash
supabase secrets set SUPABASE_URL="https://buuavqafqbhuowefgjzf.supabase.co" SUPABASE_ANON_KEY="ISI_PUBLISHABLE_KEY" SUPABASE_SERVICE_ROLE_KEY="ISI_SERVICE_ROLE_KEY"
supabase functions deploy login-with-id --no-verify-jwt
```

### 3. Secrets GitHub Actions
Pada GitHub repository, buka Settings → Secrets and variables → Actions → New repository secret. Buat:
- `VITE_SUPABASE_URL` = `https://buuavqafqbhuowefgjzf.supabase.co`
- `VITE_SUPABASE_ANON_KEY` = publishable key/anon key proyek Supabase.

Jangan gunakan service_role key untuk `VITE_SUPABASE_ANON_KEY`.

### 4. Akun mahasiswa
Registrasi memerlukan nama, NIM, tempat/tanggal lahir, email aktif, dan password. Email dipakai untuk konfirmasi dan pemulihan akun; setelah terdaftar mahasiswa login menggunakan NIM dan password.

### 5. Akun admin
Akun admin pertama menggunakan username `KPIUINKA` dan password yang dibuat saat akun Auth Supriono dibuat. Role admin ditetapkan melalui SQL, bukan melalui form registrasi.

### 6. Build APK
Setelah secrets GitHub disimpan dan Edge Function dideploy, jalankan workflow `Build Android APK` melalui tab Actions.
