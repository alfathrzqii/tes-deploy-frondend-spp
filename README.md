# Frontend Sistem Pembayaran SPP — SIKUAT (Al-Uswah)

Frontend aplikasi manajemen keuangan dan pembayaran SPP Yayasan Al-Uswah Delanggu, Klaten (**KB, RA, SD, TPA**) berbasis Single Page Application (SPA).

---

## 🛠️ Tech Stack

- **Framework / Bundler:** [React 19](https://react.dev/) + [Vite 8](https://vitejs.dev/)
- **Language:** TypeScript (Strict Mode)
- **Routing:** [React Router DOM v6](https://reactrouter.com/) (dengan route-level `React.lazy` code splitting)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **State Management:** [Zustand 5](https://zustand-demo.pmnd.rs/)
- **HTTP Client:** [Axios](https://axios-http.com/) (silent refresh token & `X-Request-Id` error reference)
- **Icons & Data:** [Lucide React](https://lucide.dev/), [`read-excel-file`](https://www.npmjs.com/package/read-excel-file) (import Excel siswa), dan CSV exporter bawaan
- **Linting & Testing:** ESLint 9 (`typescript-eslint` + `eslint-plugin-react-hooks`) & Vitest 5

---

## 🚀 Memulai (Getting Started)

### 1. Prasyarat
- **Node.js:** `>=22.12.0` (disarankan LTS v22 atau v26 — sesuai syarat Vite 8 & Vitest 5)
- **Package Manager:** `npm` (terkunci via `package-lock.json` dan digunakan di GitHub Actions CI)

### 2. Instalasi Dependensi
```bash
npm install
```

### 3. Konfigurasi Environment Variable
Salin file `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```

Sesuaikan variabel pada file `.env` (daftar lengkap tersedia di [`.env.example`](./.env.example)):
```env
# URL API Backend SPP (lokal atau domain produksi)
VITE_API_URL="http://localhost:3003/api"

# Payment Gateway Online (default false / mode maintenance)
VITE_PAYMENT_GATEWAY_ENABLED="false"
VITE_PAYMENT_GATEWAY_PROVIDER="DOKU"

# Info Transfer Manual & WhatsApp Admin Sekolah
VITE_MANUAL_BANK_NAME="BSI (Bank Syariah Indonesia)"
VITE_MANUAL_BANK_SHORT_NAME="BSI"
VITE_MANUAL_BANK_ACCOUNT="..."
VITE_MANUAL_BANK_HOLDER="Yayasan Al-Uswah"
VITE_ADMIN_WHATSAPP_NUMBER="628..."
VITE_ADMIN_WHATSAPP_DISPLAY="+62 8..."
```

### 4. Menjalankan Server Development
```bash
npm run dev
```

Aplikasi akan berjalan di:
👉 **[http://localhost:3001](http://localhost:3001)**

*(Vite dikonfigurasi melakukan proxy request `/api` ke backend lokal di port `3003`.)*

---

## 📜 Skrip yang Tersedia

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan Vite dev server di port `3001` |
| `npm run build` | Menjalankan type-check (`tsc`) dan build production ke folder `dist/` |
| `npm run preview` | Menjalankan preview dari hasil build lokal |
| `npm run lint` | Menjalankan type-check (`tsc --noEmit`) dan linter ESLint (`typescript-eslint` + `react-hooks`) |
| `npm test` | Menjalankan seluruh unit test dengan Vitest (`vitest run`) |
| `npm run test:watch` | Menjalankan Vitest dalam mode watch interaktif |

---

## 📁 Struktur Direktori

```text
frontend/
├── index.html                  # Root HTML template Vite
├── public/                     # Aset statis
├── src/
│   ├── app/                    # Komponen halaman & layout
│   │   ├── (dashboard)/        # Halaman dashboard (terlindungi RouteGuard)
│   │   │   ├── layout.tsx      # Layout sidebar, header & forced password gate
│   │   │   ├── dashboard/      # Statistik utama
│   │   │   ├── students/       # Data siswa & import Excel
│   │   │   ├── payments/       # Entri pembayaran & cetak kuitansi/nota
│   │   │   ├── invoices/       # Tagihan SPP
│   │   │   ├── unpaid/         # Daftar tunggakan
│   │   │   ├── class-recap/    # Rekapitulasi per kelas
│   │   │   ├── spp-tariffs/    # Master tarif (SPP, Fullday, PPDB, Ekskul)
│   │   │   ├── categories/     # Kategori pos buku kas
│   │   │   ├── transactions/   # Buku kas & riwayat transaksi (date pagination)
│   │   │   ├── users/          # Manajemen akun user & reset password
│   │   │   └── activity-logs/  # Log aktivitas
│   │   ├── login/              # Halaman login
│   │   ├── cek-tagihan/        # Halaman cek tagihan publik
│   │   └── globals.css         # Konfigurasi Tailwind v4 & tema
│   ├── components/             # Komponen reusable (ErrorBoundary, RouteGuard, Modals, ThemeToggle)
│   ├── services/               # Layanan komunikasi API per domain (paymentService, studentService)
│   ├── lib/                    # Axios client (api.ts), helper, exporter CSV, receipt printer & unit tests
│   ├── store/                  # Zustand store (useAuthStore.ts)
│   ├── App.tsx                 # Konfigurasi Router (React.lazy + Suspense)
│   └── main.tsx                # Entry point aplikasi (+ ErrorBoundary)
├── eslint.config.mjs           # Konfigurasi ESLint 9
├── vite.config.ts              # Konfigurasi Vite 8 & API Proxy
├── vitest.config.ts            # Konfigurasi Vitest 5
└── vercel.json                 # Konfigurasi routing rewrite untuk deployment Vercel
```

> **Catatan Developer/AI Agent:** Panduan lengkap arsitektur, aturan pengkodean, dan rencana migrasi Nginx VPS merujuk pada [AGENTS.md](./AGENTS.md).

---

## 🌐 Deployment

### Vercel (Saat Ini — Auto-Deploy dari `main`)
Aplikasi dikonfigurasi untuk deployment SPA di Vercel menggunakan [`vercel.json`](./vercel.json) agar client-side routing (React Router) berjalan normal:
```json
{
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```
Konfigurasi proyek di Vercel:
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:** Set `VITE_API_URL`, `VITE_PAYMENT_GATEWAY_ENABLED`, `VITE_PAYMENT_GATEWAY_PROVIDER`, serta variabel `VITE_MANUAL_BANK_*` dan `VITE_ADMIN_WHATSAPP_*` bila ingin menimpa nilai default.

### Rencana Migrasi ke VPS (Nginx)
Build statis di `dist/` sudah disiapkan untuk disajikan oleh Nginx di VPS dengan reverse proxy `/api/` ke backend (lihat contoh konfigurasi HTTPS/proxy di [AGENTS.md](./AGENTS.md)).
