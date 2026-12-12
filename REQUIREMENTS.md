# REQUIREMENTS.md — Thesis Guidance System

> Dokumen konteks untuk AI dan pengembang. Semua kode harus mengikuti aturan bisnis di sini.
> Tema 5: **Kuota & Bimbingan Tugas Akhir**.

## 1. Ringkasan

Sistem untuk mengelola pengajuan judul/proposal skripsi, pemilihan dosen pembimbing, dan
manajemen kuota bimbingan. Setiap dosen punya kuota maksimal mahasiswa bimbingan. Sistem
harus menjamin kuota **tidak pernah terlampaui**, bahkan ketika banyak persetujuan
diproses pada waktu yang sama.

### The 30% Hard Problem (fokus utama)

> Kuota maksimal Dosen A adalah 5 mahasiswa. Saat Dosen A sudah membimbing 4 mahasiswa,
> 3 pengajuan baru diproses bersamaan.

**Hasil yang wajib:** tepat 1 persetujuan berhasil, 2 lainnya ditolak dengan pesan error
yang jelas. Kuota akhir Dosen A = 5. Hal ini harus benar terlepas dari delay antarmuka
atau kecepatan klik pengguna, dan server tidak boleh macet.

## 2. Aktor

| Aktor | Deskripsi | Hak akses utama |
|---|---|---|
| Mahasiswa | Pengaju judul/proposal | Lihat dosen dan sisa kuota, ajukan judul, lihat/batalkan pengajuan sendiri |
| Kaprodi | Pemutus alokasi pembimbing | Lihat semua pengajuan, setujui/tolak, atur kuota dosen, lihat rekap bimbingan |

Catatan: Dosen berperan sebagai **data** (entitas dengan kuota), bukan pengguna yang login
pada versi ini.

## 3. Ruang Lingkup

**Termasuk:** autentikasi, manajemen pengajuan, alokasi pembimbing, manajemen kuota,
validasi transaksional, audit log, klien web, REST API, database relasional.

**Tidak termasuk:** bimbingan harian (jadwal/logbook), upload berkas proposal, notifikasi
email, login untuk dosen.

## 4. Aturan Bisnis

| ID | Aturan |
|---|---|
| BR-01 | Setiap dosen punya `kuota_maks` (default 5). `kuota_terpakai` tidak boleh melebihi `kuota_maks`. |
| BR-02 | Kuota hanya **dikonsumsi saat pengajuan DISETUJUI**, bukan saat diajukan. |
| BR-03 | Persetujuan ke-(`kuota_maks` + 1) ditolak secara mutlak dengan error `KUOTA_PENUH`. |
| BR-04 | Satu mahasiswa hanya boleh punya **satu pembimbing aktif**. |
| BR-05 | Satu mahasiswa hanya boleh punya **satu pengajuan berstatus DIAJUKAN** pada satu waktu. |
| BR-06 | Status pengajuan: `DIAJUKAN` → `DISETUJUI` / `DITOLAK` / `DIBATALKAN`. Status akhir tidak bisa diubah lagi. |
| BR-07 | Pengajuan hanya bisa diproses sekali (idempotent): klik ganda atau dua Kaprodi bersamaan tidak boleh memproses dua kali. |
| BR-08 | Kaprodi tidak boleh menurunkan `kuota_maks` di bawah `kuota_terpakai`. |
| BR-09 | Persetujuan bersifat **all-or-nothing**: update status, update kuota, dan pembuatan data bimbingan dalam satu transaksi. Jika satu langkah gagal, semuanya rollback. |
| BR-10 | Setiap keputusan (setujui/tolak) dan perubahan kuota dicatat di audit log (siapa, apa, kapan). |

## 5. Kebutuhan Fungsional

Prioritas: **M** = Must, **S** = Should.

| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-01 | Login dengan email dan password; sesi memakai JWT; akses dibatasi per role. | M |
| FR-02 | Mahasiswa melihat daftar dosen beserta kuota maks, terpakai, dan sisa kuota. | M |
| FR-03 | Mahasiswa membuat pengajuan (judul, deskripsi singkat, dosen tujuan). | M |
| FR-04 | Mahasiswa melihat status pengajuan miliknya dan dapat membatalkan pengajuan berstatus DIAJUKAN. | M |
| FR-05 | Kaprodi melihat daftar pengajuan dengan filter status dan dosen. | M |
| FR-06 | Kaprodi menyetujui pengajuan; sistem memvalidasi dan mengalokasikan kuota secara atomik (BR-02, BR-03, BR-09). | M |
| FR-07 | Kaprodi menolak pengajuan dengan alasan penolakan. | M |
| FR-08 | Kaprodi mengubah `kuota_maks` dosen (BR-08). | M |
| FR-09 | Kaprodi melihat rekap bimbingan per dosen (daftar mahasiswa dan jumlah). | S |
| FR-10 | Riwayat/audit log keputusan dapat dilihat Kaprodi. | S |
| FR-11 | Klien menampilkan pesan error yang jelas (contoh: "Kuota dosen sudah penuh"). | M |

## 6. Kebutuhan Non-Fungsional

| ID | Kebutuhan |
|---|---|
| NFR-01 | **Konsistensi:** tidak ada kondisi `kuota_terpakai > kuota_maks` dalam keadaan apa pun, termasuk saat beban bersamaan. Dijaga oleh logika transaksi **dan** konstrain database. |
| NFR-02 | **Ketahanan:** request yang ditolak tidak membuat server hang atau deadlock; koneksi database selalu dilepas. |
| NFR-03 | **Keamanan:** password di-hash (bcrypt), query berparameter, otorisasi dicek di server, bukan hanya di klien. |
| NFR-04 | **Kejelasan error:** respons error memakai format dan kode yang konsisten. |
| NFR-05 | **Kinerja minimal:** menangani 50 request persetujuan bersamaan pada satu dosen tanpa pelanggaran kuota. |
| NFR-06 | **Dapat diuji:** skenario konkurensi dapat dijalankan ulang dengan satu perintah. |

## 7. Skenario dan Kriteria Penerimaan

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| AC-01 | Dosen A kuota 4/5. 3 pengajuan berbeda disetujui **bersamaan**. | Tepat 1 sukses; 2 gagal `KUOTA_PENUH`; kuota akhir 5/5; bimbingan bertambah 1. |
| AC-02 | Dosen B kuota 0/5. 50 pengajuan disetujui bersamaan. | Tepat 5 sukses, 45 gagal `KUOTA_PENUH`; kuota akhir 5/5. |
| AC-03 | Pengajuan yang sama disetujui dua kali bersamaan (klik ganda / dua Kaprodi). | 1 sukses, 1 gagal `PENGAJUAN_SUDAH_DIPROSES`; kuota naik hanya 1. |
| AC-04 | Mahasiswa X sudah punya baris `bimbingan`. Data disiapkan lewat SQL: satu `pengajuan` berstatus `DIAJUKAN` milik X ke dosen lain (bukan lewat API, karena jalur normal ditolak AC-05). Uji memanggil service `setujuiPengajuan`. | Service melempar `MAHASISWA_SUDAH_PUNYA_PEMBIMBING` (pemetaan SQLSTATE `23505` dari `UNIQUE bimbingan.mahasiswa_id`); seluruh transaksi rollback sehingga status pengajuan tetap `DIAJUKAN`, `kuota_terpakai` dosen tujuan kembali seperti semula, dan tidak ada baris `bimbingan` baru. |
| AC-05 | Mahasiswa yang sudah punya pembimbing mengajukan lagi. | Ditolak `MAHASISWA_SUDAH_PUNYA_PEMBIMBING`. |
| AC-06 | Mahasiswa mengajukan kedua kalinya saat pengajuan pertama masih DIAJUKAN. | Ditolak `PENGAJUAN_AKTIF_SUDAH_ADA`. |
| AC-07 | Kaprodi menurunkan kuota maks dosen (4 terpakai) menjadi 3. | Ditolak `KUOTA_DI_BAWAH_TERPAKAI`. |
| AC-08 | Penyetujuan gagal di tengah proses (misal pelanggaran konstrain). | Semua perubahan rollback; status pengajuan tetap DIAJUKAN. |
| AC-09 | Mahasiswa mencoba memanggil endpoint Kaprodi. | `403 FORBIDDEN`. |
| AC-10 | Setelah semua skenario, jumlah baris `bimbingan` per dosen sama dengan `kuota_terpakai`. | Konsisten. |

## 8. Kode Error

| HTTP | Kode | Arti |
|---|---|---|
| 400 | `VALIDASI_GAGAL` | Input tidak valid |
| 401 | `TIDAK_TERAUTENTIKASI` | Token tidak ada/tidak valid |
| 403 | `FORBIDDEN` | Role tidak berhak |
| 404 | `TIDAK_DITEMUKAN` | Data tidak ada |
| 409 | `KUOTA_PENUH` | Kuota dosen sudah penuh |
| 409 | `PENGAJUAN_SUDAH_DIPROSES` | Pengajuan sudah berstatus final |
| 409 | `MAHASISWA_SUDAH_PUNYA_PEMBIMBING` | Pelanggaran BR-04 |
| 409 | `PENGAJUAN_AKTIF_SUDAH_ADA` | Pelanggaran BR-05 |
| 409 | `KUOTA_DI_BAWAH_TERPAKAI` | Pelanggaran BR-08 |
| 500 | `KESALAHAN_SERVER` | Kesalahan tak terduga (detail tidak dibocorkan ke klien) |

## 9. Definition of Done

- [ ] Semua FR berprioritas Must berfungsi end-to-end.
- [ ] Semua skenario AC-01 s.d. AC-10 lulus (AC-01 s.d. AC-03 lewat skrip konkurensi otomatis; AC-04 lewat tes integrasi service dengan data disiapkan via SQL).
- [ ] Empat dokumen konteks ada di root repositori.
- [ ] `prompt.txt` di root repositori berisi catatan lengkap semua prompt yang dipakai (format di `RULES.md` bagian 11).
- [ ] README menjelaskan cara menjalankan proyek dan tes.
- [ ] Demo presentasi menunjukkan edge case, bukan hanya happy path.
