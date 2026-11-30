# nolai.id — UI/UX

Antarmuka **nolai.id — platform pendaftaran & tiket event lari** (*Every Event Starts Here.*), dibangun dengan **React 19 + Vite + TypeScript + Tailwind CSS v4**, tersambung ke backend di `../services` (NestJS).

## Menjalankan

Jalankan backend dulu (`../services`, port 3000 — lihat README di sana), lalu:

```bash
npm install
npm run dev       # http://localhost:5173 — /v1 diteruskan ke backend (vite.config.ts)
npm run build     # hasil produksi di folder dist/
npm run lint      # oxlint
```

Produksi: isi `VITE_API_URL` (mis. `https://api.nolai.id`) sebelum `npm run build`, dan pastikan
`CORS_ORIGINS` + `FRONTEND_URL` di backend menunjuk ke domain frontend. Contoh di `.env.example`.

## Halaman

| Rute | Isi | API |
|---|---|---|
| `/` | Landing + event terbaru | `GET /events` |
| `/event` | Daftar event, cari & filter wilayah | `GET /events`, `GET /regions` |
| `/event/:slug` | Detail event white-label (warna/logo penyelenggara), kategori, harga bertingkat, race pack, **formulir dinamis**, kode promo, **ruang tunggu** | `GET /events/:slug`, `POST …/quote`, `POST …/queue`, `GET …/queue/status`, `POST …/register` |
| `/pesanan`, `/pesanan/:code` | Cek pesanan, status bayar, tombol lanjut bayar, BIB + QR | `GET /orders/:code?email=` |
| `/orders/:code` | Tujuan kembali dari halaman pembayaran (sama dengan di atas) | |
| `/tiket/:code` | E-tiket untuk ditunjukkan saat ambil race pack | `GET /tickets/:code` |
| `/masuk`, `/daftar` | Masuk / buat akun | `POST /auth/login`, `/auth/register` |
| `/app` | Dasbor: statistik, pendaftaran harian, kuota, jersey, **kontrol ruang tunggu**, pendaftar terbaru, ekspor CSV | `/organizer/:id/events/:eventId/stats`, `…/waiting-room`, `…/participants` |
| `/app/event` | Event milik penyelenggara, pilih event aktif | `GET /organizer/:id/events` |
| `/app/peserta` | Cari, filter, halaman, ekspor CSV | `…/participants`, `…/participants.csv` |
| `/app/check-in` | Pengambilan race pack (ketik atau pemindai QR USB) | `POST …/checkin` |
| `/app/pembayaran` | Saldo & buku besar (pembayaran 1 pintu) | `GET /organizer/:id/balance` |
| `/design-system` | Logo, warna, tipografi, komponen | |

## Struktur kode

```
src/lib/api.ts          # fetch + ApiError (code, message, details, retryAfter)
src/lib/types.ts        # bentuk data API
src/lib/session.ts      # token login & pesanan tersimpan (localStorage)
src/lib/useApi.ts       # hook muat data
src/components/registration/   # formulir dinamis, ruang tunggu (useQueue)
src/components/FormFieldInput.tsx  # perender kolom formulir builder
src/components/dashboard/      # tabel peserta, panel ruang tunggu
```

Kode galat yang ditangani khusus saat war tiket: `SOLD_OUT`, `PRICE_CHANGED`, `QUEUE_REQUIRED`,
`QUEUE_PASS_EXPIRED`, `QUEUE_PASS_USED`, `RATE_LIMITED` (tombol menunggu sesuai `Retry-After`).

## Brand

- Logo: `public/logo-nolai.png` (lengkap, latar terang) dan `public/logo-mark.png` (simbol N + tiket).
  Keduanya diambil dari foto profil Instagram @nolai.id (resolusi rendah) — **ganti dengan file
  logo asli (PNG transparan/SVG) dengan nama yang sama** agar tajam.
- Warna dari logo: navy `#0f1d4c`, biru `#1f4fd0`, oranye `#ee7a2f`. Semua token di `src/index.css`.
- Judul memakai gaya miring tebal (utility `display`) mengikuti wordmark.

## Struktur

```
src/
├── index.css            # design token (warna, font, radius, shadow) — ubah di sini
├── data/events.ts       # data contoh event + format rupiah/tanggal
├── router.tsx           # definisi rute (react-router)
├── lib/cn.ts            # helper className (clsx + tailwind-merge)
├── components/
│   ├── Logo.tsx         # Logo (simbol + wordmark) & LogoFull (gambar resmi)
│   ├── EventCard.tsx
│   ├── BibTicket.tsx    # visual e-ticket / nomor BIB
│   └── ui/              # Button, Card, Input, Badge
├── layouts/
│   ├── PublicLayout.tsx # header + footer halaman publik
│   └── AppLayout.tsx    # sidebar + topbar dasbor (responsif)
└── pages/               # Landing, EventList, EventDetail, Login, Dashboard, DesignSystem, …
```

Import memakai alias `@/` → `src/`.

## Catatan

- Semua data masih contoh (`src/data/events.ts`, dasbor); sambungkan ke API di `../services`.
- Login & pembayaran belum terhubung (lihat `TODO` di `Login.tsx` dan `EventDetail.tsx`).
