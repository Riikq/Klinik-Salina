# Klinik Salina — Implementasi Terpadu PHP Laravel MVC + MySQL

Folder ini berisi implementasi terpadu **Klinik Salina** dalam **PHP 8.2+ / Laravel 12 MVC** dengan database **MySQL**, menggabungkan tiga modul utama menjadi satu aplikasi klinis:

1. **Antrean & Pendaftaran (Tree 2 — `Salina\`)**
   - Pendaftaran online 4 langkah (`LayananController`, `PendaftaranController`) dengan nomor booking `SLN-DDMMYY-NNN` dan manajemen slot praktik (`Schedule`, `Slot`).
   - Portal Pasien (`PortalController`) menggunakan No. RM / Kode `SLN-` + Tanggal Lahir, antrean real-time, serta pengajuan perubahan data (`Task`).
   - Validasi Check-In Resepsionis (identitas, kesesuaian kunjungan, BPJS aktif) dan papan antrean (`AntrianController`, `QueueController` dengan `lockForUpdate()`).

2. **Pelayanan Medis & Hak Akses (Tree 3 — `LayananMedis\`)**
   - **IGD & Triase (`IgdTriageController`, `Triase`)**: saran triase otomatis **BVA-1** (Merah/Kuning/Hijau/Hitam), pencatatan `penentu_klinis`, wajib `alasan_override` jika berbeda dari saran sistem, dan disposisi.
   - **Rawat Jalan (`RawatJalanController`)**: penyelesaian konsultasi poli yang langsung tersinkronisasi ke `Encounter`, `VitalSign`, `SoapNote`, `PatientIssue`, `Prescription`, dan `EncounterService` OpenEMR.
   - **Rawat Inap & Kamar Bed (`KamarBedController`, `RawatInapController`, `Bed`)**: peta bed 4-status **ST-1** (`Kosong`, `Terisi`, `Dibersihkan`, `Pemeliharaan`), kalkulasi **BOR (%)** & **ALOS**, admisi/rencana pulang/pulang/mutasi, serta **CPPT (SOAP)** append-only.
   - **Ruang Operasi (`RuangOperasiController`, `Jadwal`)**: deteksi bentrok ruang OK & dokter bedah (`beririsan` dengan batas bersebelahan diizinkan), **Surgical Safety Checklist**, dan alur status linear hingga `laporan_operasi`.
   - **Hak Akses & Audit (`HakAksesController`, `CekAkses`, `Audit`)**: matriks izin per pegawai yang dikelola Manager dan pencatatan `audit_log_medis` before/after.

3. **Rekam Medis OpenEMR & Tarif (Tree 1 — `Api\`)**
   - Grafik pasien longitudinal (`patient_data`, `form_encounter`, `form_vitals` + BMI, `form_soap`, `lists`, `prescriptions`) dan lembar biaya (`MedicalService`, `EncounterService`).
   - Dukungan keputusan klinis Gemini (`ClinicAiController`).

## Cara Menjalankan di Lokal / Server PHP
```bash
composer create-project laravel/laravel klinik-salina
# Salin seluruh isi folder laravel/ ke dalam proyek Laravel Anda
cp .env.example .env
php artisan key:generate
php artisan install:api
php artisan migrate --seed
php artisan serve
```
