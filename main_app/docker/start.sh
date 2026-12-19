#!/bin/sh
set -e
cd /var/www/html

# Railway memberi port lewat $PORT
PORT="${PORT:-8080}"
sed -ri "s/Listen [0-9]+/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

php artisan config:clear
php artisan migrate --force
# Buat jadwal 14 hari ke depan sekarang juga (selanjutnya otomatis tiap malam lewat scheduler)
php artisan salina:generate-jadwal --hari=14 || true
php artisan salina:cek-db || true
php artisan config:cache
php artisan route:cache

# Scheduler Laravel berjalan di latar belakang (generate jadwal harian)
php artisan schedule:work >/dev/null 2>&1 &

exec apache2-foreground
