# MADTPEDIA

MADTPEDIA adalah aplikasi web full-stack untuk mencatat pemesanan top-up game multi-item, memproses stok voucher secara atomik, dan memantau operasional toko lewat dashboard admin.

## Analisis singkat masalah

Toko top-up game yang masih mencatat transaksi secara manual lewat chat atau spreadsheet sering menemui tiga masalah utama:

1. Stok voucher menjadi negatif atau terpotong sebagian ketika dua pesanan multi-item diproses berdekatan untuk produk berstok tipis.
2. Permintaan proses atau refund yang terkirim dua kali (misalnya akibat double-click atau retry jaringan) mengurangi atau mengembalikan stok lebih dari satu kali.
3. Rekap omzet dan jumlah pesanan per status tidak cocok dengan keseluruhan data karena dihitung hanya dari baris yang sedang tampil di tabel.

MADTPEDIA menangani tiga hal tersebut di backend lewat transaksi database atomik (`prisma.$transaction`), conditional update untuk menjaga transisi status, dan agregasi SQL langsung atas seluruh baris yang memenuhi filter lintas halaman pagination.

## Teknologi yang dipakai

| Lapisan | Teknologi |
| :--- | :--- |
| Database | PostgreSQL (Neon atau Docker lokal) |
| ORM | Prisma 6 (`backend/prisma/schema.prisma`) |
| Backend | Node.js (ESM), Express 5, CORS, `node:test` |
| Frontend | Vite 6, React 19, React Router 7, Tailwind CSS 4, Framer Motion, Lucide React, Fetch API |
| Layanan Opsional | `qris-listener` (Node.js standalone listener notifikasi QRIS statis di port `3002`) |

## Alur bisnis dan aturan status

Pesanan memakai lima status: `MENUNGGU` (awal), `DIPROSES`, `SELESAI` (final), `DIBATALKAN` (final), dan `REFUND` (final).

| Status saat ini | Aksi (`PATCH /api/orders/:id/status`) | Status tujuan | Perubahan dalam 1 transaksi DB |
| :--- | :--- | :--- | :--- |
| `MENUNGGU` | `PROSES` | `DIPROSES` | Verifikasi dan kurangi `stok` semua `DetailPesanan` (urut `produkId ASC`), ubah status, catat `LogPesanan`. Jika satu item saja stoknya kurang, seluruh transaksi dibatalkan (rollback). |
| `MENUNGGU` | `BATALKAN` | `DIBATALKAN` | Ubah status menjadi `DIBATALKAN` dan catat `LogPesanan`. Stok tidak berubah. |
| `DIPROSES` | `SELESAI` | `SELESAI` | Ubah status menjadi `SELESAI` dan catat `LogPesanan`. |
| `DIPROSES` | `REFUND` | `REFUND` | Kembalikan `stok` tiap produk sesuai `jumlah`, ubah status menjadi `REFUND`, dan catat `LogPesanan`. |
| `SELESAI`, `DIBATALKAN`, `REFUND` | Tidak ada | - | Semua permintaan ubah status ditolak dengan `409 Conflict`. |

Penghapusan data juga dibatasi di backend untuk menjaga konsistensi relasi:
- `DELETE /api/games/:id` ditolak `409 GAME_HAS_PRODUCTS` jika game masih memiliki produk.
- `DELETE /api/products/:id` ditolak `409 PRODUCT_IN_ORDERS` jika produk pernah masuk ke `DetailPesanan`.
- `DELETE /api/orders/:id` hanya diizinkan pada status `MENUNGGU` dan `DIBATALKAN`. Status lain ditolak `409 ORDER_NOT_DELETABLE`.

## Desain database (ERD)

Skema Prisma menggunakan lima tabel dengan relasi induk-detail (`Pesanan` ke `DetailPesanan`), relasi many-to-many (`Pesanan` dan `ProdukTopUp` melalui `DetailPesanan` dengan constraint unik `(pesananId, produkId)`), serta log audit (`LogPesanan`). Semua nominal Rupiah disimpan sebagai `Int`.

```mermaid
erDiagram
    Game ||--o{ ProdukTopUp : memiliki
    Pesanan ||--|{ DetailPesanan : memuat
    ProdukTopUp ||--o{ DetailPesanan : dipesan_pada
    Pesanan ||--o{ LogPesanan : mencatat

    Game {
        int id PK
        string nama UK
        string slug UK
        string kode
        string deskripsi
        boolean aktif
        datetime createdAt
        datetime updatedAt
    }

    ProdukTopUp {
        int id PK
        int gameId FK
        string nama
        int harga
        int stok
        boolean aktif
        datetime createdAt
        datetime updatedAt
    }

    Pesanan {
        int id PK
        string kodePesanan UK
        string namaPembeli
        string kontakPembeli
        enum metodeBayar
        enum status
        int totalHarga
        string catatan
        datetime createdAt
        datetime updatedAt
    }

    DetailPesanan {
        int id PK
        int pesananId FK
        int produkId FK
        string gameUserId
        string gameZoneId
        int jumlah
        int hargaSatuan
        int subtotal
    }

    LogPesanan {
        int id PK
        int pesananId FK
        enum statusSebelum
        enum statusSesudah
        string aksi
        string keterangan
        datetime createdAt
    }
```

## Struktur repositori

```text
final-project-pemweb/
├── assets/                 # Aset logo MADTPEDIA, ikon/banner game, orbit hero, dan font
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── src/
│   │   ├── lib/            # prisma.js, errors.js
│   │   ├── routes/         # options.js, games.js, products.js, orders.js, dashboard.js
│   │   ├── services/       # orderTransaction.js, orderQuery.js
│   │   ├── app.js
│   │   └── server.js
│   └── tests/              # health, seed, catalog, orderQuery, orderTransaction, scenarios
├── docs/
│   └── screenshots/        # Tangkapan layar tampilan aplikasi MADTPEDIA (Pembeli & Admin)
├── frontend/
│   ├── src/
│   │   ├── components/     # Shell.jsx, ui.jsx, admin/ConfirmModal.jsx, admin/DarioDecor.jsx
│   │   ├── lib/            # core.js (Fetch API terpusat, format, hooks, QRIS & cetak PDF)
│   │   ├── pages/          # StorefrontPage, GameTopupPage, OrderDetailPage, AdminDashboardPage, AdminOrdersPage, AdminCatalogPage
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   └── vite.config.js      # Proxy /api -> http://localhost:3001
├── qris-listener/          # Layanan opsional penerima webhook QRIS statis (server.js, android-app/)
└── README.md
```

## Ringkasan kontrak API

Semua respons sukses memakai format `{ data, meta? }` dan semua error memakai format `{ error: { code, message, details? } }`.

| Method & Endpoint | Fungsi |
| :--- | :--- |
| `GET /api/health` | Cek status server API. |
| `GET /api/options` | Opsi dropdown `games` (termasuk flag `aktif`), `statuses`, dan `paymentMethods`. |
| `GET /api/games`, `POST`, `PUT /:id`, `DELETE /:id` | CRUD katalog game (filter `search`, `aktif`; proteksi `409` saat hapus). |
| `GET /api/products`, `POST`, `PUT /:id`, `DELETE /:id` | CRUD paket produk top-up (filter `gameId`, `aktif`, `onlyInStock`, `search`; proteksi `409`). |
| `GET /api/orders` | Daftar pesanan dengan `search`, `status`, `gameId`, `sortBy`, `sortOrder`, `page`, dan `limit`. |
| `GET /api/orders/:id` | Detail pesanan (menerima numeric ID atau `kodePesanan`), `items`, `logs`, dan `allowedActions`. |
| `POST /api/orders` | Buat pesanan multi-item baru dalam 1 transaksi DB. |
| `PATCH /api/orders/:id/status` | Jalankan transisi status atomik (`PROSES`, `BATALKAN`, `SELESAI`, `REFUND`). |
| `DELETE /api/orders/:id` | Hapus pesanan berstatus `MENUNGGU` atau `DIBATALKAN`. |
| `GET /api/dashboard/summary` | Agregasi lintas halaman (`totals`, `byStatus`, `byGame`, `lowStockProducts`) dengan filter `search`, `status`, dan `gameId`. |

## Cara menjalankan di lokal

### Prasyarat

- Node.js v20+ (direkomendasikan v24/v26 agar `node --test` dan `fetch` bawaan berjalan langsung)
- Database PostgreSQL aktif (Neon atau container Docker lokal)

### 1. Konfigurasi dan jalankan backend

```bash
cd backend
npm install
```

Salin `backend/.env.example` menjadi `backend/.env`, lalu isi `DATABASE_URL` dengan connection string PostgreSQL (Neon atau lokal):

```env
PORT=3001
DATABASE_URL="postgresql://USER:PASSWORD@HOST/neondb?sslmode=require"
```

Jalankan generate client Prisma, migrasi database, isi data seed (4 game, 12 produk, 15 pesanan pada semua 5 status), lalu jalankan server:

```bash
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Backend berjalan di `http://localhost:3001`.

### 2. Jalankan frontend

Buka terminal baru di root repositori:

```bash
cd frontend
npm install
npm run dev
```

Frontend berjalan di `http://localhost:5173`. Vite sudah meneruskan seluruh permintaan `/api/*` ke `http://localhost:3001` melalui konfigurasi proxy di `frontend/vite.config.js`.

### 3. Jalankan QRIS Listener (opsional)

Jika ingin mendemokan verifikasi otomatis notifikasi QRIS statis dan deteksi nominal tidak sesuai, buka terminal baru:

```bash
cd qris-listener
node server.js
```

Monitor listener berjalan di `http://localhost:3002` (panduan lengkap tersedia di `qris-listener/PANDUAN-DEMO-QRIS.md`).

Rute utama aplikasi:
- `/` : Beranda etalase MADTPEDIA (pencarian instan, promo Winter Sale, filter genre, katalog game, lacak tiket pesanan)
- `/topup/:slug` : Halaman top-up per game dengan keranjang multi-item lintas game, validasi input akun/WhatsApp, dan checkout
- `/orders/:id` : Detail pesanan (mode pembeli `?mode=buyer` dengan QRIS & cetak PDF invoice; mode admin dengan tombol aksi sesuai `allowedActions` & timeline `LogPesanan`)
- `/admin` : Dashboard monitoring dengan auto-refresh 10 detik dan agregasi 5 status lintas halaman
- `/admin/orders` : Daftar pesanan admin (search, filter, sort, pagination, hapus)
- `/admin/catalog` : Manajemen CRUD game dan produk top-up

## Bukti 3 skenario pengujian wajib

Seluruh skenario uji otomatis tersedia di `backend/tests/scenarios.test.js` dan dapat dijalankan dengan perintah:

```bash
cd backend
npm test
```

Hasil eksekusi terakhir (`14/14` uji lulus, `0` gagal):

```text
✔ GET /api/options returns games (including aktif flag), 5 statuses, and 3 payment methods
✔ CRUD /api/games validates input, generates slug, rejects duplicate & delete with products (409)
✔ CRUD /api/products filters correctly, validates harga/stok, and protects ordered product (409)
✔ GET /api/health returns 200 and standard data envelope
✔ unknown route returns 404 standard error envelope
✔ GET /api/orders supports search (kodePesanan, namaPembeli, gameUserId), filters, sorting, and pagination
✔ GET /api/orders/:id supports numeric ID and kodePesanan lookup with allowedActions
✔ POST /api/orders rejects invalid payloads, duplicates, inactive product, and excess qty
✔ positive flow + rollback when second order hits insufficient stock
✔ concurrent double PROSES only deducts stock once and SELESAI locks final state
✔ Skenario 1 (Positive Case): order multi-item -> PROSES -> SELESAI tersimpan & stok berkurang
✔ Skenario 2 (Negative Case & Idempotency): rollback penuh saat stok kurang, tolak proses ulang, & refund pulihkan stok
✔ Skenario 3 (Dashboard Lintas Halaman): rekap dashboard cocok 100% dengan semua halaman pagination & filter
✔ seeded database satisfies brief minimums and data integrity
ℹ tests 14 | pass 14 | fail 0
```

Rincian skenario dan panduan verifikasi melalui UI:

### Skenario 1: Alur berhasil (positive case)

- **Uji otomatis:** `Skenario 1 (Positive Case)` di `backend/tests/scenarios.test.js`.
- **Verifikasi UI:**
  1. Buka `/`, pilih game ke `/topup/:slug`, lalu tambahkan minimal dua paket dari game berbeda ke keranjang memakai tombol **Tambah ke Keranjang** (contoh: 2x Weekly Diamond Pass Mobile Legends dan 1x 1000 VP Valorant) beserta `gameUserId`.
  2. Lakukan checkout. Browser berpindah ke `/orders/:id?mode=buyer` dengan status `MENUNGGU` dan 1 entri log `BUAT_PESANAN`.
  3. Buka detail pesanan di sisi admin (`/orders/:id`) lalu klik **Proses Pesanan**. Status berubah ke `DIPROSES`, stok kedua produk berkurang sesuai jumlah pesanan, dan log `PROSES` tercatat.
  4. Klik **Tandai Selesai**. Status menjadi `SELESAI`, tombol aksi terkunci (`allowedActions: []`), dan omzet selesai di `/admin` bertambah.

### Skenario 2: Negative case rollback stok, idempotency, dan refund

- **Uji otomatis:** `Skenario 2 (Negative Case & Idempotency)` di `backend/tests/scenarios.test.js` dan pengujian paralel di `backend/tests/orderTransaction.test.js`.
- **Verifikasi UI (siap langsung pakai data seed):**
  1. Pada data seed awal, produk `514 Diamonds` berstok `1`. Pesanan `TOP-20261205-0009` dan `TOP-20261205-0010` sama-sama berstatus `MENUNGGU` dan meminta 1x `514 Diamonds` plus 1 produk lain.
  2. Buka `/admin/orders`, masuk ke detail `TOP-20261205-0009`, lalu klik **Proses Pesanan**. Pesanan berhasil menjadi `DIPROSES` dan stok `514 Diamonds` turun menjadi `0`.
  3. Buka detail `TOP-20261205-0010` lalu klik **Proses Pesanan**. API mengembalikan `409 INSUFFICIENT_STOCK`, banner error menampilkan nama produk serta sisa stok `0`, status pesanan tetap `MENUNGGU`, dan stok produk kedua (`475 VP`) tidak ikut berkurang (rollback penuh).
  4. Kembali ke `TOP-20261205-0009` (`DIPROSES`), klik **Refund & Pulihkan Stok**. Status berubah menjadi `REFUND` dan stok `514 Diamonds` serta `Weekly Diamond Pass` kembali seperti semula.

### Skenario 3: Konsistensi dashboard lintas halaman pagination

- **Uji otomatis:** `Skenario 3 (Dashboard Lintas Halaman)` di `backend/tests/scenarios.test.js`.
- **Verifikasi UI:**
  1. Buka `/admin/orders` dengan data seed (15 pesanan, default 10 baris per halaman sehingga terbentuk 2 halaman pagination).
  2. Cek total pesanan dan jumlah nominal di halaman 1 (`1-10`) dan halaman 2 (`11-15`), atau atur limit ke `5 / hal` agar terbentuk 3 halaman.
  3. Klik tombol **Bandingkan di Dashboard** (membawa parameter filter yang sama ke `/admin`).
  4. Pastikan kartu **Total Nilai Filter** (`15 order`, `Rp 2.247.000` pada seed awal) dan rekap **5 Status Lintas Halaman** (termasuk `SELESAI` sebesar `Rp 705.000`) menghitung seluruh 15 pesanan lintas halaman, bukan hanya 10 pesanan di halaman pertama. Terapkan filter game (misalnya Mobile Legends) lalu verifikasi lagi kecocokan jumlah pesanan antara `/admin` dan `/admin/orders`.

## Tangkapan layar aplikasi

### Beranda Etalase Pembeli (`/`)

![Beranda Etalase MADTPEDIA](docs/screenshots/storefront-home.png)

### Halaman Top-Up & Keranjang Multi-Game (`/topup/:slug`)

![Halaman Top-Up MADTPEDIA](docs/screenshots/storefront-topup.png)

### Invoice & Pembayaran Pembeli (`/orders/:id?mode=buyer`)

![Invoice Pembeli MADTPEDIA](docs/screenshots/order-detail-buyer.png)

### Detail Pesanan Admin, Stok & Log Status (`/orders/:id`)

![Detail Pesanan Admin MADTPEDIA](docs/screenshots/order-detail-admin.png)

### Dashboard Monitoring 5 Status (`/admin`)

![Dashboard Monitoring MADTPEDIA](docs/screenshots/admin-dashboard.png)

### Daftar Pesanan Admin & Pagination (`/admin/orders`)

![Daftar Pesanan Admin MADTPEDIA](docs/screenshots/admin-orders.png)

### Manajemen Katalog Game & Produk (`/admin/catalog`)

![Manajemen Katalog MADTPEDIA](docs/screenshots/admin-catalog.png)

## Pembagian kontribusi anggota

| Anggota | Peran | Lingkup pekerjaan utama | Modul / file |
| :--- | :--- | :--- | :--- |
| Anggota 1 — Rheza Pramudita Adi Putra | Database & Backend Transaksi | Skema 5 tabel Prisma, migrasi, data seed (4 game, 12 produk, 15 pesanan), transaksi atomik buat/ubah/hapus pesanan, 3 aturan bisnis & rollback. | `backend/prisma/*`, `backend/src/services/orderTransaction.js`, `backend/src/lib/*`, `backend/tests/orderTransaction.test.js` |
| Anggota 2 — Nayarfa Syamahira Dyananta | Backend Katalog, Query, Dashboard & Test | Endpoint `/api/options`, CRUD `/api/games` & `/api/products` dengan proteksi `409`, query list/detail pesanan, agregasi `/api/dashboard/summary`, dan uji integrasi 3 skenario. | `backend/src/services/orderQuery.js`, `backend/src/routes/*`, `backend/tests/catalog.test.js`, `orderQuery.test.js`, `scenarios.test.js` |
| Anggota 3 — Azfaro Zid Ilmi | UI Lead & Frontend Sisi Toko | Setup frontend & Fetch API terpusat, komponen UI bersama, Beranda Etalase (`/`), halaman Top-Up multi-item lintas game (`/topup/:slug`), Detail Pesanan (`/orders/:id`) mode pembeli (QRIS, PDF invoice) & admin, serta layanan opsional `qris-listener`. | `frontend/src/App.jsx`, `index.css`, `lib/core.js`, `components/Shell.jsx`, `components/ui.jsx`, `pages/StorefrontPage.jsx`, `GameTopupPage.jsx`, `OrderDetailPage.jsx`, `qris-listener/*` |
| Anggota 4 — Achmad Rifqi Aqila | Frontend Sisi Admin & Dokumentasi | Halaman Dashboard (`/admin`) dengan auto-refresh 10 detik, visualisasi 5 status & per game lintas halaman, Daftar Pesanan (`/admin/orders`), Katalog CRUD (`/admin/catalog`), serta dokumentasi `README.md`. | `frontend/src/pages/AdminDashboardPage.jsx`, `AdminOrdersPage.jsx`, `AdminCatalogPage.jsx`, `components/admin/*`, `README.md` |
