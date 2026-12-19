# Catatan Revisi Backend Pelayanan Medis (Kelompok 7)

Dasar: audit terhadap SRS SIMKLIN Salina dan ERD bersama (Diagram_1).

## Yang diubah
| Temuan audit | Perbaikan |
|---|---|
| Skema migration berbeda dari ERD Railway (`layanan_igd_triage`, `master_kamar_bed`, `cppt_rwi`, `no_rm` teks) | Tidak ada lagi migration tabel domain. Backend membaca/menulis tabel ERD (`encounter`, `observation`, `layanan_igd_triase`, `location`, `layanan_rawat_inap`, `cppt_entri`, `layanan_ruang_operasi`, dll). Hanya 3 tabel tambahan `lm_*` |
| Tidak ada autentikasi/RBAC (FR-AUD-01) | Login Sanctum memakai `users_pegawai`; middleware `akses:<modul>` memakai `custom_access_permissions`; 401/403 JSON |
| Tidak ada audit trail (FR-AUD-02) | Semua tulis/ditolak/akses-ditolak/login dicatat ke `audit_log_medis` (data sebelum/sesudah, IP) |
| Endpoint DELETE terbuka (FR-AUD-03) | Semua DELETE dihapus; pembatalan = perubahan status + alasan |
| Triase dikirim klien tanpa pemeriksaan | Server menghitung **saran** (BVA-1); kategori final ditetapkan tenaga kesehatan (`penentu_klinis` wajib); beda dari saran wajib `alasan_override` (SRS 4.5) |
| Nadi 0 ditolak | Nadi 0–300 diterima (kategori Hitam dimungkinkan) |
| Status bed bebas diubah | State machine ST-1: Terisi hanya via admisi, Dibersihkan hanya via pulang/mutasi |
| Status operasi bisa lompat/mundur, checklist bisa diubah kapan saja | Alur Terjadwal→Berlangsung→Pasca Operasi - RR→Selesai (+Dibatalkan); checklist wajib; laporan wajib; jadwal hanya dapat diubah saat Terjadwal; bentrok juga dicek per dokter |
| CPPT `id_pegawai` dari body (bisa dipalsukan) | Penulis diambil dari akun login |
| Pasien bisa diadmisi ke 2 bed | Ditolak (422) |
| `rencana pulang` tanpa endpoint | `PATCH /rawat-inap/{id}/rencana-pulang` |
| Belum ada mutasi kamar | `PATCH /rawat-inap/{id}/mutasi` |
| CORS tidak cocok dengan port frontend (8080) | `CORS_ORIGINS` di `.env` |
| Tabel bawaan Laravel akan terbuat di DB bersama | Migration bawaan dihapus; session/cache file; tabel migrasi `lm_migrations` |
| Tes lama untuk skema lama | Diganti: 34+ pemeriksaan logika, 9 tes Feature (401/403/login/RBAC/validasi) |

## Belum selesai / perlu keputusan tim
1. **Frontend statis (`frontend/`) belum memakai API.** Bentuk formnya masih catatan teks sehingga tidak bisa mengirim tanda vital, SOAP, atau jadwal terstruktur. `frontend/js/api.js` sudah disiapkan; layar dirombak mengikuti `docs/api-contract.md`. Sementara itu `backend/public/konsol` adalah UI fungsional untuk demo/uji. SRS menyebut React + Tailwind: tentukan bersama tim.
2. **SRS 4.5 bertentangan dengan dirinya sendiri:** dokter/perawat tidak punya login, tetapi diberi hak "verifikasi catatan klinis". Konfirmasikan ke dosen/mitra.
3. **Integrasi lintas kelompok** (`App\Support\Integrasi`) masih stub log; data terhubung via database bersama. Kontrak API dengan Kelompok 8 (`/pelayanan-medis/riwayat/{no_rm}`) perlu disepakati.
4. Nilai enum dan `jenis_lokasi` di database tim belum bisa saya verifikasi; jalankan `php artisan salina:cek-db`.
5. Tarif (`config/salina.php`) adalah angka contoh.
