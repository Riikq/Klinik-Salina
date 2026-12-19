# SalinaCare – Modul Pelayanan Medis (Kelompok 7) · Backend Laravel REST API

Rawat Jalan, Rawat Inap (bed + CPPT), IGD (triase), Ruang Operasi, hak akses (RBAC) dan audit trail.
Membaca/menulis ke **database bersama `klinik_salina`** mengikuti ERD tim (bukan skema lama).

## PENTING – database dipakai 3 kelompok
- Jangan jalankan `migrate:fresh`, `db:wipe`, atau tes dengan `RefreshDatabase` terhadap database Railway.
- `php artisan migrate` hanya membuat tabel tambahan: `lm_bed_status`, `lm_surgical_checklist`, `lm_triase_saran`, `lm_migrations`
  dan `personal_access_tokens` (dilewati bila sudah ada). Tabel bawaan Laravel (users/cache/jobs/sessions) **tidak** dibuat.
- `.env` berisi password database: jangan di-commit atau dibagikan.
- Tes otomatis memakai SQLite memori (`phpunit.xml`), aman.

## Menjalankan (Windows PowerShell)
```powershell
cd backend
composer install
copy .env.example .env
php artisan key:generate
# isi DB_PASSWORD di .env (DB_USERNAME sudah diberi tanda kutip karena memuat @)
php artisan salina:cek-db          # periksa koneksi, tabel/kolom, nilai enum
php artisan migrate                # hanya tabel lm_* (aman)
php artisan salina:buat-akun email@upi.edu "Nama Anda" sandi123    # akun Manager + semua izin modul
php artisan salina:demo-lokasi     # opsional: bed/ruang operasi contoh bila belum ada di tabel location
php artisan serve                  # buka http://127.0.0.1:8000  (konsol web) atau /api/health
php artisan test
```
Jika `salina:cek-db` melaporkan nilai enum yang tidak dikenali, tambahkan padanannya di `config/salina.php` (bagian `sinonim`);
sesuaikan juga `lokasi.*` dengan isi `location.jenis_lokasi` di database.

## Struktur
| Lokasi | Isi |
|---|---|
| `routes/api.php` | Semua endpoint (`/api/...`), dilindungi `auth:sanctum` + `akses:<modul>` |
| `app/Http/Controllers/Api` | Auth, Dashboard, Referensi, IgdTriage, RawatJalan, KamarBed, RawatInap (+CPPT), RuangOperasi, HakAkses, PelayananMedis |
| `app/Support` | Triase (saran), Bed (state machine ST-1), Jadwal (bentrok + alur status operasi), Enum (pemetaan enum database), Audit, Vital |
| `app/Http/Middleware/CekAkses.php` | RBAC per modul, 403 + catat audit |
| `public/konsol/index.html` | Konsol web fungsional untuk menguji dan mendemokan seluruh fitur (login, IGD, rawat jalan, rawat inap, operasi, hak akses) |
| `tests` | Unit (triase, transisi, jadwal, enum) + Feature (401/403, login, RBAC, validasi) |

Kontrak API lengkap: `../docs/api-contract.md`. Ringkasan perubahan dan kesesuaian SRS: `../docs/REVISI.md`.
