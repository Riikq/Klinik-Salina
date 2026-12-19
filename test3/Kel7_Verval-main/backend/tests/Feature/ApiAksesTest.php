<?php
namespace Tests\Feature;

use App\Models\Pegawai;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Schema};
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * FR-AUD-01 (RBAC) dan FR-AUD-02 (audit). Memakai SQLite memori (phpunit.xml) + skema minimal; TIDAK menyentuh database Railway.
 */
class ApiAksesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Schema::create('users_pegawai', function ($t) {
            $t->id('id_users_pegawai'); $t->unsignedBigInteger('id_practitioner')->nullable(); $t->string('nama_pengguna'); $t->string('password_hash'); $t->string('email')->unique();
            $t->string('jabatan')->nullable(); $t->string('status_akun')->default('aktif'); $t->dateTime('created_at')->nullable();
        });
        Schema::create('custom_access_permissions', function ($t) {
            $t->id('id_custom_access_permissions'); $t->unsignedBigInteger('id_users_pegawai'); $t->string('kode_permission'); $t->string('nama_permission'); $t->string('modul'); $t->string('jenis_akses');
        });
        Schema::create('audit_log_medis', function ($t) {
            $t->id('id_audit_log_medis'); $t->unsignedBigInteger('id_users_pegawai')->nullable(); $t->unsignedBigInteger('id_pasien')->nullable(); $t->unsignedBigInteger('id_encounter')->nullable();
            $t->string('nama_tabel'); $t->string('id_record')->nullable(); $t->string('jenis_aktivitas'); $t->text('data_sebelum')->nullable(); $t->text('data_sesudah')->nullable();
            $t->dateTime('waktu_aktivitas'); $t->text('keterangan')->nullable();
        });
    }

    private function pegawai(string $jabatan, array $modul = [], string $email = null, string $pw = 'rahasia123'): Pegawai
    {
        $u = Pegawai::create(['id_practitioner' => 1, 'nama_pengguna' => 'Uji ' . $jabatan, 'password_hash' => password_hash($pw, PASSWORD_BCRYPT), 'email' => $email ?? uniqid() . '@salina.test', 'jabatan' => $jabatan, 'status_akun' => 'aktif']);
        foreach ($modul as $m) DB::table('custom_access_permissions')->insert(['id_users_pegawai' => $u->id_users_pegawai, 'kode_permission' => strtoupper($m), 'nama_permission' => $m, 'modul' => $m, 'jenis_akses' => 'akses']);
        return $u;
    }

    public function test_tanpa_token_ditolak_401(): void
    {
        $this->getJson('/api/dashboard')->assertStatus(401)->assertJsonPath('status', 'error');
        $this->getJson('/api/igd')->assertStatus(401);
    }

    public function test_login_salah_401_dan_benar_mengembalikan_token(): void
    {
        $this->pegawai('Perawat', ['igd'], 'sinta@salina.test');
        $this->postJson('/api/auth/login', ['email' => 'sinta@salina.test', 'password' => 'salah'])->assertStatus(401);
        $r = $this->postJson('/api/auth/login', ['email' => 'sinta@salina.test', 'password' => 'rahasia123'])->assertOk();
        $this->assertNotEmpty($r->json('data.token'));
        $this->assertSame(['igd'], $r->json('data.user.modul'));
    }

    public function test_akun_nonaktif_tidak_bisa_login(): void
    {
        $u = $this->pegawai('Perawat', ['igd'], 'off@salina.test'); $u->update(['status_akun' => 'nonaktif']);
        $this->postJson('/api/auth/login', ['email' => 'off@salina.test', 'password' => 'rahasia123'])->assertStatus(401);
    }

    public function test_tanpa_izin_modul_403_dan_tercatat_di_audit_log(): void
    {
        Sanctum::actingAs($this->pegawai('Perawat', ['igd']));
        $this->getJson('/api/ruang-operasi')->assertStatus(403);
        $this->assertTrue(DB::table('audit_log_medis')->where('jenis_aktivitas', 'ACCESS_DENIED')->exists());
    }

    public function test_pegawai_biasa_tidak_boleh_mengelola_hak_akses(): void
    {
        Sanctum::actingAs($this->pegawai('Perawat', ['igd']));
        $this->getJson('/api/hak-akses')->assertStatus(403);
        $this->getJson('/api/audit-log')->assertStatus(403);
    }

    public function test_manager_boleh_melihat_dan_mengubah_hak_akses(): void
    {
        $biasa = $this->pegawai('Perawat', ['igd']);
        Sanctum::actingAs($this->pegawai('Manager Umum'));
        $this->getJson('/api/hak-akses')->assertOk();
        $this->putJson("/api/hak-akses/{$biasa->id_users_pegawai}", ['izin' => ['igd' => 0, 'ruang_operasi' => 1, 'validasi_operasi' => 1]])->assertOk();
        $this->assertTrue($biasa->fresh()->bisa('ruang_operasi'));
        $this->assertFalse($biasa->fresh()->bisa('igd'));
        $this->assertTrue($biasa->fresh()->bolehValidasi());
    }

    public function test_manager_tidak_bisa_mengubah_hak_akses_sendiri(): void
    {
        $m = $this->pegawai('Manager Umum');
        Sanctum::actingAs($m);
        $this->putJson("/api/hak-akses/{$m->id_users_pegawai}", ['izin' => ['igd' => 0]])->assertStatus(422);
    }

    public function test_saran_triase_merah_dan_manual(): void
    {
        Sanctum::actingAs($this->pegawai('Perawat', ['igd']));
        $this->postJson('/api/igd/saran-triase', ['tekanan_darah' => '80/50', 'frekuensi_nadi' => 150, 'spo2' => 86, 'skor_gcs' => 9])
            ->assertOk()->assertJsonPath('data.kategori_saran', 'merah')->assertJsonPath('data.peringatan_kritis', true);
        $this->postJson('/api/igd/saran-triase', ['tekanan_darah' => '120/80', 'frekuensi_nadi' => 80, 'skor_gcs' => 15])
            ->assertOk()->assertJsonPath('data.perlu_penilaian_manual', true);
    }

    public function test_validasi_input_igd_dan_batas_nadi_nol(): void
    {
        Sanctum::actingAs($this->pegawai('Perawat', ['igd']));
        $ok = ['tekanan_darah' => '120/80', 'frekuensi_nadi' => 80, 'spo2' => 98, 'skor_gcs' => 15];
        $this->postJson('/api/igd/saran-triase', array_merge($ok, ['spo2' => 101]))->assertStatus(422);
        $this->postJson('/api/igd/saran-triase', array_merge($ok, ['spo2' => -1]))->assertStatus(422);
        $this->postJson('/api/igd/saran-triase', array_merge($ok, ['frekuensi_nadi' => 301]))->assertStatus(422);
        $this->postJson('/api/igd/saran-triase', array_merge($ok, ['tekanan_darah' => '-80/-50']))->assertStatus(422);
        $this->postJson('/api/igd/saran-triase', array_merge($ok, ['frekuensi_nadi' => 0, 'spo2' => 0]))->assertOk()->assertJsonPath('data.kategori_saran', 'hitam');
    }
}
