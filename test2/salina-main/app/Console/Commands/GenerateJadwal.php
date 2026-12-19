<?php

namespace App\Console\Commands;

use App\Models\Schedule;
use App\Models\Slot;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class GenerateJadwal extends Command
{
    protected $signature = 'salina:generate-jadwal {--hari=14 : Jumlah hari ke depan (termasuk hari ini)}';
    protected $description = 'Meneruskan pola jadwal dokter mingguan dari tabel schedule dan membuat slot (idempoten).';

    public function handle(): int
    {
        $hari = max(1, (int) $this->option('hari'));
        $hariIni = Carbon::today();
        $akhir = $hariIni->copy()->addDays($hari - 1);

        // Pola = kombinasi dokter + poli + hari-dalam-minggu + jam yang pernah dijadwalkan dalam 4 minggu terakhir.
        $contoh = Schedule::with(['practitioner', 'healthcareService'])
            ->whereBetween('tanggal', [$hariIni->copy()->subDays(28)->toDateString(), $akhir->toDateString()])
            ->where('status', 'active')
            ->whereNotNull('id_practitioner')->whereNotNull('id_healthcare_service')
            ->get()
            ->filter(fn ($j) => $j->practitioner?->status === 'active' && $j->healthcareService?->status === 'active');

        $pola = $contoh->unique(fn ($j) => implode('|', [
            $j->id_practitioner, $j->id_healthcare_service, $j->id_location,
            Carbon::parse($j->tanggal)->dayOfWeekIso, substr($j->waktu_mulai, 0, 5), substr($j->waktu_selesai, 0, 5),
        ]));

        $baru = 0;
        for ($i = 0; $i < $hari; $i++) {
            $tanggal = $hariIni->copy()->addDays($i);
            foreach ($pola as $j) {
                if (Carbon::parse($j->tanggal)->dayOfWeekIso !== $tanggal->dayOfWeekIso) {
                    continue;
                }
                $ada = Schedule::where('id_practitioner', $j->id_practitioner)
                    ->where('tanggal', $tanggal->toDateString())
                    ->where('waktu_mulai', $j->waktu_mulai)->exists();
                if ($ada) {
                    continue;
                }
                Schedule::create([
                    'id_practitioner' => $j->id_practitioner,
                    'id_location' => $j->id_location,
                    'id_healthcare_service' => $j->id_healthcare_service,
                    'tanggal' => $tanggal->toDateString(),
                    'waktu_mulai' => $j->waktu_mulai,
                    'waktu_selesai' => $j->waktu_selesai,
                    'status' => 'active',
                ]);
                $baru++;
            }
        }

        // Slot untuk setiap jadwal aktif yang belum punya slot (termasuk jadwal yang Anda isi manual).
        $slotBaru = 0;
        $kosong = Schedule::where('status', 'active')
            ->whereBetween('tanggal', [$hariIni->toDateString(), $akhir->toDateString()])
            ->whereDoesntHave('slots')->get();
        foreach ($kosong as $jadwal) {
            $slotBaru += DB::transaction(fn () => $this->buatSlot($jadwal));
        }

        if ($contoh->isEmpty() && $kosong->isEmpty()) {
            $this->warn('Belum ada baris aktif di tabel schedule (4 minggu terakhir sampai ke depan). Isi tabel schedule dulu.');
        }
        $this->info("Jadwal baru: {$baru}. Slot baru: {$slotBaru}.");

        return self::SUCCESS;
    }

    private function buatSlot(Schedule $jadwal): int
    {
        $durasi = (int) config('salina.durasi_slot_menit');
        $mulai = Carbon::parse($jadwal->tanggal.' '.$jadwal->waktu_mulai);
        $akhir = Carbon::parse($jadwal->tanggal.' '.$jadwal->waktu_selesai);
        $n = 0;
        while ($mulai->copy()->addMinutes($durasi)->lte($akhir)) {
            $selesai = $mulai->copy()->addMinutes($durasi);
            Slot::create(['id_jadwal' => $jadwal->id_jadwal, 'waktu_mulai' => $mulai, 'waktu_selesai' => $selesai, 'status' => 'free']);
            $mulai = $selesai;
            $n++;
        }

        return $n;
    }
}
