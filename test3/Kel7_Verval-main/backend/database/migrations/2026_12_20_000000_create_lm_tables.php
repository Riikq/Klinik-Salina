<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * HANYA tabel tambahan milik modul Layanan Medis (awalan lm_). Tidak menyentuh tabel kelompok lain.
 * Tanpa foreign key agar tidak bentrok dengan tipe/engine tabel yang sudah ada di database bersama.
 */
return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('lm_bed_status')) {
            Schema::create('lm_bed_status', function (Blueprint $t) {
                $t->unsignedBigInteger('id_location')->primary();
                $t->enum('status_bed', ['Kosong', 'Terisi', 'Dibersihkan', 'Pemeliharaan'])->default('Kosong');
                $t->dateTime('updated_at')->nullable();
            });
        }
        if (!Schema::hasTable('lm_surgical_checklist')) {
            Schema::create('lm_surgical_checklist', function (Blueprint $t) {
                $t->unsignedBigInteger('id_layanan_ruang_operasi')->primary();
                $t->boolean('verified')->default(false);
                $t->unsignedBigInteger('verified_by')->nullable();
                $t->dateTime('verified_at')->nullable();
            });
        }
        // SRS 4.5: triase ditetapkan tenaga kesehatan; sistem hanya memberi saran. Jejak saran vs keputusan disimpan di sini.
        if (!Schema::hasTable('lm_triase_saran')) {
            Schema::create('lm_triase_saran', function (Blueprint $t) {
                $t->unsignedBigInteger('id_layanan_igd_triase')->primary();
                $t->string('kategori_saran', 20)->nullable();
                $t->boolean('perlu_penilaian_manual')->default(false);
                $t->boolean('override')->default(false);
                $t->string('alasan_override', 255)->nullable();
                $t->string('penentu_klinis', 150);
                $t->unsignedBigInteger('dicatat_oleh')->nullable();
                $t->dateTime('created_at')->nullable();
            });
        }
        // Sanctum: dilewati bila tabel sudah dibuat kelompok lain.
        if (!Schema::hasTable('personal_access_tokens')) {
            Schema::create('personal_access_tokens', function (Blueprint $t) {
                $t->id();
                $t->morphs('tokenable');
                $t->text('name');
                $t->string('token', 64)->unique();
                $t->text('abilities')->nullable();
                $t->timestamp('last_used_at')->nullable();
                $t->timestamp('expires_at')->nullable()->index();
                $t->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('lm_triase_saran');
        Schema::dropIfExists('lm_surgical_checklist');
        Schema::dropIfExists('lm_bed_status');
    }
};
