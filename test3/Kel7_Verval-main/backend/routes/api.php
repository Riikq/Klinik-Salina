<?php
use App\Http\Controllers\Api\{AuthController, DashboardController, HakAksesController, IgdTriageController, KamarBedController, PelayananMedisController, RawatInapController, RawatJalanController, ReferensiController, RuangOperasiController};
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'success', 'message' => 'Modul Pelayanan Medis aktif']));
Route::post('/auth/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/dashboard', [DashboardController::class, 'index']);

    Route::prefix('referensi')->group(function () {
        Route::get('/pasien', [ReferensiController::class, 'pasien']);
        Route::get('/practitioner', [ReferensiController::class, 'practitioner']);
        Route::get('/obat', [ReferensiController::class, 'obat']);
        Route::get('/lokasi', [ReferensiController::class, 'lokasi']);
    });

    Route::prefix('igd')->middleware('akses:igd')->group(function () {
        Route::post('/saran-triase', [IgdTriageController::class, 'saran']);
        Route::get('/', [IgdTriageController::class, 'index']);
        Route::post('/', [IgdTriageController::class, 'store']);
        Route::get('/{id}', [IgdTriageController::class, 'show']);
        Route::patch('/{id}/disposisi', [IgdTriageController::class, 'updateDisposisi']);
    });

    Route::prefix('rawat-jalan')->middleware('akses:rawat_jalan')->group(function () {
        Route::get('/', [RawatJalanController::class, 'index']);
        Route::get('/{id}', [RawatJalanController::class, 'show']);
        Route::post('/{id}/panggil', [RawatJalanController::class, 'panggil']);
        Route::post('/{id}/mulai', [RawatJalanController::class, 'mulai']);
        Route::post('/{id}/selesai', [RawatJalanController::class, 'selesai']);
    });

    Route::middleware('akses:rawat_inap')->group(function () {
        Route::get('/kamar-bed', [KamarBedController::class, 'index']);
        Route::patch('/kamar-bed/{id}/status', [KamarBedController::class, 'updateStatus']);
        Route::prefix('rawat-inap')->group(function () {
            Route::get('/', [RawatInapController::class, 'index']);
            Route::post('/admisi', [RawatInapController::class, 'admisi']);
            Route::get('/{id}', [RawatInapController::class, 'show']);
            Route::patch('/{id}/rencana-pulang', [RawatInapController::class, 'rencanaPulang']);
            Route::patch('/{id}/pulang', [RawatInapController::class, 'pulang']);
            Route::patch('/{id}/mutasi', [RawatInapController::class, 'mutasi']);
            Route::get('/{id}/cppt', [RawatInapController::class, 'cpptIndex']);
            Route::post('/{id}/cppt', [RawatInapController::class, 'cpptStore']);
        });
    });

    Route::prefix('ruang-operasi')->middleware('akses:ruang_operasi')->group(function () {
        Route::get('/', [RuangOperasiController::class, 'index']);
        Route::get('/cek-bentrok', [RuangOperasiController::class, 'cek']);
        Route::post('/', [RuangOperasiController::class, 'store']);
        Route::get('/{id}', [RuangOperasiController::class, 'show']);
        Route::patch('/{id}', [RuangOperasiController::class, 'update']);
        Route::patch('/{id}/checklist', [RuangOperasiController::class, 'checklist']);
        Route::patch('/{id}/status', [RuangOperasiController::class, 'updateStatus']);
    });

    Route::prefix('hak-akses')->middleware('akses:manager')->group(function () {
        Route::get('/', [HakAksesController::class, 'index']);
        Route::put('/{id}', [HakAksesController::class, 'update']);
    });
    Route::get('/audit-log', [HakAksesController::class, 'auditLog'])->middleware('akses:manager');

    Route::get('/pelayanan-medis/riwayat/{noRm}', [PelayananMedisController::class, 'riwayat']);
});
