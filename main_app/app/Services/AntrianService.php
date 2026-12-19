<?php

namespace App\Services;

use App\Exceptions\BisnisException;
use App\Models\Antrian;
use App\Models\Appointment;
use App\Models\Encounter;
use App\Models\RiwayatAntrian;
use App\Models\Schedule;
use App\Models\Slot;
use App\Models\UserPegawai;
use App\Support\StatusAntrian;
use App\Support\StatusPendaftaran;
use Illuminate\Support\Facades\DB;

class AntrianService
{
    public function ubahStatus(
        Antrian $antrian,
        StatusAntrian $ke,
        ?UserPegawai $oleh = null,
        bool $konfirmasi = false,
        ?string $alasan = null,
    ): Antrian {
        return DB::transaction(function () use ($antrian, $ke, $oleh, $konfirmasi, $alasan) {
            $a = Antrian::with('pendaftaran')->lockForUpdate()->findOrFail($antrian->id_antrian);
            $dari = $a->status_antrian;
            $p = $a->pendaftaran;

            if ($dari === $ke) {
                throw new BisnisException("Antrian sudah berstatus {$ke->label()}.", 409, 'STATUS_SAMA');
            }
            if (! in_array($ke, $dari->bolehKe(), true)) {
                throw new BisnisException(
                    "Status tidak dapat diubah dari {$dari->label()} ke {$ke->label()}.",
                    422,
                    'TRANSISI_TIDAK_VALID'
                );
            }
            if ($ke === StatusAntrian::Dibatalkan && ! $konfirmasi) {
                throw new BisnisException('Pembatalan antrian memerlukan konfirmasi.', 422, 'KONFIRMASI_DIPERLUKAN');
            }
            if ($ke === StatusAntrian::Dipanggil && $p->status_pendaftaran !== StatusPendaftaran::Tervalidasi) {
                throw new BisnisException(
                    'Pasien belum check-in. Lakukan validasi pendaftaran sebelum memanggil.',
                    422,
                    'BELUM_CHECKIN'
                );
            }

            $perubahan = ['status_antrian' => $ke];

            switch ($ke) {
                case StatusAntrian::Dilayani:
                    $jadwal = Schedule::findOrFail($a->id_jadwal);
                    Encounter::firstOrCreate(['id_appointment' => $p->id_appointment], [
                        'id_pasien' => $p->id_pasien,
                        'id_practitioner' => $jadwal->id_practitioner,
                        'id_location' => $jadwal->id_location,
                        'alasan_kunjungan' => $p->appointment?->deskripsi,
                        'status' => 'in-progress',
                        'jenis_encounter' => 'ambulatory',
                        'waktu_mulai' => now(),
                    ]);
                    break;

                case StatusAntrian::Selesai:
                    $perubahan['waktu_selesai'] = now();
                    $p->update(['status_pendaftaran' => StatusPendaftaran::Selesai]);
                    Appointment::where('id_appointment', $p->id_appointment)->update(['status' => 'fulfilled']);
                    Encounter::where('id_appointment', $p->id_appointment)
                        ->update(['status' => 'finished', 'waktu_selesai' => now()]);
                    break;

                case StatusAntrian::Dibatalkan:
                    $perubahan['waktu_selesai'] = now();
                    $p->update([
                        'status_pendaftaran' => StatusPendaftaran::Dibatalkan,
                        'waktu_batal' => now(),
                        'alasan_batal' => $alasan ?: 'Dibatalkan petugas',
                    ]);
                    Appointment::where('id_appointment', $p->id_appointment)->update(['status' => 'cancelled']);
                    Encounter::where('id_appointment', $p->id_appointment)->where('status', 'in-progress')
                        ->update(['status' => 'cancelled', 'waktu_selesai' => now()]);
                    $idSlot = Appointment::where('id_appointment', $p->id_appointment)->value('id_slot');
                    Slot::find($idSlot)?->refreshStatus();
                    break;

                default:
                    break;
            }

            $a->update($perubahan);
            $this->catat($a, $ke, $oleh);

            return $a->load(Antrian::RELASI);
        });
    }

    /** Panggil ulang: status tetap Dipanggil, tetapi dicatat di riwayat. */
    public function panggilUlang(Antrian $antrian, UserPegawai $oleh): Antrian
    {
        return DB::transaction(function () use ($antrian, $oleh) {
            $a = Antrian::lockForUpdate()->findOrFail($antrian->id_antrian);
            if ($a->status_antrian !== StatusAntrian::Dipanggil) {
                throw new BisnisException('Panggil ulang hanya tersedia setelah pasien dipanggil.', 422, 'BELUM_DIPANGGIL');
            }
            $this->catat($a, StatusAntrian::Dipanggil, $oleh);

            return $a->load(Antrian::RELASI);
        });
    }

    /** Lewati: giliran ditunda (status dilewati; di tampilan tetap "Menunggu"), bukan pembatalan. */
    public function lewati(Antrian $antrian, UserPegawai $oleh): Antrian
    {
        return DB::transaction(function () use ($antrian, $oleh) {
            $a = Antrian::lockForUpdate()->findOrFail($antrian->id_antrian);
            if (! in_array($a->status_antrian, [StatusAntrian::Menunggu, StatusAntrian::Dipanggil], true)) {
                throw new BisnisException('Hanya antrian menunggu atau dipanggil yang dapat dilewati.', 422, 'TIDAK_BISA_DILEWATI');
            }
            $a->update(['status_antrian' => StatusAntrian::Dilewati]);
            $this->catat($a, StatusAntrian::Dilewati, $oleh);

            return $a->load(Antrian::RELASI);
        });
    }

    /** Antrian berikutnya yang sudah check-in pada satu poli. */
    public function berikutnya(int $idLayanan, string $tanggal): ?Antrian
    {
        return Antrian::query()
            ->join('schedule', 'schedule.id_jadwal', '=', 'antrian.id_jadwal')
            ->join('pendaftaran', 'pendaftaran.id_pendaftaran', '=', 'antrian.id_pendaftaran')
            ->where('schedule.id_healthcare_service', $idLayanan)
            ->where('antrian.tanggal_antrian', $tanggal)
            ->whereIn('antrian.status_antrian', [StatusAntrian::Menunggu->value, StatusAntrian::Dilewati->value])
            ->where('pendaftaran.status_pendaftaran', StatusPendaftaran::Tervalidasi->value)
            ->orderByRaw("case when antrian.status_antrian = 'dilewati' then 1 else 0 end")
            ->orderBy('antrian.nomor_urut')
            ->select('antrian.*')
            ->first();
    }

    /** Posisi & kondisi antrian satu poli untuk tampilan "Antrian aktif". */
    public function infoPoli(Antrian $antrian): array
    {
        $dasar = fn () => Antrian::query()
            ->whereHas('jadwal', fn ($q) => $q->where('id_healthcare_service', $antrian->jadwal->id_healthcare_service))
            ->where('tanggal_antrian', $antrian->tanggal_antrian);

        $menunggu = [StatusAntrian::Menunggu->value, StatusAntrian::Dilewati->value, StatusAntrian::Dipanggil->value];
        $didepan = $dasar()->whereIn('status_antrian', $menunggu)
            ->where('nomor_urut', '<', $antrian->nomor_urut)
            ->orderByDesc('nomor_urut')->limit(3)->pluck('kode_antrian')->reverse()->values()->all();

        return [
            'urutan' => [...$didepan, $antrian->kode_antrian],
            'sedang_dipanggil' => $dasar()->where('status_antrian', StatusAntrian::Dipanggil->value)
                ->orderBy('nomor_urut')->pluck('kode_antrian')->all(),
            'sedang_diperiksa' => $dasar()->where('status_antrian', StatusAntrian::Dilayani->value)
                ->orderBy('nomor_urut')->pluck('kode_antrian')->all(),
            'sebelum_anda' => $dasar()->whereIn('status_antrian', $menunggu)
                ->where('nomor_urut', '<', $antrian->nomor_urut)->count(),
            'diperbarui' => now()->toIso8601String(),
        ];
    }

    private function catat(Antrian $a, StatusAntrian $status, ?UserPegawai $oleh): void
    {
        RiwayatAntrian::create([
            'id_antrian' => $a->id_antrian,
            'status' => $status->value,
            'waktu_perubahan' => now(),
            'diubah_oleh' => $oleh?->id_users_pegawai ?? 0,
        ]);
    }
}
