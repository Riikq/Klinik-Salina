# Klinik Salina

Website pendaftaran & antrian klinik. Satu aplikasi Laravel 12: API di `/api`, tampilan (HTML + JS) di folder `public/`.

| Bagian | Alamat |
|---|---|
| Pendaftaran pasien | `/pendaftaran/pilihPoli.html` (halaman `/` mengarah ke sini) |
| Ruang pasien | `/pasien/masuk.html` |
| Ruang resepsionis | `/resepsionis/login.html` |
| Cek kesehatan server | `/up` |

---

## Menjalankan di lokal

Prasyarat: **PHP 8.2+** dan **Composer** terpasang dan ada di PATH (cek: `php -v`, `composer -V`). Aktifkan ekstensi `pdo_sqlite`, `sqlite3`, `pdo_mysql`, `mbstring`, `openssl`, `fileinfo` di `php.ini` jika belum.

1. Ekstrak proyek ke satu folder, mis. `C:\salina`.
2. Klik dua kali **`jalankan-lokal.bat`**. Skrip ini membuat `.env`, database SQLite lokal, menginstal paket, migrasi + data awal, lalu menyalakan server.
3. Buka <http://localhost:8000>.

Akun lokal: resepsionis `nadia` / `password`. Skrip ini juga memuat **data contoh** (poli, dokter, pasien `RM-004218` + tanggal lahir `1997-05-14`) dari `DemoSeeder` agar bisa dicoba; data itu tidak pernah dimuat saat deploy.

---
