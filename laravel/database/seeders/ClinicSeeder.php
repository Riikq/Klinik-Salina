<?php

namespace Database\Seeders;

use App\Models\BedStatus;
use App\Models\CpptEntri;
use App\Models\CustomAccessPermission;
use App\Models\Department;
use App\Models\Encounter;
use App\Models\EncounterService;
use App\Models\IgdTriase;
use App\Models\Location;
use App\Models\MedicalService;
use App\Models\Medication;
use App\Models\Patient;
use App\Models\PatientIssue;
use App\Models\Pendaftaran;
use App\Models\Prescription;
use App\Models\Queue;
use App\Models\RawatInap;
use App\Models\RuangOperasi;
use App\Models\Schedule;
use App\Models\Slot;
use App\Models\SoapNote;
use App\Models\User;
use App\Models\VitalSign;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class ClinicSeeder extends Seeder
{
    public function run(): void
    {
        $today = now()->toDateString();

        $gen = Department::create(['code' => 'U', 'name' => 'Poli Umum', 'is_active' => true]);
        $den = Department::create(['code' => 'G', 'name' => 'Poli Gigi', 'is_active' => true]);
        $ped = Department::create(['code' => 'A', 'name' => 'Poli Anak', 'is_active' => true]);

        $locPoliU = Location::create(['nama_lokasi' => 'Ruang Poli Umum 1', 'jenis_lokasi' => 'Poliklinik', 'alamat' => 'Lt. 1 Sayap Barat']);
        $locIgd = Location::create(['nama_lokasi' => 'IGD Utama', 'jenis_lokasi' => 'IGD', 'alamat' => 'Lt. 1 Pintu Darurat']);
        $bedVip1 = Location::create(['nama_lokasi' => 'VIP-01', 'jenis_lokasi' => 'Bed', 'alamat' => 'Lt. 2 Rawat Inap VIP']);
        $bedKls1 = Location::create(['nama_lokasi' => 'KLS1-01', 'jenis_lokasi' => 'Bed', 'alamat' => 'Lt. 2 Rawat Inap Kelas 1']);
        $bedKls2 = Location::create(['nama_lokasi' => 'KLS2-01', 'jenis_lokasi' => 'Bed', 'alamat' => 'Lt. 2 Rawat Inap Kelas 2']);
        $ok1 = Location::create(['nama_lokasi' => 'OK-01', 'jenis_lokasi' => 'Ruang Operasi', 'alamat' => 'Lt. 3 Bedah Sentral']);

        foreach ([$bedVip1, $bedKls1, $bedKls2] as $bed) {
            BedStatus::create(['id_location' => $bed->id, 'status_bed' => 'Kosong']);
        }

        $drAndi = User::create([
            'name' => 'dr. Andi Pratama',
            'username' => 'andi.pratama',
            'email' => 'dokter@klinik.test',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'jabatan' => 'Manager Umum',
            'specialization' => 'Dokter Umum',
            'license_number' => 'STR-123456',
            'department_id' => $gen->id,
        ]);

        $drgSiti = User::create([
            'name' => 'drg. Siti Rahma',
            'username' => 'siti.rahma',
            'email' => 'siti.rahma@klinik.test',
            'password' => Hash::make('password'),
            'role' => 'doctor',
            'jabatan' => 'Dokter Gigi',
            'specialization' => 'Dokter Gigi',
            'license_number' => 'STR-209412',
            'department_id' => $den->id,
        ]);

        $nsDewi = User::create([
            'name' => 'Ns. Dewi Lestari',
            'username' => 'dewi.lestari',
            'email' => 'dewi.perawat@klinik.test',
            'password' => Hash::make('password'),
            'role' => 'nurse',
            'jabatan' => 'Perawat Triase & Bangsal',
            'specialization' => 'Perawat IGD',
            'license_number' => 'STR-442190',
            'department_id' => $gen->id,
        ]);

        $rina = User::create([
            'name' => 'Rina Kartika',
            'username' => 'rina.resepsionis',
            'email' => 'resepsionis@klinik.test',
            'password' => Hash::make('password'),
            'role' => 'receptionist',
            'jabatan' => 'Resepsionis',
            'specialization' => 'Admisi & Pendaftaran',
            'department_id' => $gen->id,
        ]);

        foreach (['antrian.lihat', 'pasien.lihat', 'rawat_jalan'] as $perm) {
            CustomAccessPermission::create(['user_id' => $drgSiti->id, 'permission' => $perm, 'is_allowed' => true, 'granted_by' => $drAndi->id]);
        }
        foreach (['antrian.lihat', 'pasien.lihat', 'igd', 'rawat_inap'] as $perm) {
            CustomAccessPermission::create(['user_id' => $nsDewi->id, 'permission' => $perm, 'is_allowed' => true, 'granted_by' => $drAndi->id]);
        }
        foreach (['antrian.lihat', 'antrian.kelola', 'pendaftaran.validasi', 'pasien.lihat', 'pasien.kelola'] as $perm) {
            CustomAccessPermission::create(['user_id' => $rina->id, 'permission' => $perm, 'is_allowed' => true, 'granted_by' => $drAndi->id]);
        }

        $p1 = Patient::create([
            'mrn' => 'RM-000001',
            'national_id' => '3174011405900003',
            'first_name' => 'Raka',
            'last_name' => 'Wijaya',
            'dob' => '1990-05-14',
            'gender' => 'male',
            'blood_type' => 'O+',
            'phone' => '081288412201',
            'address' => 'Jl. Kemang Raya No. 42, Jakarta Selatan',
            'insurance_provider' => 'BPJS Kesehatan',
            'insurance_number' => '0002148893102',
        ]);

        $p4 = Patient::create([
            'mrn' => 'RM-000004',
            'national_id' => '3171042309720002',
            'first_name' => 'Bambang',
            'last_name' => 'Sutrisno',
            'dob' => '1972-09-23',
            'gender' => 'male',
            'blood_type' => 'AB+',
            'phone' => '081194026618',
            'address' => 'Jl. Menteng Dalam No. 9, Jakarta Pusat',
            'insurance_provider' => 'BPJS Kesehatan',
            'insurance_number' => '0004410982101',
        ]);

        $sched = Schedule::create([
            'department_id' => $gen->id,
            'doctor_id' => $drAndi->id,
            'location_id' => $locPoliU->id,
            'schedule_date' => $today,
            'start_time' => '08:00:00',
            'end_time' => '21:00:00',
            'quota' => 12,
            'is_active' => true,
        ]);

        $slot1 = Slot::create(['schedule_id' => $sched->id, 'start_time' => '09:00:00', 'end_time' => '09:15:00', 'status' => 'busy']);
        Slot::create(['schedule_id' => $sched->id, 'start_time' => '19:00:00', 'end_time' => '19:15:00', 'status' => 'free']);

        $q1 = Queue::create([
            'patient_id' => $p1->id,
            'department_id' => $gen->id,
            'doctor_id' => $drAndi->id,
            'queue_date' => $today,
            'queue_number' => 1,
            'queue_code' => 'U-001',
            'priority' => 'normal',
            'status' => 'in_consultation',
            'visit_reason' => 'Batuk kering menetap dan demam ringan 3 hari',
        ]);

        Pendaftaran::create([
            'kode_pendaftaran' => 'SLN-' . now()->format('dmy') . '-001',
            'patient_id' => $p1->id,
            'department_id' => $gen->id,
            'doctor_id' => $drAndi->id,
            'schedule_id' => $sched->id,
            'slot_id' => $slot1->id,
            'queue_id' => $q1->id,
            'tanggal_kunjungan' => $today,
            'jam_kunjungan' => '09:00',
            'sumber' => 'online',
            'status_pendaftaran' => 'dalam_konsultasi',
            'identitas_sesuai' => true,
            'kunjungan_sesuai' => true,
            'bpjs_aktif' => true,
        ]);

        $svcCons = MedicalService::create(['code' => 'CONS-01', 'name' => 'Konsultasi Dokter Umum', 'category' => 'consultation', 'price' => 150000]);
        Medication::create(['kode_obat' => 'OBT-001', 'nama_obat' => 'Paracetamol', 'bentuk_sediaan' => 'Tablet', 'kekuatan' => '500 mg', 'harga_satuan' => 2500]);

        $enc1 = Encounter::create([
            'patient_id' => $p1->id,
            'queue_id' => $q1->id,
            'department_id' => $gen->id,
            'provider_id' => $drAndi->id,
            'location_id' => $locPoliU->id,
            'reason' => 'Batuk kering menetap dan demam ringan 3 hari',
            'jenis_encounter' => 'Rawat Jalan',
            'status' => 'open',
        ]);

        VitalSign::create(['encounter_id' => $enc1->id, 'patient_id' => $p1->id, 'recorded_by' => $nsDewi->id, 'recorded_at' => now(), 'bps' => 122, 'bpd' => 78, 'pulse' => 86, 'temperature' => 37.9, 'oxygen_saturation' => 98, 'weight_kg' => 72, 'height_cm' => 174]);
        SoapNote::create(['encounter_id' => $enc1->id, 'provider_id' => $drAndi->id, 'subjective' => 'Batuk 3 hari', 'objective' => 'TD 122/78', 'assessment' => 'ISPA Akut', 'plan' => 'Terapi simtomatik', 'icd10_code' => 'J06.9']);
        PatientIssue::create(['patient_id' => $p1->id, 'encounter_id' => $enc1->id, 'type' => 'allergy', 'title' => 'Amoxicillin', 'severity' => 'severe', 'reaction' => 'Urtikaria']);
        Prescription::create(['encounter_id' => $enc1->id, 'patient_id' => $p1->id, 'provider_id' => $drAndi->id, 'drug_name' => 'Paracetamol', 'dosage' => '500 mg', 'frequency' => '3x1 bila demam', 'quantity' => 10, 'start_date' => $today]);
        EncounterService::create(['encounter_id' => $enc1->id, 'medical_service_id' => $svcCons->id, 'provider_id' => $drAndi->id, 'quantity' => 1, 'unit_price' => 150000, 'discount' => 0]);

        IgdTriase::create([
            'patient_id' => $p4->id,
            'location_id' => $locIgd->id,
            'kategori' => 'merah',
            'kategori_saran' => 'merah',
            'penentu_klinis' => 'SpO2 88%, nyeri dada tipikal',
            'keluhan_utama' => 'Nyeri dada kiri menjalar ke lengan dan sesak napas',
            'tekanan_darah' => '176/104',
            'frekuensi_nadi' => 118,
            'spo2' => 88,
            'skor_gcs' => 14,
            'disposisi' => 'Observasi IGD',
            'petugas_id' => $nsDewi->id,
        ]);

        $inap = RawatInap::create([
            'patient_id' => $p4->id,
            'id_bed' => $bedVip1->id,
            'dpjp_id' => $drAndi->id,
            'diagnosis_masuk' => 'Observasi Krisis Hipertensi & Angina Pektoris',
            'status_inap' => 'Dirawat',
            'tanggal_masuk' => now()->subDay(),
        ]);
        BedStatus::where('id_location', $bedVip1->id)->update(['status_bed' => 'Terisi']);
        CpptEntri::create([
            'rawat_inap_id' => $inap->id,
            'penulis_id' => $drAndi->id,
            'profesi' => 'Dokter Penanggung Jawab',
            'subjektif' => 'Nyeri dada berkurang pasca nitrat sublingual.',
            'objektif' => 'TD 148/92, Nadi 88 x/mnt, SpO2 97%.',
            'asesmen' => 'Respons terapi awal baik.',
            'plan' => 'Lanjutkan pemantauan EKG serial.',
        ]);

        RuangOperasi::create([
            'patient_id' => $p1->id,
            'id_ruang_operasi' => $ok1->id,
            'dokter_bedah_id' => $drAndi->id,
            'nama_tindakan' => 'Eksisi Lipoma Punggung (Elektif)',
            'jenis_operasi' => 'Elektif',
            'waktu_mulai_rencana' => now()->addHours(2),
            'waktu_selesai_rencana' => now()->addHours(3),
            'status_operasi' => 'Terjadwal',
            'surgical_safety_verified' => false,
        ]);
    }
}
