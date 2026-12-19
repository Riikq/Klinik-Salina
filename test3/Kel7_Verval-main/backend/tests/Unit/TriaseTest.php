<?php
namespace Tests\Unit;

use App\Support\Triase as T;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** IGD: EP + BVA-1 + fail-safe (saran triase). Parameter lain normal: GCS 15, nadi 80, SpO2 98. Tidak menyentuh database. */
class TriaseTest extends TestCase
{
    public static function spo2(): array { return [[89, 'merah'], [90, 'kuning'], [94, 'kuning'], [95, 'hijau']]; }
    public static function gcs(): array { return [[8, 'merah'], [9, 'kuning'], [12, 'kuning'], [13, 'hijau']]; }
    public static function nadi(): array { return [[49, 'merah'], [50, 'hijau'], [109, 'hijau'], [110, 'kuning'], [140, 'kuning'], [141, 'merah']]; }

    #[DataProvider('spo2')] public function test_bva_spo2(int $v, string $k): void { $this->assertSame($k, T::hitung($v, 15, 80)['kategori']); }
    #[DataProvider('gcs')] public function test_bva_gcs(int $v, string $k): void { $this->assertSame($k, T::hitung(98, $v, 80)['kategori']); }
    #[DataProvider('nadi')] public function test_bva_nadi(int $v, string $k): void { $this->assertSame($k, T::hitung(98, 15, $v)['kategori']); }

    public function test_merah_memicu_peringatan(): void { $h = T::hitung(86, 9, 150, 80); $this->assertSame('merah', $h['kategori']); $this->assertTrue($h['warning']); }
    public function test_hijau_tanpa_peringatan(): void { $h = T::hitung(98, 15, 80, 120); $this->assertSame('hijau', $h['kategori']); $this->assertFalse($h['warning']); }
    public function test_sistolik_rendah_merah(): void { $this->assertSame('merah', T::hitung(98, 15, 80, 85)['kategori']); }
    public function test_spo2_kosong_tidak_boleh_hijau(): void { $h = T::hitung(null, 15, 80); $this->assertTrue($h['manual']); $this->assertNotSame('hijau', $h['kategori']); }
    public function test_data_kosong_tetap_naik_jika_param_lain_kritis(): void { $this->assertSame('merah', T::hitung(null, 7, 80)['kategori']); }
    public function test_nadi_nol_dan_spo2_nol_hitam(): void { $this->assertSame('hitam', T::hitung(0, 3, 0)['kategori']); }
}
