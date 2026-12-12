# Thesis Guidance System — Kuota & Bimbingan Tugas Akhir

Sistem untuk mengelola pengajuan judul/proposal skripsi, pemilihan dosen pembimbing, dan
manajemen kuota bimbingan. Setiap dosen memiliki kuota maksimal mahasiswa bimbingan, dan
sistem menjamin kuota tidak pernah terlampaui meskipun banyak persetujuan diproses bersamaan.

**Status:** sedang dikembangkan.

## Stack

| Tier | Teknologi |
|---|---|
| Klien | React + Vite, React Router |
| Logika bisnis | Node.js + Express (pola MVC), JWT, bcrypt |
| Database | PostgreSQL (driver `pg`, SQL langsung tanpa ORM) |

## Struktur Folder

```
client/src/pages
client/src/components
client/src/api
client/src/context
server/src/config
server/src/routes
server/src/controllers
server/src/services
server/src/models
server/src/middlewares
server/src/utils
server/db
server/tests
```

## Dokumentasi

- `REQUIREMENTS.md` — kebutuhan, aturan bisnis, dan kriteria penerimaan.
- `ARCHITECTURE.md` — arsitektur 3-tier, skema database, kontrak API, dan keputusan teknis.
- `RULES.md` — aturan pengembangan, layering, transaksi, dan pengujian.
- `TASKS.md` — papan kanban task pengerjaan.
- `prompt.txt` — catatan seluruh prompt yang dipakai selama pengembangan.

## Menjalankan Server

Prasyarat: Node.js dan npm. PostgreSQL belum dipakai pada tahap ini (skema baru dibuat pada
T-03), tetapi `DATABASE_URL` dan `JWT_SECRET` wajib terisi agar server mau start.

```bash
cd server
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm run dev               # atau: npm start
```

Isi `.env` dengan nilai nyata; berkas ini tidak boleh di-commit. Cek endpoint health:

```bash
curl http://localhost:3000/api/health
# {"data":{"status":"ok"}}
```

Klien React dan perintah tes akan ditambahkan pada task berikutnya.
