# Absensi Digital SMA Trinitas Bandung — Demo GitHub Pages

**Demo online:** <https://wjpjp.github.io/absensi-trinitas-prot/>

Demo statis (tanpa server) dari aplikasi absensi sekolah berbasis GPS SMA Trinitas Bandung.
Seluruh tampilan, alur login, absensi GPS, rekap, koreksi manual, notifikasi, laporan, dan
panel admin berjalan di browser. Data disimpan di `localStorage`, jadi tidak butuh database,
backend, atau proses build.

> **Ini hanya demo.** Password disimpan apa adanya di browser, GPS hanya disimulasikan,
> dan data tidak dibagikan antar perangkat. Jangan dipakai untuk absensi sungguhan.
> Untuk versi server yang validasi GPS-nya nyata, lihat folder `absensi-trinitas` /
> repo versi Node.js + SQLite.

---

## 1. Cara mengunggah ke GitHub

### Opsi A — lewat browser (tanpa Git)

1. Buat repository baru di GitHub, misalnya `absensi-trinitas`.
2. Buka repo → **Add file → Upload files**.
3. Seret **isi** folder `absensi-trinitas-pages` (bukan foldernya) ke area unggah:
   `index.html`, `manifest.webmanifest`, `favicon.svg`, folder `assets`, `.nojekyll`,
   `.github`, dan `README.md`.
4. Klik **Commit changes**.

> Folder `.github` dan file `.nojekyll` diawali titik, jadi mungkin tersembunyi.
> Aktifkan tampilan file tersembunyi di Explorer/Finder agar ikut terunggah.

### Opsi B — lewat Git CLI

```bash
cd absensi-trinitas-pages
git init
git add .
git commit -m "Demo Absensi Digital SMA Trinitas"
git branch -M main
git remote add origin https://github.com/USERNAME/absensi-trinitas.git
git push -u origin main
```

Ganti `USERNAME` dengan username GitHub kamu.

---

## 2. Mengaktifkan GitHub Pages

### Cara termudah (tanpa workflow)

1. Buka repo → **Settings → Pages**.
2. Bagian **Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` dan folder `/ (root)`
3. Klik **Save**.
4. Tunggu 1–2 menit. Situs tersedia di:

```text
https://USERNAME.github.io/absensi-trinitas/
```

### Cara otomatis (workflow sudah disertakan)

Repo ini sudah memuat `.github/workflows/deploy-pages.yml` yang mengunggah seluruh
folder sebagai artifact Pages setiap kali `main` diperbarui.

1. Buka **Settings → Pages**.
2. **Source:** pilih `GitHub Actions`.
3. Push ke `main`. Workflow **Deploy static demo to GitHub Pages** akan berjalan.
4. Lihat progres di tab **Actions**.

> Pilih salah satu cara saja. Jika memakai workflow, jangan set source ke branch,
> dan sebaliknya.

### Catatan URL

Karena ini *project site*, alamatnya berbentuk `https://USERNAME.github.io/NAMA-REPO/`.
Semua path di demo ini sudah relatif (`./assets/...`) dan navigasi memakai hash
(`#/app/absen`), jadi aman di subfolder repo. Jangan membuka `index.html` langsung
lewat `file://`; gunakan server statis atau GitHub Pages.

---

## 3. Akun demo

| Peran | Email | Password |
| --- | --- | --- |
| Administrator | `admin@demo.local` | `Admin#12345` |
| Siswa (Lionel, XII-4) | `lionel@student.trinitas.sch.id` | `Siswa#12345` |
| Orang tua Lionel | `ortu.lionel@email.com` | `Ortu#12345` |
| Wali kelas XII-4 | `wali.xii4@trinitas.sch.id` | `Staf#12345` |
| Guru | `guru@trinitas.sch.id` | `Staf#12345` |
| Guru BK | `bk@trinitas.sch.id` | `Staf#12345` |

Kode pendaftaran staf untuk membuat akun guru/wali/BK: **`DEMO-STAF-2026`**.
Pendaftaran admin tidak tersedia dari halaman publik; gunakan akun admin demo.

Data awal sengaja hanya berisi **satu siswa** (Lionel, NIS 261001), satu orang tua,
tiga staf (wali XII-4, guru, BK), dan satu admin. Tidak ada siswa fiktif tambahan untuk
memenuhi tabel — semua daftar dan rekap mencerminkan satu siswa tersebut.

Absensi hari ini sengaja dikosongkan agar alur GPS check-in dan pengajuan Izin/Sakit bisa
langsung dicoba. Riwayat Lionel hanya berisi beberapa hari terakhir dengan status
**Hadir, Terlambat, Izin, dan Sakit** (tanpa Alpa) sebagai contoh rekap, pembinaan, dan
laporan. Jam masuk sekolah diatur pukul **06:45**.

---

## 4. Mencoba absensi GPS

Demo tidak bisa membaca GPS asli lewat server, tetapi **validasi radius tetap dijalankan
di browser** memakai koordinat yang dikirim halaman Absen. Ada dua cara:

### A. Lewat DevTools (Chrome/Edge)

1. Login sebagai siswa.
2. Buka **DevTools → ⋮ → More tools → Sensors**.
3. Pada **Location**, pilih **Custom location** dan isi:
   - Latitude: `-6.9171146`
   - Longitude: `107.5916152`
4. Buka menu **Absen**, tekan tombol absen. Status akan tercatat **Hadir** atau
   **Terlambat** tergantung jam perangkat.
5. Untuk menguji penolakan, ubah koordinat jauh dari sekolah (mis. `-6.95`, `107.65`),
   lalu absen lagi — permintaan akan ditolak dengan pesan di luar radius.

### C. Alur Izin/Sakit saat di luar area

Saat siswa terdeteksi di luar radius (atau GPS tidak tersedia), halaman Absen menampilkan
panel **“Tidak bisa absen di sekolah?”** dengan tombol **Ajukan Izin** dan **Ajukan Sakit**.

1. Siswa memilih jenis pengajuan, mengisi alasan (minimal 5 karakter), lalu mengirim.
   Koordinat, jarak, dan akurasi GPS yang terdeteksi ikut dicatat untuk verifikasi staf.
2. Pengajuan berstatus **menunggu konfirmasi**. Wali kelas XII-4 dan guru BK menerima
   notifikasi di aplikasi.
3. Login sebagai wali kelas atau BK, buka menu **Konfirmasi**. Setiap pengajuan memiliki
   tombol **WA siswa** dan **WA orang tua** yang membuka WhatsApp (wa.me) dengan pesan
   yang sudah terisi. Hubungi mereka terlebih dahulu.
4. Tekan **Konfirmasi** untuk mencatat status Izin/Sakit, atau **Tolak** dengan alasan wajib.
   Kedua keputusan mengirim notifikasi ke siswa dan orang tua.
5. Siswa dan orang tua melihat status pengajuan (menunggu/ditolak/dikonfirmasi) di dasbor
   dan halaman Absen. Pengajuan yang ditolak tidak membuat catatan absensi, sehingga siswa
   masih dapat mencoba absensi GPS atau mengajukan ulang.

### D. Jika absensi tercatat “Hadir” padahal di rumah

Demo ini menampilkan koordinat perangkat dan menolak akurasi **0 m** karena biasanya
berasal dari lokasi simulasi. Bila kamu pernah mengikuti panduan DevTools di atas,
matikan **Custom location/Sensors** lalu muat ulang halaman. Pastikan juga:

1. Kamu memakai data demo versi terbaru. Kunci data sekarang `...-demo-data-v3`; data lama
   `...-demo-data-v1` (24 siswa contoh dengan absensi hari ini) dan `...-demo-data-v2`
   otomatis dihapus.
2. Tombol **Reset data** sudah ditekan, sehingga daftar hanya berisi **satu siswa** dan
   absensi hari ini kosong.
3. Koordinat di panel “Koordinat dari perangkat” bukan titik sekolah. Jika koordinat
   menunjuk ke sekolah padahal kamu di rumah, berarti browser masih memakai lokasi simulasi
   atau lokasi perkiraan Wi-Fi yang meleset.

Demo statis tetap **tidak bisa menjamin** keaslian GPS: lokasi browser dapat diubah lewat
DevTools. Validasi yang tidak bisa dipalsukan dari browser hanya tersedia di versi server.

### B. Lewat izin lokasi browser

Jika kamu membuka demo di ponsel atau laptop dengan HTTPS, browser akan meminta izin
lokasi. Saat berada di luar sekolah, absen akan ditolak. Untuk lolos, kamu harus berada
di dalam radius 150 m dari titik sekolah default.

---

## 5. Fungsi yang sama dengan versi server

- Login, logout, registrasi siswa/orang tua/guru/wali/BK dengan kode staf.
- Absensi GPS dengan pengecekan radius, akurasi maksimum, dan status Hadir/Terlambat.
- Pencegahan absen ganda di hari yang sama.
- Riwayat absensi siswa dan orang tua (per rentang tanggal + ringkasan).
- Papan kehadiran publik terbatas: nama, kelas, jam, status.
- Dasbor per peran, grafik tren, dan rincian per kelas.
- Rekap harian dan rentang tanggal, filter kelas/pencarian, ekspor CSV.
- Koreksi manual **Hadir/Terlambat** oleh admin/wali kelas dengan jam + alasan wajib.
- Penandaan Izin/Sakit/Alpa oleh guru, wali, BK, atau admin.
- Pengajuan **Izin/Sakit** oleh siswa di luar area, dengan antrean konfirmasi wali/BK,
  tombol WhatsApp ke siswa/orang tua, serta notifikasi hasil konfirmasi/penolakan.
- Pembinaan (daftar siswa sering terlambat/alpa).
- Notifikasi dalam aplikasi, penanda belum dibaca, dan penandaan sudah dibaca.
- Manajemen pengguna: tambah, ubah, aktif/nonaktif, reset password, impor CSV.
- Pengaturan sekolah: nama, alamat, koordinat, radius, jam masuk, akurasi maksimum.
- Audit log aktivitas dan unduhan backup JSON.
- Mode gelap/terang dan PWA manifest.

## 6. Batasan demo statis

| Aspek | Versi server | Demo GitHub Pages |
| --- | --- | --- |
| Validasi GPS | Di server, tidak bisa dipalsukan dari browser | Di browser, bisa diubah lewat DevTools |
| Penyimpanan | SQLite di server | `localStorage` browser |
| Berbagi data | Semua perangkat melihat data yang sama | Hanya perangkat/browser yang sama |
| Keamanan | Password di-hash (bcrypt), JWT httpOnly | Password plaintext di localStorage |
| Sesi | Cookie httpOnly + token | ID sesi di localStorage |
| Rate limit | Ada di server | Tidak ada |
| Notifikasi real-time | SSE dari server | Event tiruan di tab yang sama |
| Backup | File database SQLite | JSON isi localStorage |
| Kehilangan data | Persisten di server | Hilang jika cache/situs dibersihkan |

Tombol **Reset data** di pojok kiri bawah mengembalikan seluruh data demo ke kondisi awal
dan menghapus akun/perubahan yang kamu buat.

Karena demo berjalan sepenuhnya di browser:

- Tombol WhatsApp hanya **membuka aplikasi WhatsApp/wa.me** dengan pesan siap kirim;
  demo tidak benar-benar mengirim pesan dan tidak menerima balasan.
- Notifikasi “wali/BK menerima pengajuan” hanya terlihat di browser yang sama. Demo tidak
  memiliki push notification, email, atau server yang menghubungkan perangkat berbeda.
- Status konfirmasi dapat diubah lewat DevTools. Untuk alur yang aman dan lintas perangkat,
  gunakan versi server Node.js + SQLite.

---

## 7. Struktur folder

```text
absensi-trinitas-pages/
├─ index.html                  # shell aplikasi + pemuatan demo-api.js
├─ manifest.webmanifest        # manifest PWA (path relatif)
├─ favicon.svg
├─ .nojekyll                   # agar GitHub Pages tidak memproses Jekyll
├─ .github/workflows/deploy-pages.yml
└─ assets/
   ├─ css/                     # base, components, layout, pages
   ├─ img/                     # ikon PWA & aset gambar
   └─ js/
      ├─ demo-api.js           # backend simulasi (localStorage)
      ├─ app.js                # router & boot
      ├─ api.js, state.js, ui.js, charts.js, layout.js, theme.js
      └─ pages/                # beranda, auth, dasbor, absen, riwayat, rekap, admin, dll.
```

---

## 8. Menjalankan secara lokal

Karena memakai ES module, buka lewat server statis, bukan `file://`:

```bash
# Python
python -m http.server 5500

# atau Node.js
npx serve .
```

Lalu buka `http://localhost:5500/`.

---

## 9. Lisensi & kredit

Dibuat untuk kebutuhan demonstrasi SMA Trinitas Bandung. Nama, NIS, dan data siswa di
dalam demo bersifat fiktif.
