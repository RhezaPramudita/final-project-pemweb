# Panduan Demo Pembayaran QRIS Statis (Khusus Presentasi Wi-Fi / Hotspot)

Folder `qris-listener/` ini **100% terpisah** dari `backend/` (Anggota 1 & 2) dan `Admin*.jsx` (Anggota 4). Tidak ada 1 baris pun kode teman yang diubah.

---

## 1. Persiapan Jaringan Saat Presentasi (Paling Anti-Gagal)

1. **Nyalakan Hotspot dari HP Android-mu** (yang terpasang GoPay Merchant untuk QRIS `AZFAR TAMBAL BAN`).
2. Sambungkan **Laptop** (dan HP ke-2 jika pakai HP terpisah untuk scan) ke Hotspot tersebut.
   *(Hotspot HP lebih stabil daripada Wi-Fi kampus karena tidak ada blokir Client/AP Isolation).*

---

## 2. Jalankan 3 Server di Laptop

1. **Backend (Anggota 1 & 2):**
   ```powershell
   cd backend
   npm run dev
   ```
2. **Frontend (Anggota 3):**
   ```powershell
   cd frontend
   npm run dev
   ```
3. **QRIS Listener Standalone (Anggota 3):**
   ```powershell
   node qris-listener/server.js
   ```
   Setelah dijalankan, di terminal akan otomatis muncul alamat Webhook IP laptop, contohnya:
   - Monitor UI: `http://localhost:3002`
   - Webhook HP: `http://<IP-LAPTOP>:3002/webhook/qris`
   - Secret Key: `MADTPEDIA-QRIS-2026`

---

## 3. Hubungkan HP Android Penerima Notif QRIS

Kamu punya **2 cara** (pilih yang paling nyaman):

### Cara Cepat (2 Menit — MacroDroid di Android)
1. Install **MacroDroid** (gratis di Play Store) di HP yang terpasang GoPay Merchant.
2. Buat Macro baru:
   - **Trigger:** `Device Events` → `Notification` → `Notification Received` → pilih aplikasi **GoPay Merchant** (atau GoBiz / GoPay).
   - **Action:** `Web Interactions` → `HTTP Request`:
     - Method: `POST`
     - URL: `http://<IP-LAPTOP>:3002/webhook/qris`
     - Content Type: `application/json`
     - Body:
       ```json
       {
         "secret": "MADTPEDIA-QRIS-2026",
         "app": "GoPay Merchant",
         "title": "[not_title]",
         "text": "[notification]"
       }
       ```
3. Simpan Macro & aktifkan izin Notification Access untuk MacroDroid.

### Cara 100% Kode Sendiri (Tanpa MacroDroid)
- Gunakan file [QrisNotificationListener.kt](./android-app/QrisNotificationListener.kt) di Android Studio, ganti `WEBHOOK_URL` ke IP laptop, lalu install APK ke HP Android-mu dan aktifkan *Notification Access*.

---

## 4. Alur Demo Live di Depan Dosen

1. Buka website di laptop/proyektor (`http://localhost:5173`) atau HP (`http://<IP-LAPTOP>:5173`).
2. Pilih game → isi User ID → pilih nominal → klik **Pesan Sekarang!** → muncul pop-up **Buat Pesanan** → klik **Pesan Sekarang!**.
3. Halaman Invoice menampilkan **QRIS Statis Asli `AZFAR TAMBAL BAN`** (atau klik tab **QR Nominal Otomatis** jika ingin nominal langsung terisi di app e-wallet!).
4. Scan & bayar beneran sesuai nominal pesanan.
5. Begitu notif uang masuk muncul di HP-mu → dikirim ke `qris-listener` → dalam **≤ 3 detik**, halaman invoice di layar proyektor **otomatis berubah jadi `Pembayaran Diterima & Selesai!`**

> **Backup Saat Demo:** Buka `http://localhost:3002` di tab terpisah. Di sana tampil daftar pesanan `MENUNGGU`, log notifikasi real-time, dan tombol **Simulasi Uang Masuk** untuk mengetes/memverifikasi jalur webhook kapan saja!
