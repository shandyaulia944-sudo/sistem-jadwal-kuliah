# TASKS.md — Papan Kanban

> Kerjakan **berurutan**, satu task per sesi AI. Sebelum mulai, AI wajib membaca
> `REQUIREMENTS.md`, `ARCHITECTURE.md`, dan `RULES.md`.
> Pindahkan task antar kolom dengan mengubah checkbox dan menyalin ke bagian yang sesuai.

**Legenda:** 🤖 = boleh banyak dibantu AI (bagian 70%) · 🧠 = bagian 30%, tinjau dan putuskan sendiri

---

## 🔄 Doing

_(kosong — isi dengan task yang sedang dikerjakan)_

---

## 📋 To Do

### Fase 0 — Persiapan
- [ ] **T-01 🤖 Inisialisasi repositori**
  - Buat struktur folder (`client/`, `server/`, 4 file MD di root), `.gitignore`, README awal.
  - Buat `prompt.txt` kosong di root (isi header singkat). Pastikan **tidak** ada di `.gitignore`.
  - *Selesai jika:* repo bisa di-clone, struktur sesuai `ARCHITECTURE.md` bagian 2, dan `prompt.txt` ada.
- [ ] **T-02 🤖 Setup server Express**
  - Express, `dotenv`, `pg`, struktur `routes/controllers/services/models/middlewares/utils`, `.env.example`.
  - Endpoint `GET /api/health`.
  - *Selesai jika:* server jalan dan `/api/health` mengembalikan 200.

### Fase 1 — Database
- [ ] **T-03 🧠 Skema database**
  - Buat `server/db/schema.sql` persis sesuai `ARCHITECTURE.md` bagian 3 (termasuk `CHECK`, `UNIQUE`, partial unique index).
  - *Selesai jika:* skema bisa dijalankan di PostgreSQL tanpa error; menyisipkan `kuota_terpakai > kuota_maks` langsung ke DB ditolak.
- [ ] **T-04 🤖 Seed data**
  - `server/db/seed.sql`: 1 Kaprodi, ≥ 10 mahasiswa, ≥ 4 dosen. Dosen A kuota **4/5**; Dosen B kuota **0/5**.
  - Dosen A: 4 baris `pengajuan` berstatus `DISETUJUI` + 4 baris `bimbingan` yang konsisten (`bimbingan.pengajuan_id` wajib terisi, `kuota_terpakai` = 4); ditambah 3 baris `pengajuan` berstatus `DIAJUKAN` ke Dosen A dari 3 mahasiswa lain (bahan AC-01).
  - Sediakan skrip `npm run db:reset` (drop → schema → seed).
  - *Selesai jika:* `db:reset` bisa dijalankan berulang dengan hasil sama.

### Fase 2 — Backend inti
- [ ] **T-05 🤖 Utilitas error dan middleware dasar**
  - `AppError`, `errorHandler`, middleware validasi, format respons seragam (`ARCHITECTURE.md` bagian 4).
  - *Selesai jika:* error bisnis menghasilkan JSON `{ error: { code, message } }`.
- [ ] **T-06 🧠 Autentikasi dan otorisasi**
  - `POST /auth/login`, `GET /auth/me`, bcrypt, JWT, middleware `requireAuth` dan `requireRole`.
  - *Selesai jika:* AC-09 lulus (mahasiswa memanggil endpoint Kaprodi → 403).
- [ ] **T-07 🤖 Endpoint dosen**
  - `GET /dosen` (dengan `sisa_kuota`).
  - *Selesai jika:* daftar dosen tampil dengan sisa kuota yang benar.
- [ ] **T-08 🤖 Pengajuan sisi mahasiswa**
  - `POST /pengajuan`, `GET /pengajuan/saya`, `POST /pengajuan/:id/batal`.
  - Terapkan BR-04 dan BR-05 (AC-05, AC-06).
  - *Selesai jika:* AC-05 dan AC-06 lulus.
- [ ] **T-09 🤖 Pengajuan sisi Kaprodi (baca)**
  - `GET /pengajuan` dengan filter `status` dan `dosen_id`.
  - *Selesai jika:* filter bekerja dan hanya Kaprodi yang bisa mengakses.

### Fase 3 — The 30% Hard Problem
- [ ] **T-10 🧠 Service alokasi atomik `setujuiPengajuan`**
  - Implementasi sesuai `ARCHITECTURE.md` bagian 5 (conditional UPDATE, transaksi, rollback, audit, `client.release()` di `finally`).
  - Endpoint `POST /pengajuan/:id/setujui`.
  - *Selesai jika:* alur normal berhasil; kuota bertambah 1; data `bimbingan` terbentuk.
- [ ] **T-11 🧠 Tolak pengajuan**
  - `POST /pengajuan/:id/tolak` dengan `alasan_penolakan`; idempotent (BR-07); audit log.
  - *Selesai jika:* menolak pengajuan yang sudah final menghasilkan `PENGAJUAN_SUDAH_DIPROSES`.
- [ ] **T-12 🧠 Ubah kuota dosen**
  - `PATCH /dosen/:id/kuota` dengan conditional UPDATE; audit log.
  - *Selesai jika:* AC-07 lulus.
- [ ] **T-13 🧠 Tes konkurensi otomatis**
  - `server/tests/konkurensi.test.js` untuk AC-01, AC-02, AC-03, AC-04, AC-08, AC-10.
  - AC-01 memakai seed (3 pengajuan `DIAJUKAN` ke Dosen A yang sudah 4/5).
  - AC-02 membuat 50 mahasiswa dan 50 pengajuan `DIAJUKAN` secara dinamis di dalam tes (bukan dari seed), karena BR-05 mewajibkan tiap pengajuan berasal dari mahasiswa berbeda.
  - AC-04 menyiapkan data via SQL (mahasiswa sudah punya `bimbingan` + satu `pengajuan` `DIAJUKAN` ke dosen lain), memanggil service `setujuiPengajuan`, lalu mengharapkan `MAHASISWA_SUDAH_PUNYA_PEMBIMBING`; status pengajuan tetap `DIAJUKAN`, kuota dosen tujuan tidak berubah, jumlah `bimbingan` tetap.
  - Reset seed sebelum tiap skenario; verifikasi jumlah sukses/gagal, kode error, kuota akhir, jumlah bimbingan.
  - Sediakan `npm run test:konkurensi`.
  - *Selesai jika:* seluruh skenario lulus **berulang kali** (jalankan minimal 10 kali berturut-turut).
- [ ] **T-14 🤖 Rekap dan audit (Should)**
  - `GET /bimbingan`, `GET /audit-log`.
  - *Selesai jika:* FR-09 dan FR-10 terpenuhi.

### Fase 4 — Klien
- [ ] **T-15 🤖 Setup klien React**
  - Vite + React Router, modul `api/`, penyimpanan token, `AuthContext`, route terproteksi per role.
  - *Selesai jika:* login berhasil dan pengguna diarahkan sesuai role.
- [ ] **T-16 🤖 Halaman Mahasiswa**
  - Daftar dosen + sisa kuota, form pengajuan, daftar/status pengajuan, tombol batal.
  - *Selesai jika:* FR-02, FR-03, FR-04 berfungsi end-to-end.
- [ ] **T-17 🤖 Halaman Kaprodi**
  - Daftar pengajuan + filter, tombol setujui/tolak (dengan alasan), pengaturan kuota dosen, rekap bimbingan.
  - Tombol nonaktif saat request berjalan; muat ulang data dari server setelah aksi.
  - *Selesai jika:* FR-05 s.d. FR-09 berfungsi dan error `KUOTA_PENUH` tampil jelas (FR-11).

### Fase 5 — Integrasi dan validasi
- [ ] **T-18 🧠 Uji end-to-end manual**
  - Jalankan alur lengkap lewat UI untuk semua role; coba klik ganda dan dua jendela Kaprodi.
  - *Selesai jika:* semua AC di `REQUIREMENTS.md` bagian 7 terverifikasi.
- [ ] **T-19 🧠 Tinjau keamanan**
  - Periksa: query berparameter, cek role dan kepemilikan, tidak ada `password_hash` di respons, `.env` tidak ter-commit.
  - *Selesai jika:* tidak ada pelanggaran `RULES.md` bagian 3 dan 5.

### Fase 6 — Dokumentasi dan presentasi
- [ ] **T-20 🤖 README final**
  - Cara instalasi, `db:reset`, menjalankan server dan klien, menjalankan tes konkurensi, akun demo.
  - *Selesai jika:* orang lain bisa menjalankan proyek hanya dari README.
- [ ] **T-21 🧠 Skrip demo edge case**
  - Skrip/perintah satu langkah yang memicu AC-01 secara live dan mencetak hasil (sukses/gagal/kuota akhir).
  - *Selesai jika:* bisa dijalankan di depan dosen dan hasilnya konsisten.
- [ ] **T-22 🧠 Slide presentasi**
  - Isi: masalah → mengapa pola baca-lalu-tulis salah → solusi atomik + konstrain DB → bukti tes → demo live.
  - Tampilkan juga alasan memilih Opsi A (`ARCHITECTURE.md` bagian 5).
  - *Selesai jika:* alur demo bukan happy path.
- [ ] **T-23 🧠 Checklist akhir**
  - [ ] Repo klien dan REST API bersih dan terdokumentasi
  - [ ] 4 dokumen MD ada di root
  - [ ] `npm run test:konkurensi` lulus
  - [ ] `prompt.txt` lengkap: nomor berurutan, setiap task punya entri prompt, tanpa rahasia
  - [ ] Demo siap dijalankan

---

## ✅ Done

_(pindahkan task yang selesai ke sini beserta tanggal dan catatan singkat)_

---

## 📝 Catatan Keputusan dan Asumsi

- Kuota dikonsumsi saat **persetujuan**, bukan saat pengajuan (BR-02).
- Dosen adalah entitas data tanpa login; yang menyetujui adalah Kaprodi.
- Kuota default 5 per dosen; dapat diubah Kaprodi.

---

## 🤖 Templat Prompt per Task

```
Baca REQUIREMENTS.md, ARCHITECTURE.md, dan RULES.md di root repo.
Kerjakan task <ID> dari TASKS.md saja, jangan menyentuh task lain.
Patuhi layering (routes → controllers → services → models) dan aturan transaksi.
Tulis asumsi yang kamu ambil, lalu jelaskan cara menjalankan dan mengujinya.
Tambahkan entri prompt ini ke prompt.txt (format RULES.md bagian 11) sebelum menyatakan task selesai.
```

Siklus per fitur: **Rancang konteks → Generate → Review & Solve → Integrasi & Validasi**.
Jangan menumpuk pengujian di akhir.

**Aturan pencatatan:** task baru boleh dipindah ke ✅ Done hanya setelah semua prompt yang
dipakai untuk task itu (termasuk prompt revisi dan perbaikan) tercatat di `prompt.txt`.
