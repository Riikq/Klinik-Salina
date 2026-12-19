<?php
namespace Tests\Unit;

use App\Support\{Bed, Enum, Jadwal};
use Tests\TestCase;

/** State transition bed (ST-1), alur status operasi, batas jadwal (BVA), pemetaan enum. Tidak menyentuh database. */
class AturanStatusTest extends TestCase
{
    public function test_transisi_bed_valid(): void
    {
        foreach ([['Kosong', 'Terisi'], ['Terisi', 'Dibersihkan'], ['Dibersihkan', 'Kosong'], ['Kosong', 'Pemeliharaan'], ['Pemeliharaan', 'Kosong']] as [$a, $b]) $this->assertTrue(Bed::boleh($a, $b), "$a→$b");
    }
    public function test_transisi_bed_tidak_valid(): void
    {
        foreach ([['Terisi', 'Kosong'], ['Dibersihkan', 'Terisi'], ['Pemeliharaan', 'Terisi'], ['Kosong', 'Dibersihkan'], ['Terisi', 'Pemeliharaan']] as [$a, $b]) $this->assertFalse(Bed::boleh($a, $b), "$a→$b");
    }
    public function test_alur_status_operasi(): void
    {
        $this->assertTrue(Jadwal::bolehStatus('Terjadwal', 'Berlangsung'));
        $this->assertTrue(Jadwal::bolehStatus('Berlangsung', 'Pasca Operasi - RR'));
        $this->assertTrue(Jadwal::bolehStatus('Pasca Operasi - RR', 'Selesai'));
        $this->assertTrue(Jadwal::bolehStatus('Terjadwal', 'Dibatalkan'));
        $this->assertFalse(Jadwal::bolehStatus('Terjadwal', 'Selesai'), 'tidak boleh melompat');
        $this->assertFalse(Jadwal::bolehStatus('Selesai', 'Terjadwal'), 'tidak boleh mundur');
        $this->assertFalse(Jadwal::bolehStatus('Berlangsung', 'Dibatalkan'), 'sudah dimulai tidak bisa dibatalkan biasa');
    }
    public function test_batas_jadwal(): void
    {
        $this->assertTrue(Jadwal::beririsan(900, 1100, 1030, 1230));
        $this->assertFalse(Jadwal::beririsan(900, 1100, 1100, 1300), 'mulai tepat saat selesai');
        $this->assertFalse(Jadwal::beririsan(700, 900, 900, 1100));
        $this->assertTrue(Jadwal::beririsan(900, 1101, 1100, 1300), 'tumpang tindih 1 menit');
    }
    public function test_pemetaan_enum(): void
    {
        $this->assertSame('menunggu', Enum::logis('Menunggu'));
        $this->assertSame('diperiksa', Enum::logis('sedang_diperiksa'));
        $this->assertSame('selesai', Enum::logis('FINISHED'));
        $this->assertSame('merah', Enum::logis('Merah – Resusitasi'));
        $this->assertNull(Enum::logis('entah'));
    }
}
