<?php
namespace App\Console\Commands;

use App\Support\Enum;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SalinaDemoLokasi extends Command
{
    protected $signature = 'salina:demo-lokasi';
    protected $description = 'Menambah lokasi contoh (bed, ruang operasi, IGD) HANYA bila belum ada lokasi berjenis tersebut';

    public function handle(): int
    {
        $org = DB::table('organization')->value('id_organization');
        $aktif = Enum::pilih('location', 'status', 'aktif');
        $set = ['bed' => ['Bed', ['VIP-01', 'VIP-02', 'KLS1-01', 'KLS1-02', 'KLS2-01', 'KLS2-02', 'KLS3-01', 'ISO-01']], 'operasi' => ['Ruang Operasi', ['OK-01', 'OK-02']], 'igd' => ['IGD', ['IGD Utama']]];
        foreach ($set as $kunci => [$jenis, $nama]) {
            if (DB::table('location')->whereIn(DB::raw('lower(jenis_lokasi)'), config("salina.lokasi.$kunci"))->exists()) { $this->line("Lewati $kunci: sudah ada."); continue; }
            foreach ($nama as $n) DB::table('location')->insert(['fhir_id' => (string) Str::uuid(), 'nama_lokasi' => $n, 'jenis_lokasi' => $jenis, 'alamat' => 'Klinik Salina', 'status' => $aktif, 'id_organization' => $org, 'created_at' => now()]);
            $this->info("Ditambahkan: $jenis x" . count($nama));
        }
        return 0;
    }
}
