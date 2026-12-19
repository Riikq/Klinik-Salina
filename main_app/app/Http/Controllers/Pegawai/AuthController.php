<?php

namespace App\Http\Controllers\Pegawai;

use App\Exceptions\BisnisException;
use App\Http\Controllers\Controller;
use App\Models\UserPegawai;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $d = $request->validate([
            'nama_pengguna' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $user = UserPegawai::where('nama_pengguna', $d['nama_pengguna'])->first();

        // Pesan sama untuk pengguna tak dikenal dan kata sandi salah (hindari enumerasi akun).
        if (! $user || ! Hash::check($d['password'], $user->password_hash)) {
            throw new BisnisException('Nama pengguna atau kata sandi salah.', 401, 'KREDENSIAL_SALAH');
        }
        if (! $user->aktif()) {
            throw new BisnisException('Akun tidak aktif. Hubungi administrator.', 403, 'AKUN_TIDAK_AKTIF');
        }

        return response()->json([
            'token' => $user->createToken('pegawai', ['pegawai'], now()->addHours(12))->plainTextToken,
            'token_type' => 'Bearer',
            'pegawai' => $this->profil($user),
        ]);
    }

    public function me(Request $request)
    {
        return response()->json(['data' => $this->profil($request->user())]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Berhasil keluar.']);
    }

    private function profil(UserPegawai $u): array
    {
        return [
            'id' => $u->id_users_pegawai,
            'nama_pengguna' => $u->nama_pengguna,
            'email' => $u->email,
            'jabatan' => $u->jabatan,
            'izin' => $u->aksesPenuh() ? ['*'] : $u->izin()->pluck('kode_permission')->all(),
        ];
    }
}
