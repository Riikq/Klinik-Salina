<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Migrasi terpadu Tree 2 (Antrean Salina) & Tree 3 (Pelayanan Medis & Hak Akses)
return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('username', 80)->nullable()->unique()->after('name');
            $table->string('jabatan', 100)->nullable()->after('role');
            $table->enum('status_akun', ['aktif', 'nonaktif'])->default('aktif')->after('department_id');
        });

        Schema::create('locations', function (Blueprint $table) {
            $table->id();
            $table->string('nama_lokasi', 120);
            $table->enum('jenis_lokasi', ['Poliklinik', 'IGD', 'Bed', 'Ruang Operasi'])->index();
            $table->string('alamat', 200)->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
        });

        Schema::table('encounters', function (Blueprint $table) {
            $table->foreignId('location_id')->nullable()->after('provider_id')->constrained('locations')->nullOnDelete();
            $table->enum('jenis_encounter', ['Rawat Jalan', 'IGD', 'Rawat Inap', 'Operasi'])->default('Rawat Jalan')->after('reason');
            $table->timestamp('waktu_selesai')->nullable()->after('status');
        });

        Schema::table('vital_signs', function (Blueprint $table) {
            $table->unsignedTinyInteger('gcs')->nullable()->after('oxygen_saturation');
        });

        Schema::create('schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->constrained('departments')->cascadeOnDelete();
            $table->foreignId('doctor_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('location_id')->nullable()->constrained('locations')->nullOnDelete();
            $table->date('schedule_date')->index();
            $table->time('start_time');
            $table->time('end_time');
            $table->unsignedSmallInteger('quota')->default(12);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('slots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('schedule_id')->constrained('schedules')->cascadeOnDelete();
            $table->time('start_time');
            $table->time('end_time');
            $table->enum('status', ['free', 'busy'])->default('free')->index();
            $table->timestamps();
        });

        Schema::create('pendaftarans', function (Blueprint $table) {
            $table->id();
            $table->string('kode_pendaftaran', 30)->unique();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('department_id')->constrained('departments')->cascadeOnDelete();
            $table->foreignId('doctor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('schedule_id')->nullable()->constrained('schedules')->nullOnDelete();
            $table->foreignId('slot_id')->nullable()->constrained('slots')->nullOnDelete();
            $table->foreignId('queue_id')->nullable()->constrained('queues')->nullOnDelete();
            $table->date('tanggal_kunjungan')->index();
            $table->string('jam_kunjungan', 20)->nullable();
            $table->enum('sumber', ['online', 'offline'])->default('online');
            $table->enum('status_pendaftaran', [
                'menunggu',
                'tervalidasi',
                'dipanggil',
                'dalam_konsultasi',
                'selesai',
                'dibatalkan',
                'tidak_hadir',
            ])->default('menunggu')->index();
            $table->text('keluhan')->nullable();
            $table->boolean('identitas_sesuai')->default(false);
            $table->boolean('kunjungan_sesuai')->default(false);
            $table->boolean('bpjs_aktif')->default(false);
            $table->string('catatan_validasi', 255)->nullable();
            $table->timestamp('validated_at')->nullable();
            $table->foreignId('validated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('riwayat_antrians', function (Blueprint $table) {
            $table->id();
            $table->foreignId('queue_id')->constrained('queues')->cascadeOnDelete();
            $table->string('aksi', 40);
            $table->string('status_sebelum', 40)->nullable();
            $table->string('status_sesudah', 40);
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('catatan', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->string('jenis_permintaan', 80);
            $table->text('pesan');
            $table->json('data_perubahan')->nullable();
            $table->enum('status', ['pending', 'diproses', 'selesai', 'ditolak'])->default('pending');
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('catatan_petugas', 255)->nullable();
            $table->timestamps();
        });

        Schema::create('medications', function (Blueprint $table) {
            $table->id();
            $table->string('kode_obat', 30)->unique();
            $table->string('nama_obat', 150);
            $table->string('bentuk_sediaan', 60);
            $table->string('kekuatan', 60);
            $table->string('rute_default', 40)->default('Oral');
            $table->unsignedInteger('stok')->default(100);
            $table->unsignedBigInteger('harga_satuan')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('layanan_igd_triase', function (Blueprint $table) {
            $table->id();
            $table->foreignId('encounter_id')->nullable()->constrained('encounters')->nullOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('location_id')->nullable()->constrained('locations')->nullOnDelete();
            $table->enum('kategori', ['merah', 'kuning', 'hijau', 'hitam'])->index();
            $table->enum('kategori_saran', ['merah', 'kuning', 'hijau', 'hitam']);
            $table->boolean('override')->default(false);
            $table->text('alasan_override')->nullable();
            $table->string('penentu_klinis', 255);
            $table->text('keluhan_utama');
            $table->string('tekanan_darah', 20)->nullable();
            $table->unsignedSmallInteger('frekuensi_nadi')->nullable();
            $table->unsignedSmallInteger('frekuensi_napas')->nullable();
            $table->decimal('suhu_tubuh', 4, 1)->nullable();
            $table->unsignedTinyInteger('spo2')->nullable();
            $table->unsignedTinyInteger('skor_gcs')->nullable();
            $table->enum('disposisi', ['Observasi IGD', 'Rawat Inap', 'Operasi Darurat', 'Pulang', 'Rujuk'])->default('Observasi IGD');
            $table->foreignId('petugas_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('waktu_triase')->useCurrent();
            $table->timestamps();
        });

        Schema::create('lm_bed_status', function (Blueprint $table) {
            $table->id();
            $table->foreignId('id_location')->unique()->constrained('locations')->cascadeOnDelete();
            $table->enum('status_bed', ['Kosong', 'Terisi', 'Dibersihkan', 'Pemeliharaan'])->default('Kosong');
            $table->timestamps();
        });

        Schema::create('layanan_rawat_inap', function (Blueprint $table) {
            $table->id();
            $table->foreignId('encounter_id')->nullable()->constrained('encounters')->nullOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('id_bed')->constrained('locations')->cascadeOnDelete();
            $table->foreignId('dpjp_id')->constrained('users')->cascadeOnDelete();
            $table->string('diagnosis_masuk', 255);
            $table->enum('status_inap', ['Dirawat', 'Rencana Pulang', 'Pulang'])->default('Dirawat')->index();
            $table->timestamp('tanggal_masuk')->useCurrent();
            $table->timestamp('tanggal_keluar')->nullable();
            $table->text('catatan_pemulangan')->nullable();
            $table->timestamps();
        });

        Schema::create('cppt_entri', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rawat_inap_id')->constrained('layanan_rawat_inap')->cascadeOnDelete();
            $table->foreignId('penulis_id')->constrained('users')->cascadeOnDelete();
            $table->string('profesi', 60);
            $table->text('subjektif');
            $table->text('objektif');
            $table->text('asesmen');
            $table->text('plan');
            $table->timestamp('waktu_entri')->useCurrent();
            $table->timestamps();
        });

        Schema::create('layanan_ruang_operasi', function (Blueprint $table) {
            $table->id();
            $table->foreignId('encounter_id')->nullable()->constrained('encounters')->nullOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('id_ruang_operasi')->constrained('locations')->cascadeOnDelete();
            $table->foreignId('dokter_bedah_id')->constrained('users')->cascadeOnDelete();
            $table->string('nama_tindakan', 200);
            $table->enum('jenis_operasi', ['Elektif', 'Cito'])->default('Elektif');
            $table->timestamp('waktu_mulai_rencana');
            $table->timestamp('waktu_selesai_rencana');
            $table->enum('status_operasi', ['Terjadwal', 'Berlangsung', 'Pasca Operasi - RR', 'Selesai', 'Dibatalkan'])->default('Terjadwal')->index();
            $table->boolean('surgical_safety_verified')->default(false);
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->text('laporan_operasi')->nullable();
            $table->string('alasan_batal', 255)->nullable();
            $table->timestamps();
        });

        Schema::create('custom_access_permissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('permission', 80);
            $table->boolean('is_allowed')->default(true);
            $table->foreignId('granted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'permission']);
        });

        Schema::create('audit_log_medis', function (Blueprint $table) {
            $table->id();
            $table->string('modul', 60)->index();
            $table->string('aksi', 80);
            $table->unsignedBigInteger('entitas_id')->nullable();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_nama', 120);
            $table->string('actor_jabatan', 100);
            $table->json('before_data')->nullable();
            $table->json('after_data')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_log_medis');
        Schema::dropIfExists('custom_access_permissions');
        Schema::dropIfExists('layanan_ruang_operasi');
        Schema::dropIfExists('cppt_entri');
        Schema::dropIfExists('layanan_rawat_inap');
        Schema::dropIfExists('lm_bed_status');
        Schema::dropIfExists('layanan_igd_triase');
        Schema::dropIfExists('medications');
        Schema::dropIfExists('tasks');
        Schema::dropIfExists('riwayat_antrians');
        Schema::dropIfExists('pendaftarans');
        Schema::dropIfExists('slots');
        Schema::dropIfExists('schedules');
        Schema::table('vital_signs', fn (Blueprint $t) => $t->dropColumn('gcs'));
        Schema::table('encounters', function (Blueprint $t) {
            $t->dropConstrainedForeignId('location_id');
            $t->dropColumn(['jenis_encounter', 'waktu_selesai']);
        });
        Schema::dropIfExists('locations');
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['username', 'jabatan', 'status_akun']));
    }
};
