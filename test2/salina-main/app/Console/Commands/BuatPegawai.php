<?php

namespace App\Console\Commands;

use App\Models\UserPegawai;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

class BuatPegawai extends Command
{
    protected $signature = 'salina:buat-pegawai
        {nama_pengguna : Nama pengguna untuk login}
        {--jabatan=resepsionis : Isi kolom jabatan}
        {--email= : Email (opsional)}
        {--practitioner= : id_practitioner (opsional)}
        {--reset : Ganti kata sandi akun yang sudah ada}
        {--sql : Hanya cetak perintah SQL INSERT/UPDATE (untuk dijalankan di konsol database Railway)}';
    protected $description = 'Membuat/mengganti kata sandi akun di tabel users_pegawai. Kata sandi diketik saat diminta, tidak disimpan di kode.';

    public function handle(): int
    {
        $nama = $this->argument('nama_pengguna');
        $sandi = $this->secret('Kata sandi (min. 10 karakter)');
        if (strlen((string) $sandi) < 10 || $sandi !== $this->secret('Ulangi kata sandi')) {
            $this->error('Kata sandi kurang dari 10 karakter atau tidak sama.');

            return self::FAILURE;
        }
        $hash = Hash::make($sandi);

        if ($this->option('sql')) {
            $q = fn ($v) => $v === null || $v === '' ? 'NULL' : "'".str_replace("'", "''", $v)."'";
            $this->line($this->option('reset')
                ? "UPDATE users_pegawai SET password_hash = {$q($hash)}, status_akun = 'aktif' WHERE nama_pengguna = {$q($nama)};"
                : "INSERT INTO users_pegawai (id_practitioner, nama_pengguna, password_hash, email, jabatan, status_akun, created_at) VALUES ({$q($this->option('practitioner'))}, {$q($nama)}, {$q($hash)}, {$q($this->option('email'))}, {$q($this->option('jabatan'))}, 'aktif', NOW());");

            return self::SUCCESS;
        }

        $user = UserPegawai::where('nama_pengguna', $nama)->first();
        if ($user && ! $this->option('reset')) {
            $this->error('Akun sudah ada. Tambahkan --reset untuk mengganti kata sandinya.');

            return self::FAILURE;
        }
        if (! $user && $this->option('reset')) {
            $this->error('Akun tidak ditemukan.');

            return self::FAILURE;
        }

        if ($user) {
            $user->update(['password_hash' => $hash, 'status_akun' => 'aktif']);
        } else {
            UserPegawai::create([
                'id_practitioner' => $this->option('practitioner') ?: null,
                'nama_pengguna' => $nama,
                'password_hash' => $hash,
                'email' => $this->option('email') ?: null,
                'jabatan' => $this->option('jabatan'),
                'status_akun' => 'aktif',
            ]);
        }
        $this->info("Akun {$nama} siap dipakai.");

        return self::SUCCESS;
    }
}
