<?php
namespace App\Console\Commands;

use App\Support\Enum;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\{DB, Schema};

class SalinaCekDb extends Command
{
    protected $signature = 'salina:cek-db';
    protected $description = 'Memeriksa koneksi Railway, tabel/kolom yang dibutuhkan modul Layanan Medis, dan nilai enum';

    private const BUTUH = [
        'users_pegawai' => ['id_users_pegawai', 'id_practitioner', 'nama_pengguna', 'password_hash', 'email', 'jabatan', 'status_akun'],
        'custom_access_permissions' => ['id_users_pegawai', 'kode_permission', 'nama_permission', 'modul', 'jenis_akses'],
        'patient' => ['id_pasien', 'nomor_rekam_medis', 'nama_lengkap'], 'practitioner' => ['id_practitioner', 'nama_lengkap'],
        'encounter' => ['id_encounter', 'id_pasien', 'id_practitioner', 'id_location', 'id_appointment', 'status', 'jenis_encounter', 'waktu_mulai', 'waktu_selesai', 'alasan_kunjungan'],
        'observation' => ['id_pasien', 'id_encounter', 'id_practitioner', 'kode_observasi', 'nilai', 'waktu_observasi'],
        'condition_record' => ['id_pasien', 'id_encounter', 'kode_diagnosis', 'nama_diagnosis'], 'procedure_record' => ['id_procedure', 'id_pasien', 'id_encounter', 'nama_prosedur'],
        'medication' => ['id_medication', 'nama_obat'], 'medication_request' => ['id_medication', 'id_encounter', 'dosis', 'jumlah'], 'charge_item' => ['id_encounter', 'total_harga'],
        'care_team' => ['id_pasien', 'id_practitioner', 'peran'], 'location' => ['id_location', 'nama_lokasi', 'jenis_lokasi'],
        'pendaftaran' => ['id_pendaftaran', 'id_pasien', 'id_appointment'], 'antrian' => ['id_antrian', 'id_pendaftaran', 'id_jadwal', 'tanggal_antrian', 'nomor_urut', 'kode_antrian', 'status_antrian'],
        'riwayat_antrian' => ['id_antrian', 'status', 'waktu_perubahan', 'diubah_oleh'], 'schedule' => ['id_jadwal', 'id_practitioner', 'id_healthcare_service'], 'healthcare_service' => ['id_healthcare_service', 'nama_layanan'],
        'layanan_igd_triase' => ['id_layanan_igd_triase', 'id_encounter', 'waktu_triase', 'kategori_triase', 'keluhan_utama', 'prioritas', 'catatan_triase', 'status_triase'],
        'layanan_rawat_inap' => ['id_layanan_rawat_inap', 'id_encounter', 'id_location', 'tanggal_masuk', 'tanggal_keluar', 'diagnosis_masuk', 'status_rawat_inap'],
        'cppt_entri' => ['id_encounter', 'id_practitioner', 'tanggal_pencatatan', 'subjektif', 'objektif', 'asesmen', 'perencanaan', 'instruksi'],
        'layanan_ruang_operasi' => ['id_layanan_ruang_operasi', 'id_procedure', 'id_location', 'id_practitioner', 'waktu_mulai', 'waktu_selesai', 'jenis_operasi', 'status_operasi', 'catatan'],
        'audit_log_medis' => ['id_users_pegawai', 'id_pasien', 'id_encounter', 'nama_tabel', 'id_record', 'jenis_aktivitas', 'waktu_aktivitas'],
        'lm_bed_status' => ['id_location', 'status_bed'], 'lm_surgical_checklist' => ['id_layanan_ruang_operasi', 'verified'], 'lm_triase_saran' => ['id_layanan_igd_triase', 'kategori_saran'], 'personal_access_tokens' => ['tokenable_id', 'token'],
    ];

    public function handle(): int
    {
        try { DB::connection()->getPdo(); $this->info('Koneksi berhasil ke database: ' . DB::connection()->getDatabaseName()); }
        catch (\Throwable $e) { $this->error('Koneksi gagal: ' . $e->getMessage()); return 1; }

        $bad = 0;
        foreach (self::BUTUH as $t => $cols) {
            if (!Schema::hasTable($t)) { $this->error("TABEL HILANG: $t" . (str_starts_with($t, 'lm_') ? '  (jalankan: php artisan migrate)' : '')); $bad++; continue; }
            $hilang = array_diff($cols, Schema::getColumnListing($t));
            if ($hilang) { $this->warn("$t: kolom tidak ada -> " . implode(', ', $hilang)); $bad++; } else $this->line("OK  $t");
        }

        $this->newLine(); $this->info('Nilai enum di database (cocokkan dengan config/salina.php > sinonim):');
        foreach ([['antrian', 'status_antrian', ['menunggu', 'dipanggil', 'diperiksa', 'selesai']], ['riwayat_antrian', 'status', ['menunggu', 'dipanggil', 'diperiksa', 'selesai']],
                  ['layanan_igd_triase', 'kategori_triase', ['merah', 'kuning', 'hijau']], ['users_pegawai', 'status_akun', ['aktif']]] as [$t, $c, $logis]) {
            if (!Schema::hasTable($t)) continue;
            $o = Enum::opsi($t, $c); $this->line("$t.$c = [" . implode(' | ', $o) . ']');
            foreach ($logis as $l) { try { $this->line("   $l -> " . Enum::pilih($t, $c, $l)); } catch (\Throwable $e) { $this->error('   ' . $e->getMessage()); $bad++; } }
        }
        if (Schema::hasTable('location')) {
            $this->newLine(); $this->info('Jenis lokasi yang ada di tabel location:');
            foreach (DB::table('location')->select('jenis_lokasi', DB::raw('count(*) n'))->groupBy('jenis_lokasi')->get() as $r) $this->line("   {$r->jenis_lokasi} ({$r->n})");
        }
        $this->newLine(); $bad ? $this->warn("Selesai dengan $bad masalah. Perbaiki sebelum menjalankan aplikasi.") : $this->info('Semua pemeriksaan lulus.');
        return $bad ? 1 : 0;
    }
}
