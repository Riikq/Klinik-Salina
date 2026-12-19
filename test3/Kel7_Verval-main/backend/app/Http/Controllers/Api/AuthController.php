<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pegawai;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Auth, RateLimiter};

class AuthController extends Controller
{
    private function profil(Pegawai $u): array
    {
        return ['id' => $u->id_users_pegawai, 'nama' => $u->nama_pengguna, 'email' => $u->email, 'jabatan' => $u->jabatan,
            'manager' => $u->isManager(), 'modul' => $u->modul(), 'validasi_operasi' => $u->bolehValidasi()];
    }

    public function login(Request $r)
    {
        $c = $r->validate(['email' => 'required|email', 'password' => 'required|string']);
        $kunci = 'login:' . strtolower($c['email']) . '|' . $r->ip();
        if (RateLimiter::tooManyAttempts($kunci, 5)) {
            return $this->errorResponse('Terlalu banyak percobaan. Coba lagi dalam ' . RateLimiter::availableIn($kunci) . ' detik.', null, 429);
        }
        $u = Pegawai::where('email', $c['email'])->first();
        $aktif = $u && !preg_match('/non|inaktif|inactive|suspend|blok|block|disable/i', (string) $u->status_akun);
        // password_verify langsung: mendukung hash bcrypt berawalan $2a/$2b/$2y dari aplikasi tim lain (NFR-SC-01)
        if (!$u || !$aktif || !password_verify($c['password'], (string) $u->password_hash)) {
            RateLimiter::hit($kunci, 60);
            return $this->errorResponse('Email atau kata sandi salah, atau akun tidak aktif.', null, 401);
        }
        RateLimiter::clear($kunci);
        Auth::setUser($u);
        $token = $u->createToken('salina-medis', ['*'], now()->addHours(8))->plainTextToken;
        Audit::catat('LOGIN', 'users_pegawai', $u->id_users_pegawai);
        return $this->successResponse(['token' => $token, 'token_type' => 'Bearer', 'user' => $this->profil($u)], 'Login berhasil');
    }

    public function me(Request $r) { return $this->successResponse($this->profil($r->user()), 'Profil pengguna'); }

    public function logout(Request $r)
    {
        Audit::catat('LOGOUT', 'users_pegawai', $r->user()->id_users_pegawai);
        $r->user()->currentAccessToken()->delete();
        return $this->successResponse(null, 'Logout berhasil');
    }
}
