# SPP-Frontend - Project Guidelines

Dokumen ini adalah panduan resmi arsitektur, standar penulisan kode, pengujian, dan deployment untuk developer serta AI coding assistants (Antigravity, Codex, Copilot, dsb.) di repository **SPP Frontend**.

Setiap kontributor atau AI agent yang memodifikasi, merefaktor, atau menambahkan fitur baru di repository ini **WAJIB** membaca dan mematuhi seluruh aturan di dokumen ini tanpa terkecuali.

---

## 1. Project Overview, Tech Stack & Deployment

### A. Tentang Proyek

**SPP-Frontend (SIKUAT)** adalah antarmuka web (Single Page Application) sistem manajemen keuangan dan pembayaran SPP Yayasan Al-Uswah Delanggu, Klaten (**KB, RA, SD, TPA**). Aplikasi ini melayani empat peran (`SUPER_ADMIN`, `UNIT_ADMIN`, `WALI_KELAS`, `PARENT`) serta halaman publik pengecekan tagihan (`/cek-tagihan`).

### B. Tech Stack Utama

- **Runtime & Bundler:** Node.js `>=22.12.0` & [Vite 8](https://vitejs.dev/) (`@vitejs/plugin-react` v6).
- **Library Inti:** [React 19](https://react.dev/) & [TypeScript](https://www.typescriptlang.org/) (Strict Mode).
- **Routing:** [React Router DOM v6](https://reactrouter.com/) dengan route-level code splitting (`React.lazy` + `<Suspense>`).
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/) & PostCSS.
- **State Management:** [Zustand 5](https://zustand-demo.pmnd.rs/) (Auth Store & Session).
- **HTTP Client:** [Axios](https://axios-http.com/) (credentials, silent single-flight refresh token, dan error `requestId` attachment).
- **Icons & Data Utilities:** [Lucide React](https://lucide.dev/), [`read-excel-file`](https://www.npmjs.com/package/read-excel-file) (import Excel siswa), dan CSV exporter bawaan (`src/lib/csvExporter.ts`).
- **Linting, Testing & CI:** ESLint 9 (`typescript-eslint` + `eslint-plugin-react-hooks`), Vitest 5, dan GitHub Actions CI.

### C. Lingkungan Eksekusi & Target Deployment

1. **Status Saat Ini: Vercel**
   - Frontend di-deploy otomatis di **Vercel** dari branch `main` GitHub.
   - Routing SPA dikonfigurasi melalui [`vercel.json`](./vercel.json) dengan *rewrite* semua path ke `/index.html`.
2. **Target Mendatang: Virtual Private Server (VPS)**
   - Rencana jangka menengah: frontend akan dipindahkan ke VPS bersama backend.
   - Hasil build statis dihasilkan via `npm run build` ke folder `dist/` dan akan disajikan oleh **Nginx** (dengan HTTPS/TLS dan fallback `try_files $uri $uri/ /index.html;`).
   - **Mandat Agent:** Seluruh kode harus *production-ready*, bebas dari URL hardcoded (`localhost` atau domain pihak ketiga tertentu), dan hanya mengandalkan environment variable `VITE_API_URL` atau relative path `/api` yang diproxy oleh web server.

---

## 2. Arsitektur Frontend & Struktur Direktori

Meskipun struktur folder halaman berada di dalam `src/app/`, **proyek ini BUKAN Next.js**, melainkan **SPA berbasis React 19 + Vite 8** dengan router terpusat di `src/App.tsx`.

### Struktur Folder Proyek:

```text
frontend/
├── index.html                      # Root HTML template (Vite entrypoint)
├── public/                         # Aset statis publik
├── src/
│   ├── app/                        # Komponen Halaman & Layout Dashboard
│   │   ├── (dashboard)/            # Route dashboard terlindungi (Protected Routes)
│   │   │   ├── layout.tsx          # Layout wrapper: Sidebar, Header, Forced Password Gate
│   │   │   ├── dashboard/          # Halaman ringkasan statistik
│   │   │   ├── students/           # Manajemen data siswa (+ import Excel)
│   │   │   ├── payments/           # Entri pembayaran & cetak kuitansi/nota
│   │   │   ├── invoices/           # Daftar & pengelolaan tagihan
│   │   │   ├── unpaid/             # Rekap tunggakan siswa
│   │   │   ├── class-recap/        # Rekapitulasi pembayaran per kelas
│   │   │   ├── spp-tariffs/        # Konfigurasi nominal tarif (SPP, Fullday, PPDB, Ekskul)
│   │   │   ├── categories/         # Kategori pos buku kas
│   │   │   ├── transactions/       # Buku kas & riwayat transaksi (date pagination)
│   │   │   ├── users/              # Manajemen akun pengguna & reset password
│   │   │   └── activity-logs/      # Audit trail & log aktivitas user
│   │   ├── login/                  # Halaman Login
│   │   ├── cek-tagihan/            # Halaman publik pengecekan tagihan siswa
│   │   └── globals.css             # Konfigurasi Tailwind v4 & global theme styles
│   │
│   ├── components/                 # Komponen Reusable Global
│   │   ├── ErrorBoundary.tsx       # Global React Error Boundary (membungkus <App /> di main.tsx)
│   │   ├── RouteGuard.tsx          # Proteksi autentikasi & autorisasi role
│   │   ├── ChangePasswordModal.tsx # Modal ganti password (self-service & forced reset)
│   │   ├── ResetPasswordModal.tsx  # Modal admin reset password (copy & WhatsApp)
│   │   ├── PaymentMethodModal.tsx  # Modal pemilihan metode pembayaran & transfer manual
│   │   ├── LocalQrCode.tsx         # Generator tampilan QR lokal
│   │   ├── ThemeToggle.tsx         # Toggle dark / light mode
│   │   ├── payments/               # Modal nota & pilihan kuitansi pembayaran
│   │   └── students/               # Modal import data siswa dari Excel
│   │
│   ├── services/                   # Wrapper layanan API domain (paymentService, studentService)
│   ├── lib/                        # Helper, Konfigurasi, Utilitas & Unit Tests (*.test.ts)
│   │   ├── api.ts                  # Axios client terpusat (refresh single-flight & 5xx Ref ID)
│   │   ├── classConstants.ts       # Konstanta jenjang, kelas, dan unit sekolah (KB, RA, SD, TPA)
│   │   ├── csvExporter.ts          # Utilitas ekspor data tabel ke CSV
│   │   ├── datePagination.ts       # Helper paginasi berbasis rentang tanggal (harian/mingguan/bulanan)
│   │   ├── formatters.ts           # Formatter mata uang, tanggal, dsb.
│   │   ├── paymentConfig.ts        # Pembacaan konfigurasi env payment/bank/WhatsApp
│   │   ├── qrCodeGenerator.ts      # Helper generator QR code
│   │   └── receiptPrinter.ts       # Generator cetak struk/kuitansi pembayaran
│   │
│   ├── store/                      # Global State Management (Zustand)
│   │   └── useAuthStore.ts         # State sesi login, user role, mustChangePassword, fetchMe, logout
│   │
│   ├── App.tsx                     # Definisi seluruh route (React.lazy + Suspense + RouteGuard)
│   └── main.tsx                    # Entrypoint React DOM Mounting (+ <ErrorBoundary />)
├── eslint.config.mjs               # Konfigurasi ESLint 9 + typescript-eslint + react-hooks
├── vite.config.ts                  # Konfigurasi Vite 8 & API Proxy (/api -> :3003)
├── vitest.config.ts                # Konfigurasi Vitest 5
└── vercel.json                     # Rewrite SPA untuk deployment Vercel
```

---

## 3. Aturan & Standar Pengkodean Frontend (Golden Rules)

### A. Larangan Penggunaan Konvensi Next.js
- **DILARANG mengimpor package Next.js** (`next/navigation`, `next/router`, `next/link`, `next/image`, `next/font`, atau server actions).
- Untuk navigasi, **WAJIB** menggunakan `react-router-dom` (`useNavigate`, `useLocation`, `<Link>`, `<Navigate>`).
- Untuk aset gambar, gunakan `<img>` standar atau impor aset via Vite.

### B. Komunikasi API & Axios Client (`src/lib/api.ts`)
- **DILARANG memanggil `fetch()` atau membuat instance `axios.create()` baru** di dalam komponen halaman atau service.
- **WAJIB** mengimpor dan menggunakan instance `api` dari `@/lib/api`:
  ```typescript
  import { api } from "@/lib/api";

  // BENAR
  const { data } = await api.get("/students");
  ```
- Instance `api` sudah dikonfigurasi dengan:
  - `baseURL`: `import.meta.env.VITE_API_URL || "/api"` dan `withCredentials: true` (HttpOnly cookies).
  - **Single-flight silent refresh** otomatis saat menerima `401` (`POST /auth/refresh` melalui client internal khusus agar bebas infinite loop), dan redirect aman ke `/login?redirect=...` bila sesi benar-benar berakhir.
  - Otomatis menyematkan `(Ref: <requestId>)` dari header `X-Request-Id` pada pesan error `5xx` agar pelacakan log backend mudah.
- Selalu bungkus request API dengan `try-catch` yang memadai dan tampilkan pesan error yang jelas kepada pengguna.

### C. Autentikasi, Role, Forced Password Change & Error Boundary
- State autentikasi dikelola oleh **Zustand** di [`src/store/useAuthStore.ts`](./src/store/useAuthStore.ts).
- Rute dashboard dilindungi [`RouteGuard`](./src/components/RouteGuard.tsx) sesuai `allowedRoles` (`SUPER_ADMIN`, `UNIT_ADMIN`, `WALI_KELAS`, `PARENT`).
- Pengguna dengan flag `mustChangePassword: true` (misal setelah admin reset password) wajib dipaksa mengganti password melalui `ChangePasswordModal` di `DashboardLayout` sebelum mengakses fitur lain.
- Aplikasi dibungkus `<ErrorBoundary />` di `src/main.tsx` untuk mencegah layar putih saat terjadi runtime error.

### D. Performa, Routing & Pola UX Tabel
- **Route-level Code Splitting:** Semua halaman di `src/App.tsx` **wajib** dimuat menggunakan `React.lazy()` di dalam `<Suspense>` agar ukuran core bundle tetap kecil.
- **Filter Manual & Paginasi Tanggal:** Untuk halaman daftar data berat (siswa, invoice, tunggakan, rekap kelas, buku kas), perubahan filter tidak langsung memicu request otomatis — gunakan tombol **Terapkan Filter**. Khusus buku kas / riwayat transaksi, gunakan paginasi berbasis tanggal (`src/lib/datePagination.ts`).
- **Styling & Feedback Visual:** Gunakan Tailwind CSS v4, pastikan responsif (mobile & desktop), dukung dark mode (`dark:` + `<meta name="color-scheme">` + `light-dark()`), dan sediakan state loading serta empty state.
- **Browser Support Policy:** Target default adalah **Baseline Widely available** (fitur *Widely available* dipakai langsung tanpa polyfill; fitur *Newly available* atau *Limited availability* hanya boleh digunakan sebagai progressive enhancement ringan atau dengan fallback eksplisit tanpa menambah dependensi polyfill berat).

---

## 4. TypeScript, Linting, Testing & Environment Standards

1. **Path Alias (`@/`)**
   - Selalu gunakan alias `@/` untuk import internal yang mengarah ke `src/`:
     ```typescript
     import { api } from "@/lib/api";
     import { useAuthStore } from "@/store/useAuthStore";
     ```

2. **Environment Variables Vite**
   - Semua environment variable di frontend **WAJIB diawali prefix `VITE_`** (`import.meta.env.VITE_*`).
   - **DILARANG KERAS** memanggil `process.env.*` di kode client atau menulis URL backend hardcoded.

3. **Verifikasi Wajib (Sebelum Commit / Open PR)**
   - Jalankan ketiga pemeriksaan berikut dan pastikan seluruhnya menghasilkan **Exit Code 0**:
     ```bash
     npm run lint && npm run build && npm test
     ```
   - `npm run lint` menjalankan `tsc --noEmit && eslint .` (ESLint 9 + `typescript-eslint` + `eslint-plugin-react-hooks`).

---

## 5. Strategi Deployment & Migrasi ke VPS

### A. Vercel (Saat Ini)
- Konfigurasi rewrite SPA diatur di [`vercel.json`](./vercel.json).
- Build command: `npm run build`, output: `dist`.

### B. VPS Target (Mendatang — Nginx + TLS)
- Build statis di `dist/` akan disajikan oleh **Nginx** dengan HTTPS/TLS (mis. Certbot / Let's Encrypt) dan reverse proxy ke backend Express di port `3003`.
- **Wajib meneruskan header proxy** (`X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`) karena backend mengaktifkan `app.set("trust proxy", 1)` untuk rate limiter, audit IP, dan cookie `Secure`:
  ```nginx
  server {
      listen 443 ssl http2;
      server_name spp.domainanda.sch.id;

      # ssl_certificate & ssl_certificate_key dikelola Certbot / Let's Encrypt
      root /var/www/spp-frontend/dist;
      index index.html;

      # Client-side routing support
      location / {
          try_files $uri $uri/ /index.html;
      }

      # Reverse proxy ke Express backend di port 3003
      location /api/ {
          proxy_pass http://127.0.0.1:3003/api/;
          proxy_http_version 1.1;
          proxy_set_header Upgrade $http_upgrade;
          proxy_set_header Connection 'upgrade';
          proxy_set_header Host $host;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
          proxy_cache_bypass $http_upgrade;
      }
  }
  ```
- Dengan default fallback `/api` di `src/lib/api.ts`, frontend siap berpindah dari Vercel ke Nginx reverse proxy tanpa mengubah kode aplikasi.

---

## 6. Alur Kerja Git & Pull Request

- Remote repository frontend: `origin` (`https://github.com/alfathrzqii/tes-deploy-frondend-spp`).
- **Dilarang bekerja atau push langsung ke `main`.** Buat branch baru per topik dari `main`, pecah perubahan menjadi commit kecil dengan **conventional commit message**, pastikan `npm run lint && npm run build && npm test` lolos, lalu kirim melalui Pull Request agar diverifikasi GitHub Actions CI.
- Untuk koordinasi lintas repo (`backend/` dan `frontend/`), ikuti aturan pada `AGENTS.md` di root workspace.

---

## 7. Pengelolaan Berkas Sementara (`temp/`)

- Jika user meminta membuat berkas catatan, analisis, atau output sementara di dalam repo, simpan ke dalam folder `temp/` (mis. `temp/report.md`).
- Folder `temp/` sudah diabaikan oleh Git (`.gitignore`). Jangan melakukan `git add -f` pada folder ini.

---

## 8. Cheat Sheet Cek Kepatuhan (Self-Check Checklist)

Sebelum menyelesaikan task di repositori ini, wajib memeriksa checklist berikut:

- [ ] Apakah `npm run lint`, `npm run build`, dan `npm test` semuanya sukses (exit code 0)?
- [ ] Apakah ada impor package Next.js (`next/*`) yang tidak sengaja masuk? (Harus **0 hasil**).
- [ ] Apakah seluruh request HTTP menggunakan instance `api` dari `@/lib/api` (bebas dari hardcoded URL)?
- [ ] Apakah halaman baru didaftarkan menggunakan `React.lazy()` di `src/App.tsx` dan dilindungi `RouteGuard` bila bersifat privat?
- [ ] Apakah perubahan dikerjakan di branch baru (bukan `main`) dengan commit atomik?
- [ ] Apakah konfigurasi tetap kompatibel untuk Vercel saat ini dan siap untuk Nginx VPS mendatang?
