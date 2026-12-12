# RULES.md — Aturan Pengembangan

> Aturan wajib untuk semua kode di repositori ini, baik ditulis manusia maupun AI.
> Baca `REQUIREMENTS.md` dan `ARCHITECTURE.md` sebelum menulis kode apa pun.

## 1. Aturan Emas

1. **Jangan mengarang di luar dokumen.** Jika kebutuhan tidak jelas, tulis asumsi di
   komentar PR/commit atau tanyakan, jangan menebak diam-diam.
2. **Server dan database adalah penjaga kebenaran.** Jangan mengandalkan validasi klien.
3. **Perubahan kuota hanya lewat satu jalur:** fungsi service yang atomik (lihat
   `ARCHITECTURE.md` bagian 5). Dilarang mengubah `kuota_terpakai` dari tempat lain.
4. **Kerjakan satu task dari `TASKS.md` per sesi.** Jangan melebar ke fitur lain.
5. Kode yang selesai harus bisa dijalankan dan diuji. Jangan menyisakan placeholder
   (`TODO`, data dummy hardcoded) tanpa dicatat di `TASKS.md`.
6. **Setiap prompt yang dikirim ke AI wajib dicatat di `prompt.txt`** (lihat bagian 11).
   Tidak ada prompt yang dipakai tanpa tercatat.

## 2. Arsitektur dan Layering

- Alur wajib: `routes → controllers → services → models`.
  - **Routes:** daftar endpoint dan middleware.
  - **Controllers:** membaca request, memanggil service, mengirim respons. Tanpa logika bisnis.
  - **Services:** logika bisnis dan **pengelolaan transaksi**.
  - **Models:** hanya query SQL (menerima `client`/`pool` sebagai parameter agar bisa ikut transaksi).
- Dilarang memanggil `pool.query` dari controller.
- Klien (React) hanya berbicara dengan REST API lewat modul `client/src/api/`.

## 3. Aturan Database dan Transaksi (ACID)

1. Semua operasi yang mengubah lebih dari satu tabel **wajib** dalam satu transaksi
   (`BEGIN` / `COMMIT` / `ROLLBACK`).
2. Pola wajib:
   ```js
   const client = await pool.connect();
   try {
     await client.query('BEGIN');
     // ...
     await client.query('COMMIT');
   } catch (e) {
     await client.query('ROLLBACK');
     throw e;
   } finally {
     client.release();
   }
   ```
3. Pengecekan kuota memakai **conditional UPDATE** (`... WHERE kuota_terpakai < kuota_maks`)
   dan memeriksa `rowCount`. **Dilarang** pola baca-lalu-tulis (`SELECT` kuota → cek di JS →
   `UPDATE`).
4. Dilarang mutex/lock di memori aplikasi untuk menggantikan lock database.
5. Semua query **berparameter** (`$1, $2`). Dilarang string concatenation/template literal
   untuk nilai dari pengguna.
6. Skema perubahan database hanya lewat `server/db/schema.sql` (atau file migrasi), bukan
   ubah manual lewat GUI tanpa dicatat.
7. Konstrain database (`CHECK`, `UNIQUE`) tidak boleh dihapus untuk "melancarkan" tes.

## 4. Penanganan Error

- Gunakan kelas `AppError(status, code, message?)`. Kode error sesuai tabel di
  `REQUIREMENTS.md` bagian 8.
- Satu middleware `errorHandler` di ujung rantai menghasilkan format:
  ```json
  { "error": { "code": "KUOTA_PENUH", "message": "Kuota dosen sudah penuh." } }
  ```
- Error tak terduga: log detail di server, kirim `500 KESALAHAN_SERVER` tanpa stack trace.
- Jangan menelan error (`catch {}` kosong).

## 5. Keamanan

- Hash password dengan `bcrypt`. Jangan pernah mengembalikan `password_hash` di respons.
- Cek **role** di server dengan middleware (`requireRole`).
- Cek **kepemilikan** data (mahasiswa hanya boleh mengakses pengajuannya sendiri).
- Rahasia (`JWT_SECRET`, `DATABASE_URL`) hanya di `.env`; sertakan `.env.example`; `.env`
  masuk `.gitignore`.
- Validasi dan sanitasi input di server (tipe, panjang, enum).

## 6. Konvensi Penulisan Kode

| Hal | Aturan |
|---|---|
| Bahasa kode | Identifier dalam bahasa Indonesia untuk domain (`pengajuan`, `dosen`, `kuota`), Inggris untuk istilah teknis (`controller`, `service`) |
| Variabel/fungsi | `camelCase` (`setujuiPengajuan`) |
| Kelas/komponen React | `PascalCase` |
| Tabel/kolom SQL | `snake_case`, tabel bentuk tunggal sesuai skema |
| Konstanta | `UPPER_SNAKE_CASE` |
| File | `kebab-case` atau `camelCase` konsisten per folder |
| Fungsi | Satu tanggung jawab, idealnya < 40 baris |
| Komentar | Jelaskan **mengapa**, bukan **apa**; wajib pada bagian transaksi dan kuota |
| Modul | `async/await`, hindari callback bersarang |

Gunakan ESLint + Prettier dengan konfigurasi bawaan; kode harus lolos lint sebelum commit.

## 7. Aturan Klien (React)

- Tampilkan pesan error dari `error.message` server; jangan mengarang pesan sendiri untuk
  error bisnis.
- Nonaktifkan tombol aksi saat request berjalan (cegah klik ganda), **tetapi** jangan
  menganggapnya sebagai pengaman; server tetap idempotent (BR-07).
- Setelah aksi setujui/tolak, muat ulang data dari server, jangan menebak state lokal.
- Tampilkan state *loading*, *error*, dan *kosong* di setiap halaman data.

## 8. Pengujian

- Setiap task yang menyentuh logika kuota wajib punya tes otomatis yang terkait
  (AC-01 s.d. AC-10).
- Tes konkurensi memakai `Promise.all` dan memverifikasi: jumlah sukses, jumlah gagal beserta
  kodenya, `kuota_terpakai` akhir, dan jumlah baris `bimbingan`.
- Reset data seed sebelum tiap tes konkurensi.
- Dilarang menandai task selesai jika tes yang relevan belum lulus.

## 9. Git

- Branch kerja: `feat/<nama-task>`; commit kecil dan sering.
- Format commit: `tipe: ringkasan` (contoh: `feat: alokasi kuota atomik`, `test: skenario AC-01`,
  `docs: perbarui ARCHITECTURE`).
- Jangan commit `node_modules`, `.env`, atau berkas build.

## 10. Panduan Prompt untuk AI

Awali setiap sesi dengan konteks, lalu satu task:

```
Baca REQUIREMENTS.md, ARCHITECTURE.md, dan RULES.md di root repo.
Kerjakan task <ID> dari TASKS.md saja.
Ikuti layering dan aturan transaksi. Jelaskan asumsi yang kamu ambil.
Setelah selesai, tulis cara menjalankan/mengujinya.
Catat prompt ini di prompt.txt sesuai format RULES.md bagian 11.
```

Setelah AI selesai, **tinjau sendiri** terutama bagian transaksi, kuota, dan otorisasi.
Tanggung jawab atas integritas sistem ada pada pengembang, bukan pada AI.

## 11. Pencatatan Prompt (`prompt.txt`)

Semua prompt yang digunakan selama pengembangan dicatat di file **`prompt.txt`** pada root
repositori, sebagai jejak proses kerja bersama AI.

### Aturan

1. **Setiap prompt dicatat**, termasuk prompt lanjutan (revisi, perbaikan bug, pertanyaan
   klarifikasi) dan prompt yang hasilnya gagal atau dibuang.
2. **Salin teks prompt persis apa adanya.** Jangan diringkas atau diperbaiki ejaannya.
3. **Append-only:** tambahkan entri baru di bagian bawah. Jangan mengedit atau menghapus
   entri lama. Jika ada koreksi, tulis di kolom catatan entri baru.
4. Penomoran berurutan (`#001`, `#002`, ...) tanpa lompatan.
5. Catat **sebelum atau segera setelah** prompt dijalankan, bukan menumpuk di akhir proyek.
6. Setiap entri menyebut **task** terkait dari `TASKS.md` (atau `-` jika di luar task).
7. **Jangan mencatat rahasia** (API key, password, token, isi `.env`). Ganti dengan
   `[DISEMBUNYIKAN]`.
8. Jika AI agen (misalnya OpenCode) yang menjalankan task, AI wajib menambahkan entri
   untuk prompt tersebut ke `prompt.txt` sebelum menyatakan task selesai. Pengembang
   memeriksa kebenaran entri tersebut.
9. `prompt.txt` ikut di-commit bersama kode terkait dan tidak boleh masuk `.gitignore`.
10. Task **tidak boleh dipindah ke kolom Done** jika prompt yang dipakai belum tercatat.
11. Pengecualian: pesan yang hanya berisi persetujuan atau perintah administratif
    singkat (contoh: 'ya', 'lanjut', 'terapkan', 'commit') tidak dicatat sebagai
    entri sendiri; cukup disebut di kolom Catatan entri prompt substantif yang
    terkait. Pesan yang berisi instruksi baru, perubahan, atau koreksi tetap dicatat.

### Format entri

```
=== PROMPT #001 ===
Tanggal/Waktu : 2026-12-12 14:30
Task          : T-10
Tool/Model    : <nama tool> / <nama model>
Jenis         : awal | lanjutan | perbaikan bug | pertanyaan
Prompt        :
<salin teks prompt persis di sini>

Hasil singkat : <apa yang dihasilkan AI, 1-3 kalimat>
Evaluasi      : diterima | diterima dengan revisi | ditolak
Revisi manual : <apa yang kamu ubah/perbaiki sendiri, atau "-">
Catatan       : <opsional: masalah, pelajaran, koreksi entri lama>
=======================
```

### Contoh entri

```
=== PROMPT #004 ===
Tanggal/Waktu : 2026-12-13 09:10
Task          : T-10
Tool/Model    : OpenCode / <model>
Jenis         : awal
Prompt        :
Baca REQUIREMENTS.md, ARCHITECTURE.md, dan RULES.md di root repo.
Kerjakan task T-10 dari TASKS.md saja. ...

Hasil singkat : Service setujuiPengajuan dengan transaksi dan conditional UPDATE terbentuk.
Evaluasi      : diterima dengan revisi
Revisi manual : Menambahkan client.release() di finally; memperbaiki kode error 23505.
Catatan       : -
=======================
```
