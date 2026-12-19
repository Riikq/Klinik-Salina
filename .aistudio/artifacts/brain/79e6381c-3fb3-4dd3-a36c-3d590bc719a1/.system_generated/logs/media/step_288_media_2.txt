<?php
namespace App\Console\Commands;

use App\Support\Enum;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SalinaBuatAkun extends Command
{
    protected $signature = 'salina:buat-akun {email} {nama} {password} {--jabatan=Manager Umum} {--practitioner= : id_practitioner yang sudah ada}';
    protected $description = 'Membuat akun login (users_pegawai) beserta semua izin modul Layanan Medis. Tidak menimpa akun yang sudah ada.';

    public function handle(): int
    {
        $email = $this->argument('email');
        if (DB::table('users_pegawai')->where('email', $email)->exists()) { $this->error('Email sudah terdaftar. Tidak ada yang diubah.'); return 1; }
        DB::transaction(function () use ($email) {
            $nama = $this->argument('nama');
            $idPr = $this->option('practitioner') ?: DB::table('practitioner')->insertGetId([
                'fhir_id' => (string) Str::uuid(), 'nama_depan' => Str::before($nama, ' '), 'nama_belakang' => Str::contains($nama, ' ') ? Str::after($nama, ' ') : '-', 'nama_lengkap' => $nama,
                'status' => Enum::pilih('practitioner', 'status', 'aktif'), 'created_at' => now(), 'updated_at' => now()]);
            $id = DB::table('users_pegawai')->insertGetId([
                'id_practitioner' => $idPr, 'nama_pengguna' => $nama, 'password_hash' => password_hash($this->argument('password'), PASSWORD_BCRYPT), 'email' => $email,
                'jabatan' => $this->option('jabatan'), 'status_akun' => Enum::pilih('users_pegawai', 'status_akun', 'aktif'), 'created_at' => now()]);
            foreach ([['igd', 'akses', 'IGD_AKSES', 'Akses IGD & Triase'], ['rawat_jalan', 'akses', 'RAJAL_AKSES', 'Akses Rawat Jalan'], ['rawat_inap', 'akses', 'RANAP_AKSES', 'Akses Rawat Inap & Bed'],
                     ['ruang_operasi', 'akses', 'OK_AKSES', 'Akses Ruang Operasi'], ['ruang_operasi', 'validasi', 'OK_VALIDASI', 'Validasi tindakan Ruang Operasi']] as [$m, $j, $k, $n]) {
                DB::table('custom_access_permissions')->insert(['id_users_pegawai' => $id, 'kode_permission' => $k, 'nama_permission' => $n, 'modul' => $m, 'jenis_akses' => $j]);
            }
        });
        $this->info("Akun dibuat: $email"); return 0;
    }
}
