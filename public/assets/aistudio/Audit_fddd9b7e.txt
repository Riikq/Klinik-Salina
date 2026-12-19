<?php
namespace App\Support;

use Illuminate\Support\Facades\{Auth, DB, Log};

/** FR-AUD-02: audit trail (waktu + identitas pengguna). Kegagalan pencatatan tidak menggagalkan proses utama. */
class Audit
{
    public static function catat(string $aktivitas, ?string $tabel = null, $idRecord = null, ?int $pasien = null, ?int $enc = null, $sebelum = null, $sesudah = null, ?string $ket = null): void
    {
        try {
            DB::table('audit_log_medis')->insert([
                'id_users_pegawai' => Auth::id(), 'id_pasien' => $pasien, 'id_encounter' => $enc, 'nama_tabel' => $tabel ?? '-',
                'id_record' => $idRecord !== null ? (string) $idRecord : null, 'jenis_aktivitas' => substr($aktivitas, 0, 50),
                'data_sebelum' => $sebelum !== null ? json_encode($sebelum) : null, 'data_sesudah' => $sesudah !== null ? json_encode($sesudah) : null,
                'waktu_aktivitas' => now(), 'keterangan' => trim(($ket ?? '') . ' [ip ' . request()->ip() . ']'),
            ]);
        } catch (\Throwable $e) {
            Log::warning('Audit gagal dicatat: ' . $e->getMessage());
        }
    }
}
