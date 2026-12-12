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

## Menjalankan

Cara instalasi, menjalankan server/klien, dan menjalankan tes akan ditambahkan pada task
berikutnya (T-02 dan seterusnya).
