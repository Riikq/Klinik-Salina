<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class CekDb extends Command
{
    protected $signature = 'salina:cek-db';
    protected $description = 'Mencetak database yang dipakai aplikasi dan jumlah baris tabel utama (tanpa kata sandi).';

    public function handle(): int
    {
        try {
            $c = config('database.connections.'.config('database.default'));
            $this->line('[cek-db] driver='.config('database.default').' host='.($c['host'] ?? '-').' database='.DB::selectOne('select database() as d')->d);
            foreach (['healthcare_service', 'schedule', 'slot', 'practitioner', 'users_pegawai', 'patient'] as $t) {
                $this->line("[cek-db] {$t}: ".DB::table($t)->count().' baris');
            }
            $this->line('[cek-db] healthcare_service.status: '.json_encode(DB::table('healthcare_service')->pluck('status', 'id_healthcare_service')));
        } catch (\Throwable $e) {
            $this->line('[cek-db] GAGAL: '.$e->getMessage());
        }

        return self::SUCCESS;
    }
}
