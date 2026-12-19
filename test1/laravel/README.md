# Klinik MedChart — Implementasi PHP Laravel MVC + MySQL

Folder ini berisi implementasi lengkap backend **Klinik MedChart** dalam **PHP 8.2+ / Laravel (11/12/13) MVC** dengan database **MySQL** dan struktur rekam medis mengacu pada **OpenEMR**.

> **Catatan Lingkungan Pratinjau:** Runtime pratinjau langsung di AI Studio berjalan di atas Node.js/Express (karena PHP & Composer tidak terpasang di kontainer ini). Seluruh kode PHP Laravel di bawah ini telah ditulis ulang secara utuh agar dapat langsung dijalankan pada server PHP/Laravel + MySQL Anda.

## Fitur Utama
1. **Registrasi Pasien & Papan Antrean** (`Patient`, `Queue`, `Department`) — pembuatan No. RM (`MRN-YYYYMMDD-XXXX`) otomatis dan penguncian baris `lockForUpdate()` agar nomor antrean harian aman dari race condition.
2. **Rekam Medis Referensi OpenEMR** (`Encounter`, `VitalSign`, `SoapNote`, `PatientIssue`, `Prescription`) — lengkap dengan perhitungan IMT (`bmi`) otomatis dan daftar masalah/alergi/obat rutin pasien.
3. **Layanan Medis & Lembar Biaya** (`MedicalService`, `EncounterService`) — katalog tarif tindakan, diskon, status penagihan (`unbilled`/`paid`), dan total kunjungan.
4. **Dukungan Klinis Gemini** (`ClinicAiController`) — saran kode ICD-10, prioritas triase, tinjauan klinis kunjungan, dan ringkasan rekam medis melalui `Http` client Laravel.

## Cara Menjalankan di Lokal / Server PHP
```bash
composer create-project laravel/laravel klinik-medchart
# Salin seluruh isi folder laravel/ ke dalam proyek Laravel Anda
cp .env.example .env
php artisan key:generate
php artisan install:api
php artisan migrate --seed
php artisan serve
```
