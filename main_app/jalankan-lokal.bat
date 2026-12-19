@echo off
REM Menjalankan Klinik Salina di komputer Windows (database SQLite lokal kosong; isi data klinik lewat tabel, lihat README).
REM Prasyarat: PHP 8.2+ dan Composer sudah terpasang dan ada di PATH.
cd /d "%~dp0"

if not exist .env copy .env.example .env >nul
if not exist database\database.sqlite type nul > database\database.sqlite

if not exist vendor (
  call composer install
  if errorlevel 1 goto gagal
)

findstr /b /c:"APP_KEY=base64" .env >nul
if errorlevel 1 (
  php artisan key:generate --force
)

php artisan migrate --force
if errorlevel 1 goto gagal

php artisan tinker --execute="exit(App\Models\UserPegawai::count() > 0 ? 0 : 1);" >nul 2>nul
if errorlevel 1 (
  echo.
  echo Belum ada akun di tabel users_pegawai. Buat akun petugas pertama:
  set /p NAMA=Nama pengguna: 
  php artisan salina:buat-pegawai %NAMA% --jabatan=admin
)
php artisan salina:generate-jadwal --hari=14

echo.
echo Buka http://localhost:8000 di browser. Tekan Ctrl+C untuk berhenti.
php artisan serve
goto selesai

:gagal
echo.
echo Terjadi kesalahan. Baca pesan di atas.
pause
:selesai
