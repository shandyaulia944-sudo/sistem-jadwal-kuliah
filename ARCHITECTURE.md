# ARCHITECTURE.md — Thesis Guidance System

> Mengacu pada `REQUIREMENTS.md`. Dokumen ini mendefinisikan 3-tier, skema database, kontrak
> API, dan keputusan teknis untuk menyelesaikan masalah kuota (The 30% Hard Problem).

## 1. Stack

| Tier | Teknologi |
|---|---|
| Klien | React + Vite, React Router, fetch/axios |
| Logika Bisnis | Node.js + Express (pola MVC), JWT, bcrypt |
| Database | PostgreSQL (driver `pg`, SQL langsung, tanpa ORM) |

Alasan tanpa ORM: transaksi (`BEGIN`/`COMMIT`/`ROLLBACK`) dan query atomik harus terlihat
eksplisit agar bisa dijelaskan dan diaudit.

## 2. Arsitektur 3-Tier

```
┌────────────────────┐   HTTP/JSON   ┌──────────────────────────┐   SQL (pg)   ┌────────────────────┐
│  Klien (React)     │ ────────────► │  REST API (Express, MVC) │ ───────────► │  PostgreSQL        │
│  - UI/UX           │ ◄──────────── │  - Routes → Controller   │ ◄─────────── │  - Konstrain       │
│  - Validasi awal   │               │  - Service (transaksi)   │              │  - Transaksi ACID  │
│  - State           │               │  - Model (query)         │              │  - Index           │
└────────────────────┘               │  - Auth & otorisasi      │              └────────────────────┘
                                     └──────────────────────────┘
```

Prinsip: **klien hanya membantu UX; penjaga kebenaran ada di server dan database.**
Validasi klien boleh dilewati, jadi tidak pernah dipercaya.

### Struktur folder

```
/
├── REQUIREMENTS.md  ARCHITECTURE.md  RULES.md  TASKS.md  README.md
├── prompt.txt             # catatan semua prompt yang dipakai (RULES.md bagian 11)
├── client/
│   └── src/ (pages, components, api, context)
└── server/
    ├── src/
    │   ├── config/        # env, pool database
    │   ├── routes/
    │   ├── controllers/   # parse request, panggil service, kirim respons
    │   ├── services/      # logika bisnis + transaksi
    │   ├── models/        # query SQL
    │   ├── middlewares/   # auth, role, errorHandler, validate
    │   └── utils/         # AppError, logger
    ├── db/
    │   ├── schema.sql
    │   └── seed.sql
    └── tests/
        └── konkurensi.test.js
```

## 3. Model Data

```mermaid
erDiagram
    USERS ||--o{ PENGAJUAN : "mengajukan"
    DOSEN ||--o{ PENGAJUAN : "dituju"
    USERS ||--o| BIMBINGAN : "dibimbing"
    DOSEN ||--o{ BIMBINGAN : "membimbing"
    PENGAJUAN ||--o| BIMBINGAN : "menghasilkan"
    USERS ||--o{ AUDIT_LOG : "aktor"
```

### Skema SQL (`server/db/schema.sql`)

```sql
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  nama          VARCHAR(100) NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          VARCHAR(10) NOT NULL CHECK (role IN ('MAHASISWA', 'KAPRODI')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE dosen (
  id             SERIAL PRIMARY KEY,
  nama           VARCHAR(100) NOT NULL,
  nidn           VARCHAR(20) UNIQUE,
  kuota_maks     INT NOT NULL DEFAULT 5 CHECK (kuota_maks >= 0),
  kuota_terpakai INT NOT NULL DEFAULT 0 CHECK (kuota_terpakai >= 0),
  CONSTRAINT chk_kuota CHECK (kuota_terpakai <= kuota_maks)   -- pertahanan terakhir (NFR-01)
);

CREATE TABLE pengajuan (
  id               SERIAL PRIMARY KEY,
  mahasiswa_id     INT NOT NULL REFERENCES users(id),
  dosen_id         INT NOT NULL REFERENCES dosen(id),
  judul            VARCHAR(200) NOT NULL,
  deskripsi        TEXT,
  status           VARCHAR(12) NOT NULL DEFAULT 'DIAJUKAN'
                   CHECK (status IN ('DIAJUKAN','DISETUJUI','DITOLAK','DIBATALKAN')),
  alasan_penolakan TEXT,
  diputuskan_oleh  INT REFERENCES users(id),
  diputuskan_pada  TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- BR-05: satu pengajuan aktif per mahasiswa
CREATE UNIQUE INDEX uq_pengajuan_aktif
  ON pengajuan (mahasiswa_id) WHERE status = 'DIAJUKAN';

CREATE TABLE bimbingan (
  id            SERIAL PRIMARY KEY,
  mahasiswa_id  INT NOT NULL UNIQUE REFERENCES users(id),     -- BR-04
  dosen_id      INT NOT NULL REFERENCES dosen(id),
  pengajuan_id  INT NOT NULL UNIQUE REFERENCES pengajuan(id),
  tanggal_mulai TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id         SERIAL PRIMARY KEY,
  aktor_id   INT REFERENCES users(id),
  aksi       VARCHAR(40) NOT NULL,       -- SETUJUI_PENGAJUAN, TOLAK_PENGAJUAN, UBAH_KUOTA, ...
  entitas    VARCHAR(30) NOT NULL,
  entitas_id INT,
  detail     JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Lapisan pertahanan integritas:
1. **Service:** logika atomik di dalam transaksi.
2. **Database:** `CHECK`, `UNIQUE`, dan partial unique index sebagai jaring pengaman.

## 4. Kontrak REST API

Prefix `/api`. Semua respons JSON. Auth: header `Authorization: Bearer <JWT>`.

| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| POST | `/auth/login` | publik | Login, mengembalikan JWT |
| GET | `/auth/me` | semua | Profil pengguna login |
| GET | `/dosen` | semua | Daftar dosen + `sisa_kuota` |
| PATCH | `/dosen/:id/kuota` | KAPRODI | Ubah `kuota_maks` (BR-08) |
| POST | `/pengajuan` | MAHASISWA | Buat pengajuan |
| GET | `/pengajuan/saya` | MAHASISWA | Pengajuan milik sendiri |
| POST | `/pengajuan/:id/batal` | MAHASISWA | Batalkan pengajuan DIAJUKAN milik sendiri |
| GET | `/pengajuan` | KAPRODI | Semua pengajuan (filter `status`, `dosen_id`) |
| POST | `/pengajuan/:id/setujui` | KAPRODI | **Alokasi atomik** (lihat bagian 5) |
| POST | `/pengajuan/:id/tolak` | KAPRODI | Tolak + `alasan_penolakan` |
| GET | `/bimbingan` | KAPRODI | Rekap bimbingan per dosen |
| GET | `/audit-log` | KAPRODI | Riwayat keputusan |

### Format respons

Sukses:
```json
{ "data": { "...": "..." } }
```

Error (selalu seragam):
```json
{ "error": { "code": "KUOTA_PENUH", "message": "Kuota dosen sudah penuh." } }
```

## 5. Keputusan Utama: Alokasi Kuota Atomik

### Masalah
Pada READ COMMITTED (default PostgreSQL), pola "baca kuota → cek di aplikasi → update"
**rentan race condition**: tiga request membaca `kuota_terpakai = 4` lalu ketiganya menulis 5.

### Pilihan yang dipertimbangkan

| Opsi | Cara kerja | Catatan |
|---|---|---|
| A. **Conditional UPDATE (dipilih)** | `UPDATE dosen SET kuota_terpakai = kuota_terpakai + 1 WHERE id = $1 AND kuota_terpakai < kuota_maks` lalu cek `rowCount` | Cek dan tulis dalam satu perintah atomik. Request bersamaan antre di row lock; setelah yang pertama commit, kondisi `WHERE` dievaluasi ulang pada nilai terbaru. |
| B. `SELECT ... FOR UPDATE` | Kunci baris dosen, cek di aplikasi, lalu update | Benar juga, tapi lebih panjang dan masa kunci lebih lama. Cadangan jika opsi A tidak cukup. |
| C. SERIALIZABLE + retry | Isolasi tertinggi | Perlu logika retry saat serialization failure; lebih kompleks untuk kebutuhan ini. |
| D. Mutex di aplikasi | Lock di memori Node | **Ditolak.** Tidak bekerja jika server lebih dari satu proses dan tidak melindungi database. |

**Keputusan: Opsi A**, ditambah konstrain database sebagai jaring pengaman.

### Algoritma `setujuiPengajuan(pengajuanId, kaprodiId)`

```js
async function setujuiPengajuan(pengajuanId, kaprodiId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Klaim pengajuan: hanya satu pemroses yang bisa mengubah DIAJUKAN -> DISETUJUI (BR-07)
    const p = await client.query(
      `UPDATE pengajuan
          SET status = 'DISETUJUI', diputuskan_oleh = $2, diputuskan_pada = now()
        WHERE id = $1 AND status = 'DIAJUKAN'
        RETURNING mahasiswa_id, dosen_id`,
      [pengajuanId, kaprodiId]
    );
    if (p.rowCount === 0) throw new AppError(409, 'PENGAJUAN_SUDAH_DIPROSES');
    const { mahasiswa_id, dosen_id } = p.rows[0];

    // 2. Ambil kuota secara atomik (BR-01, BR-03)
    const d = await client.query(
      `UPDATE dosen
          SET kuota_terpakai = kuota_terpakai + 1
        WHERE id = $1 AND kuota_terpakai < kuota_maks
        RETURNING id`,
      [dosen_id]
    );
    if (d.rowCount === 0) throw new AppError(409, 'KUOTA_PENUH');

    // 3. Catat bimbingan (UNIQUE mahasiswa_id menjaga BR-04)
    await client.query(
      `INSERT INTO bimbingan (mahasiswa_id, dosen_id, pengajuan_id) VALUES ($1, $2, $3)`,
      [mahasiswa_id, dosen_id, pengajuanId]
    );

    // 4. Audit (BR-10)
    await client.query(
      `INSERT INTO audit_log (aktor_id, aksi, entitas, entitas_id, detail)
       VALUES ($1, 'SETUJUI_PENGAJUAN', 'pengajuan', $2, $3)`,
      [kaprodiId, pengajuanId, JSON.stringify({ mahasiswa_id, dosen_id })]
    );

    await client.query('COMMIT');
    return { pengajuanId, mahasiswa_id, dosen_id };
  } catch (err) {
    await client.query('ROLLBACK');
    // pelanggaran UNIQUE bimbingan.mahasiswa_id -> kode PG '23505'
    if (err.code === '23505') throw new AppError(409, 'MAHASISWA_SUDAH_PUNYA_PEMBIMBING');
    throw err;
  } finally {
    client.release();   // wajib, apa pun hasilnya (NFR-02)
  }
}
```

### Mengapa benar
- **Langkah 1** membuat hanya satu request yang lolos untuk pengajuan yang sama.
- **Langkah 2** serial per dosen karena row lock pada baris dosen; request ke-(maks+1) melihat kondisi `kuota_terpakai < kuota_maks` bernilai salah, `rowCount = 0`, lalu ditolak.
- **ROLLBACK** membatalkan langkah 1 saat langkah 2 atau 3 gagal, jadi status pengajuan kembali DIAJUKAN (AC-08) dan `kuota_terpakai` tidak bertambah; pelanggaran `UNIQUE bimbingan.mahasiswa_id` (SQLSTATE `23505`) dipetakan menjadi `MAHASISWA_SUDAH_PUNYA_PEMBIMBING` dan menggagalkan seluruh transaksi (AC-04).
- **Tidak ada deadlock siklik:** tiap transaksi mengunci baris pengajuannya sendiri lebih dulu, lalu baris dosen. Urutan kunci konsisten.

### Ubah kuota (`PATCH /dosen/:id/kuota`)
```sql
UPDATE dosen SET kuota_maks = $2 WHERE id = $1 AND $2 >= kuota_terpakai RETURNING id;
```
`rowCount = 0` berarti `KUOTA_DI_BAWAH_TERPAKAI` (BR-08). Konstrain `chk_kuota` menjadi cadangan.

## 6. Keamanan

- Password: `bcrypt` (cost 10+). JWT berisi `id` dan `role`, masa berlaku pendek.
- Middleware `requireRole('KAPRODI')` di sisi server untuk semua endpoint Kaprodi.
- Mahasiswa hanya boleh mengakses/membatalkan pengajuan miliknya (cek `mahasiswa_id`).
- Semua query berparameter (`$1, $2`); dilarang menyusun SQL dengan string concatenation.
- Pesan error 500 tidak membocorkan detail internal.

## 7. Strategi Pengujian

| Jenis | Isi |
|---|---|
| Konkurensi (utama) | `server/tests/konkurensi.test.js`: AC-01 s.d. AC-03 memakai `Promise.all` terhadap endpoint `/setujui`, lalu memverifikasi hitungan sukses/gagal dan `kuota_terpakai` akhir. |
| Integritas transaksi | AC-04 memanggil service `setujuiPengajuan` untuk pengajuan yang mahasiswanya sudah punya bimbingan (data disiapkan lewat SQL): harus gagal `MAHASISWA_SUDAH_PUNYA_PEMBIMBING` dan semua perubahan kembali seperti semula. |
| Integrasi API | Alur login → ajukan → setujui/tolak; cek otorisasi (AC-09). |
| Konsistensi akhir | Setelah tes: `SELECT dosen_id, COUNT(*) FROM bimbingan GROUP BY dosen_id` sama dengan `kuota_terpakai` (AC-10). |

Setiap tes konkurensi mereset data (seed) terlebih dahulu agar hasil deterministik.

## 8. Konfigurasi

`.env` (jangan di-commit): `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`.
Sertakan `.env.example`.
