<?php

use Illuminate\Support\Facades\Schedule;

// Jadwal dokter & slot selalu tersedia 14 hari ke depan (idempoten).
// Dijalankan oleh `php artisan schedule:work` yang dinyalakan di docker/start.sh.
Schedule::command('salina:generate-jadwal --hari=14')->dailyAt('00:05');
