<?php

namespace App\Http\Controllers\Pasien;

use App\Exceptions\BisnisException;
use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\Pendaftaran;
use App\Services\PasienService;
use Illuminate\Http\Request;

/**
 * Masuk ke "Ruang Pasien". Identitas: nomor rekam medis ATAU kode pendaftaran + tanggal lahir.
 * Catatan keamanan: ini bukan kata sandi. Cocok untuk demo/klinik kecil; untuk produksi sungguhan
 * pertimbangkan OTP WhatsApp (lihat README).
 */
class AuthController extends Controller
{
    public function __construct(private PasienService $service)
    {
    }

    public function login(Request $request)
    {
        $d = $request->validate([
            'identitas' => ['required', 'string', 'max:50'],
            'tanggal_lahir' => ['required', 'date_format:Y-m-d'],
        ]);

        $kunci = strtoupper(trim($d['identitas']));

        $pasien = str_starts_with($kunci, 'SLN-')
            ? Pendaftaran::with('pasien')->where('kode_pendaftaran', $kunci)->first()?->pasien
            : Patient::where('nomor_rekam_medis', $kunci)->first();

        // Pesan sama untuk semua kegagalan (hindari menebak nomor rekam medis).
        if (! $pasien || $pasien->status !== 'active' || $pasien->tanggal_lahir !== $d['tanggal_lahir']) {
            throw new BisnisException('Nomor RM / kode pendaftaran atau tanggal lahir tidak cocok.', 401, 'KREDENSIAL_SALAH');
        }

        return response()->json([
            'token' => $pasien->createToken('pasien', ['pasien'], now()->addHours(12))->plainTextToken,
            'token_type' => 'Bearer',
            'pasien' => $this->service->profil($pasien),
        ]);
    }

    public function me(Request $request)
    {
        return response()->json(['data' => $this->service->profil($request->user())]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Berhasil keluar.']);
    }
}
