<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Struktur database Klinik Salina - disalin kolom per kolom dari "dbKLINIK.pdf"
 * (+ patient.nik varchar(16) yang ditambahkan pemilik database, diletakkan sebelum nama_depan).
 *
 * - Tabel hanya DIBUAT bila belum ada. Tabel milik Anda yang sudah ada tidak diubah.
 * - Satu-satunya pengecualian: sisa struktur LAMA buatan aplikasi ini (kolom/tabel di luar PDF,
 *   mis. healthcare_service.prefix_antrian, slot.kuota, tabel jadwal_praktik). Bila terdeteksi,
 *   tabel aplikasi dibangun ulang sesuai PDF (data di tabel itu hilang).
 */
return new class extends Migration
{
    /** Urutan hapus (anak dulu). */
    private const TABEL_APLIKASI = [
        'permintaan_perubahan_data', 'nomor_urut_harian', 'jadwal_praktik',
        'task', 'audit_log_medis', 'encounter', 'riwayat_antrian', 'antrian', 'pendaftaran', 'appointment',
        'slot', 'schedule', 'coverage', 'patient', 'custom_access_permissions', 'users_pegawai',
        'healthcare_service', 'practitioner_role', 'practitioner', 'location', 'organization',
    ];

    public function up(): void
    {
        if ($this->strukturLama()) {
            Schema::disableForeignKeyConstraints();
            foreach (self::TABEL_APLIKASI as $tabel) {
                Schema::dropIfExists($tabel);
            }
            Schema::enableForeignKeyConstraints();
        }

        $this->buat('organization', function (Blueprint $t) {
            $t->id('id_organization');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->string('nama_organisasi', 150);
            $t->string('jenis_organisasi', 100)->nullable();
            $t->string('telepon', 30)->nullable();
            $t->string('email', 100)->nullable();
            $t->text('alamat')->nullable();
            $t->enum('status', ['active', 'inactive'])->nullable();
            $t->dateTime('created_at')->nullable();
            $t->dateTime('updated_at')->nullable()->useCurrentOnUpdate();
        });

        $this->buat('location', function (Blueprint $t) {
            $t->id('id_location');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->string('nama_lokasi', 150);
            $t->string('jenis_lokasi', 100)->nullable();
            $t->text('alamat')->nullable();
            $t->enum('status', ['active', 'inactive'])->nullable();
            $t->unsignedBigInteger('id_organization')->nullable()->index($this->n('fk_location_organization'));
            $t->dateTime('created_at')->nullable();
            $t->foreign('id_organization', 'fk_location_organization_fk')->references('id_organization')->on('organization');
        });

        $this->buat('practitioner', function (Blueprint $t) {
            $t->id('id_practitioner');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->string('nama_depan', 100)->nullable();
            $t->string('nama_belakang', 100)->nullable();
            $t->string('nama_lengkap', 200);
            $t->enum('jenis_kelamin', ['male', 'female', 'other', 'unknown'])->nullable();
            $t->date('tanggal_lahir')->nullable();
            $t->string('nomor_identitas', 50)->nullable();
            $t->string('nomor_telepon', 30)->nullable();
            $t->string('email', 100)->nullable();
            $t->enum('status', ['active', 'inactive'])->nullable();
            $t->dateTime('created_at')->nullable();
            $t->dateTime('updated_at')->nullable()->useCurrentOnUpdate();
        });

        $this->buat('practitioner_role', function (Blueprint $t) {
            $t->id('id_practitioner_role');
            $t->unsignedBigInteger('id_practitioner')->index($this->n('fk_role_practitioner'));
            $t->unsignedBigInteger('id_organization')->nullable()->index($this->n('fk_role_organization'));
            $t->unsignedBigInteger('id_location')->nullable()->index($this->n('fk_role_location'));
            $t->string('spesialisasi', 150)->nullable();
            $t->string('kode_profesi', 50)->nullable();
            $t->enum('status', ['active', 'inactive'])->nullable();
            $t->foreign('id_practitioner', 'fk_role_practitioner_fk')->references('id_practitioner')->on('practitioner');
            $t->foreign('id_organization', 'fk_role_organization_fk')->references('id_organization')->on('organization');
            $t->foreign('id_location', 'fk_role_location_fk')->references('id_location')->on('location');
        });

        $this->buat('healthcare_service', function (Blueprint $t) {
            $t->id('id_healthcare_service');
            $t->unsignedBigInteger('id_organization')->nullable()->index($this->n('fk_service_organization'));
            $t->unsignedBigInteger('id_location')->nullable()->index($this->n('fk_service_location'));
            $t->string('nama_layanan', 150);
            $t->string('kategori', 100)->nullable();
            $t->text('deskripsi')->nullable();
            $t->enum('status', ['active', 'inactive'])->nullable();
            $t->foreign('id_organization', 'fk_service_organization_fk')->references('id_organization')->on('organization');
            $t->foreign('id_location', 'fk_service_location_fk')->references('id_location')->on('location');
        });

        $this->buat('users_pegawai', function (Blueprint $t) {
            $t->id('id_users_pegawai');
            $t->unsignedBigInteger('id_practitioner')->nullable()->index($this->n('fk_users_practitioner'));
            $t->string('nama_pengguna', 100)->index($this->n('nama_pengguna'));
            $t->string('password_hash', 255);
            $t->string('email', 100)->nullable()->index($this->n('email'));
            $t->string('jabatan', 100)->nullable();
            $t->enum('status_akun', ['aktif', 'nonaktif'])->nullable();
            $t->dateTime('created_at')->nullable();
            $t->foreign('id_practitioner', 'fk_users_practitioner_fk')->references('id_practitioner')->on('practitioner');
        });

        $this->buat('custom_access_permissions', function (Blueprint $t) {
            $t->id('id_custom_access_permissions');
            $t->unsignedBigInteger('id_users_pegawai');
            $t->string('kode_permission', 100);
            $t->string('nama_permission', 150)->nullable();
            $t->string('modul', 100)->nullable();
            $t->string('jenis_akses', 50)->nullable();
            $t->index(['id_users_pegawai', 'kode_permission'], $this->n('id_users_pegawai'));
        });

        $this->buat('patient', function (Blueprint $t) {
            $t->increments('id_pasien');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->string('nomor_rekam_medis', 50)->index($this->n('nomor_rekam_medis'));
            $t->string('nik', 16)->nullable()->index($this->n('nik')); // tambahan pemilik database (untuk BPJS)
            $t->string('nama_depan', 100)->nullable();
            $t->string('nama_belakang', 100)->nullable();
            $t->string('nama_lengkap', 200);
            $t->enum('jenis_kelamin', ['male', 'female', 'other', 'unknown'])->nullable();
            $t->date('tanggal_lahir')->nullable();
            $t->string('nomor_telepon', 30)->nullable();
            $t->string('email', 100)->nullable();
            $t->text('alamat')->nullable();
            $t->string('golongan_darah', 5)->nullable();
            $t->enum('status', ['active', 'inactive'])->nullable();
            $t->dateTime('created_at')->nullable();
            $t->dateTime('updated_at')->nullable()->useCurrentOnUpdate();
        });

        $this->buat('coverage', function (Blueprint $t) {
            $t->id('id_coverage');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->unsignedInteger('id_pasien')->index($this->n('fk_coverage_patient'));
            $t->string('nomor_peserta', 100)->nullable();
            $t->string('nama_penjamin', 150)->nullable();
            $t->string('jenis_coverage', 100)->nullable();
            $t->date('tanggal_mulai')->nullable();
            $t->date('tanggal_berakhir')->nullable();
            $t->string('status', 50)->nullable();
            $t->foreign('id_pasien', 'fk_coverage_patient_fk')->references('id_pasien')->on('patient');
        });

        $this->buat('schedule', function (Blueprint $t) {
            $t->increments('id_jadwal');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->unsignedBigInteger('id_practitioner')->nullable()->index($this->n('fk_schedule_practitioner'));
            $t->unsignedBigInteger('id_location')->nullable()->index($this->n('fk_schedule_location'));
            $t->unsignedBigInteger('id_healthcare_service')->nullable()->index($this->n('fk_schedule_service'));
            $t->date('tanggal');
            $t->time('waktu_mulai');
            $t->time('waktu_selesai');
            $t->enum('status', ['active', 'inactive', 'entered-in-error'])->nullable();
            $t->dateTime('created_at')->nullable();
            $t->foreign('id_practitioner', 'fk_schedule_practitioner_fk')->references('id_practitioner')->on('practitioner');
            $t->foreign('id_location', 'fk_schedule_location_fk')->references('id_location')->on('location');
            $t->foreign('id_healthcare_service', 'fk_schedule_service_fk')->references('id_healthcare_service')->on('healthcare_service');
        });

        $this->buat('slot', function (Blueprint $t) {
            $t->id('id_slot');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->unsignedInteger('id_jadwal')->index($this->n('fk_slot_schedule'));
            $t->dateTime('waktu_mulai');
            $t->dateTime('waktu_selesai');
            $t->enum('status', ['free', 'busy', 'busy-unavailable', 'busy-tentative', 'entered-in-error'])->nullable();
            $t->foreign('id_jadwal', 'fk_slot_schedule_fk')->references('id_jadwal')->on('schedule');
        });

        $this->buat('appointment', function (Blueprint $t) {
            $t->id('id_appointment');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->unsignedInteger('id_pasien')->index($this->n('fk_appointment_patient'));
            $t->unsignedBigInteger('id_practitioner')->nullable()->index($this->n('fk_appointment_practitioner'));
            $t->unsignedBigInteger('id_location')->nullable()->index($this->n('fk_appointment_location'));
            $t->unsignedBigInteger('id_slot')->nullable()->index($this->n('fk_appointment_slot'));
            $t->unsignedBigInteger('id_healthcare_service')->nullable()->index($this->n('fk_appointment_service'));
            $t->date('tanggal_appointment')->nullable();
            $t->dateTime('waktu_mulai')->nullable();
            $t->dateTime('waktu_selesai')->nullable();
            $t->enum('status', ['proposed', 'pending', 'booked', 'arrived', 'fulfilled', 'cancelled', 'noshow', 'entered-in-error'])->nullable();
            $t->text('deskripsi')->nullable();
            $t->dateTime('created_at')->nullable();
            $t->foreign('id_pasien', 'fk_appointment_patient_fk')->references('id_pasien')->on('patient');
            $t->foreign('id_practitioner', 'fk_appointment_practitioner_fk')->references('id_practitioner')->on('practitioner');
            $t->foreign('id_location', 'fk_appointment_location_fk')->references('id_location')->on('location');
            $t->foreign('id_slot', 'fk_appointment_slot_fk')->references('id_slot')->on('slot');
            $t->foreign('id_healthcare_service', 'fk_appointment_service_fk')->references('id_healthcare_service')->on('healthcare_service');
        });

        $this->buat('pendaftaran', function (Blueprint $t) {
            $t->increments('id_pendaftaran');
            $t->string('kode_pendaftaran', 30)->index($this->n('kode_pendaftaran'));
            $t->unsignedInteger('id_pasien')->index($this->n('idx_pendaftaran_pasien'));
            $t->unsignedInteger('id_jadwal')->index($this->n('idx_pendaftaran_jadwal'));
            $t->date('tanggal_kunjungan')->index($this->n('idx_pendaftaran_tanggal'));
            $t->enum('jenis_pendaftaran', ['online', 'offline']);
            $t->enum('status_pendaftaran', ['menunggu', 'terdaftar', 'dibatalkan', 'selesai']);
            $t->dateTime('waktu_daftar');
            $t->dateTime('waktu_batal')->nullable();
            $t->string('alasan_batal', 255)->nullable();
            $t->unsignedBigInteger('id_appointment')->nullable()->index($this->n('fk_pendaftaran_appointment'));
        });

        $this->buat('antrian', function (Blueprint $t) {
            $t->id('id_antrian');
            $t->unsignedInteger('id_pendaftaran')->index($this->n('id_pendaftaran'));
            $t->unsignedInteger('id_jadwal');
            $t->date('tanggal_antrian');
            $t->unsignedInteger('nomor_urut');
            $t->string('kode_antrian', 30)->index($this->n('kode_antrian'));
            $t->enum('status_antrian', ['menunggu', 'dipanggil', 'dilayani', 'selesai', 'dilewati', 'dibatalkan']);
            $t->dateTime('waktu_ambil')->nullable();
            $t->dateTime('waktu_selesai')->nullable();
            $t->unique(['id_jadwal', 'tanggal_antrian', 'nomor_urut'], $this->n('uk_nomor_antrian'));
        });

        $this->buat('riwayat_antrian', function (Blueprint $t) {
            $t->id('id_riwayat');
            $t->unsignedBigInteger('id_antrian')->index($this->n('idx_riwayat_antrian'));
            $t->enum('status', ['menunggu', 'dipanggil', 'dilayani', 'selesai', 'dilewati', 'dibatalkan']);
            $t->dateTime('waktu_perubahan');
            $t->integer('diubah_oleh'); // 0 = pasien / sistem (kolom NOT NULL di PDF)
        });

        $this->buat('encounter', function (Blueprint $t) {
            $t->id('id_encounter');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->unsignedInteger('id_pasien')->index($this->n('fk_encounter_patient'));
            $t->unsignedBigInteger('id_practitioner')->nullable()->index($this->n('fk_encounter_practitioner'));
            $t->unsignedBigInteger('id_location')->nullable()->index($this->n('fk_encounter_location'));
            $t->unsignedBigInteger('id_appointment')->nullable()->index($this->n('fk_encounter_appointment'));
            $t->string('status', 50)->nullable();
            $t->string('jenis_encounter', 100)->nullable();
            $t->dateTime('waktu_mulai')->nullable();
            $t->dateTime('waktu_selesai')->nullable();
            $t->text('alasan_kunjungan')->nullable();
        });

        $this->buat('audit_log_medis', function (Blueprint $t) {
            $t->id('id_audit_log_medis');
            $t->unsignedBigInteger('id_users_pegawai')->nullable()->index($this->n('fk_audit_users'));
            $t->unsignedInteger('id_pasien')->nullable()->index($this->n('fk_audit_pasien'));
            $t->unsignedBigInteger('id_encounter')->nullable()->index($this->n('fk_audit_encounter'));
            $t->string('nama_tabel', 100);
            $t->string('id_record', 100)->nullable();
            $t->string('jenis_aktivitas', 50);
            $t->json('data_sebelum')->nullable();
            $t->json('data_sesudah')->nullable();
            $t->dateTime('waktu_aktivitas')->nullable();
            $t->text('keterangan')->nullable();
        });

        $this->buat('task', function (Blueprint $t) {
            $t->id('id_task');
            $t->string('fhir_id', 100)->nullable()->index($this->n('fhir_id'));
            $t->unsignedInteger('id_pasien')->nullable()->index($this->n('fk_task_patient'));
            $t->unsignedBigInteger('id_practitioner')->nullable()->index($this->n('fk_task_practitioner'));
            $t->unsignedBigInteger('id_encounter')->nullable()->index($this->n('fk_task_encounter'));
            $t->string('nama_tugas', 200)->nullable();
            $t->text('deskripsi')->nullable();
            $t->enum('status', ['draft', 'requested', 'received', 'accepted', 'rejected', 'ready', 'in-progress',
                'on-hold', 'completed', 'failed', 'cancelled'])->nullable();
            $t->enum('prioritas', ['routine', 'urgent', 'asap', 'stat'])->nullable();
            $t->dateTime('tanggal_mulai')->nullable();
            $t->dateTime('tanggal_selesai')->nullable();
            $t->dateTime('created_at')->nullable();
        });
    }

    public function down(): void
    {
        // Sengaja kosong: struktur ini milik database klinik, bukan sekadar bagian aplikasi.
    }

    private string $tabel = '';

    /** MySQL: nama index sama persis dengan PDF (unik per tabel). SQLite (uji): index global, jadi diberi awalan tabel. */
    private function n(string $nama): string
    {
        return in_array(Schema::getConnection()->getDriverName(), ['mysql', 'mariadb'], true) ? $nama : $this->tabel.'_'.$nama;
    }

    private function buat(string $nama, callable $definisi): void
    {
        $this->tabel = $nama;
        if (! Schema::hasTable($nama)) {
            Schema::create($nama, $definisi);
        }
    }

    private function strukturLama(): bool
    {
        foreach (['jadwal_praktik', 'nomor_urut_harian', 'permintaan_perubahan_data'] as $t) {
            if (Schema::hasTable($t)) {
                return true;
            }
        }
        $penanda = [['healthcare_service', 'prefix_antrian'], ['slot', 'kuota'],
            ['pendaftaran', 'waktu_checkin'], ['antrian', 'dilewati_pada']];
        foreach ($penanda as [$tabel, $kolom]) {
            if (Schema::hasTable($tabel) && Schema::hasColumn($tabel, $kolom)) {
                return true;
            }
        }

        return false;
    }
};
