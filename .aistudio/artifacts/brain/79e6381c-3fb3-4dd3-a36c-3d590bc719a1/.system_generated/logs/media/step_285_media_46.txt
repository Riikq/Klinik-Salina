<?php

use App\Http\Controllers\Pasien\AuthController as PasienAuth;
use App\Http\Controllers\Pasien\PortalController;
use App\Http\Controllers\Pegawai\AuthController;
use App\Http\Controllers\Publik\LayananController;
use App\Http\Controllers\Publik\PendaftaranController as PendaftaranPublik;
use App\Http\Controllers\Resepsionis\AntrianController;
use App\Http\Controllers\Resepsionis\DashboardController;
use App\Http\Controllers\Resepsionis\JadwalController;
use App\Http\Controllers\Resepsionis\PasienController;
use App\Http\Controllers\Resepsionis\ValidasiController;
use App\Http\Middleware\CekIzin;
use App\Http\Middleware\ForceJson;
use App\Http\Middleware\PastikanPasien;
use App\Http\Middleware\PastikanPegawai;
use Illuminate\Support\Facades\Route;

Route::middleware(ForceJson::class)->group(function () {

    // ---- Publik: alur pendaftaran pasien (4 langkah) ----
    Route::middleware('throttle:60,1')->group(function () {
        Route::get('layanan', [LayananController::class, 'index']);
        Route::get('layanan/{layanan}/tanggal', [LayananController::class, 'tanggal']);
        Route::get('layanan/{layanan}/dokter', [LayananController::class, 'dokter']);
        Route::get('jadwal/{jadwal}/slot', [LayananController::class, 'slot']);
    });
    Route::post('pendaftaran', [PendaftaranPublik::class, 'store'])->middleware('throttle:20,1');
    Route::post('pendaftaran/verifikasi-pasien', [PendaftaranPublik::class, 'verifikasiPasien'])->middleware('throttle:10,1');
    Route::middleware('throttle:30,1')->group(function () {
        Route::get('pendaftaran/{kode}', [PendaftaranPublik::class, 'show']);
        Route::post('pendaftaran/{kode}/batal', [PendaftaranPublik::class, 'batal']);
    });

    // ---- Ruang Pasien ----
    Route::post('pasien/login', [PasienAuth::class, 'login'])->middleware('throttle:10,1');

    Route::middleware(['auth:sanctum', PastikanPasien::class])->prefix('pasien')->group(function () {
        Route::get('me', [PasienAuth::class, 'me']);
        Route::post('logout', [PasienAuth::class, 'logout']);
        Route::get('beranda', [PortalController::class, 'beranda']);
        Route::get('kunjungan', [PortalController::class, 'kunjungan']);
        Route::get('kunjungan/{kode}', [PortalController::class, 'detail']);
        Route::post('kunjungan/{kode}/batal', [PortalController::class, 'batal'])->middleware('throttle:10,1');
        Route::post('perubahan-data', [PortalController::class, 'ajukanPerubahan'])->middleware('throttle:5,1');
    });

    // ---- Pegawai ----
    Route::post('pegawai/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

    Route::middleware(['auth:sanctum', PastikanPegawai::class])->group(function () {
        Route::get('pegawai/me', [AuthController::class, 'me']);
        Route::post('pegawai/logout', [AuthController::class, 'logout']);

        Route::prefix('resepsionis')->group(function () {
            Route::middleware(CekIzin::class.':antrian.lihat')->group(function () {
                Route::get('dashboard', DashboardController::class);
                Route::get('antrian', [AntrianController::class, 'index']);
                Route::get('antrian/{antrian}', [AntrianController::class, 'show']);
            });

            Route::middleware(CekIzin::class.':antrian.kelola')->group(function () {
                Route::post('antrian/{antrian}/panggil', [AntrianController::class, 'panggil']);
                Route::post('antrian/{antrian}/panggil-ulang', [AntrianController::class, 'panggilUlang']);
                Route::post('antrian/{antrian}/lewati', [AntrianController::class, 'lewati']);
                Route::patch('antrian/{antrian}/status', [AntrianController::class, 'ubahStatus']);
                Route::post('layanan/{layanan}/panggil-berikutnya', [AntrianController::class, 'panggilBerikutnya']);
            });

            Route::middleware(CekIzin::class.':pendaftaran.validasi')->group(function () {
                Route::get('pendaftaran/cari', [ValidasiController::class, 'cari']);
                Route::post('pendaftaran/{pendaftaran}/validasi', [ValidasiController::class, 'validasi']);
            });

            Route::middleware(CekIzin::class.':pasien.lihat')->group(function () {
                Route::get('pasien', [PasienController::class, 'index']);
                Route::get('pasien/{pasien}', [PasienController::class, 'show']);
            });

            Route::middleware(CekIzin::class.':pasien.kelola')->group(function () {
                Route::post('pasien', [PasienController::class, 'store']);
                Route::patch('pasien/{pasien}', [PasienController::class, 'update']);
                Route::post('perubahan-data/{permintaan}/selesai', [PasienController::class, 'selesaikanPermintaan']);
            });

            Route::middleware(CekIzin::class.':jadwal.lihat')->group(function () {
                Route::get('jadwal', JadwalController::class);
                Route::get('jadwal/{jadwal}/slot', [JadwalController::class, 'slot']);
            });
        });
    });
});
