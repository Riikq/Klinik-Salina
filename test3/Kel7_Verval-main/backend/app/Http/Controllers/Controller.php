<?php
namespace App\Http\Controllers;

use App\Traits\ApiResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

abstract class Controller
{
    use ApiResponse;

    /** Aturan bisnis dilanggar -> 422 dengan nama field. */
    protected function gagal(string $field, string $pesan): never { throw ValidationException::withMessages([$field => $pesan]); }

    /** id_practitioner dari akun yang login (pencatat tindakan). */
    protected function pr(): int
    {
        $id = auth()->user()->id_practitioner;
        if (!$id) $this->gagal('akun', 'Akun Anda belum terhubung ke data practitioner (users_pegawai.id_practitioner).');
        return (int) $id;
    }

    protected function lokasiIgd(): ?int
    {
        return DB::table('location')->whereIn(DB::raw('lower(jenis_lokasi)'), config('salina.lokasi.igd'))->value('id_location');
    }

    protected function encBuat(int $pasien, string $jenis, ?int $lokasi, string $alasan, ?int $appointment = null): int
    {
        return DB::table('encounter')->insertGetId([
            'fhir_id' => (string) Str::uuid(), 'id_pasien' => $pasien, 'id_practitioner' => $this->pr(), 'id_location' => $lokasi, 'id_appointment' => $appointment,
            'status' => config('salina.encounter.status.aktif'), 'jenis_encounter' => config("salina.encounter.jenis.$jenis"), 'waktu_mulai' => now(), 'alasan_kunjungan' => $alasan,
        ]);
    }

    protected function encSelesai(int $idEnc): void
    {
        DB::table('encounter')->where('id_encounter', $idEnc)->update(['status' => config('salina.encounter.status.selesai'), 'waktu_selesai' => now()]);
    }
}
