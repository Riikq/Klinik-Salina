<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Encounter;
use App\Models\EncounterService;
use App\Models\MedicalService;
use App\Models\Patient;
use App\Models\PatientIssue;
use App\Models\Prescription;
use App\Models\Queue;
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

        $gen = Department::create(['code' => 'GEN', 'name' => 'Poli Umum', 'is_active' => true]);
        $den = Department::create(['code' => 'DEN', 'name' => 'Poli Gigi', 'is_active' => true]);
        $ped = Department::create(['code' => 'PED', 'name' => 'Poli Anak', 'is_active' => true]);

        $drAndi = User::create([
            'name' => 'dr. Andi Pratama',
            'email' => 'dokter@klinik.test',
            'password' => Hash::make('password'),
            'role' => 'doctor',
            'specialization' => 'Dokter Umum',
            'license_number' => 'STR-123456',
            'department_id' => $gen->id,
        ]);

        $drgSiti = User::create([
            'name' => 'drg. Siti Rahma',
            'email' => 'siti.rahma@klinik.test',
            'password' => Hash::make('password'),
            'role' => 'doctor',
            'specialization' => 'Dokter Gigi',
            'license_number' => 'STR-209412',
            'department_id' => $den->id,
        ]);

        $drBudi = User::create([
            'name' => 'dr. Budi Santoso, Sp.A',
            'email' => 'budi.santoso@klinik.test',
            'password' => Hash::make('password'),
            'role' => 'doctor',
            'specialization' => 'Spesialis Anak',
            'license_number' => 'STR-318804',
            'department_id' => $ped->id,
        ]);

        $nsDewi = User::create([
            'name' => 'Ns. Dewi Lestari',
            'email' => 'dewi.perawat@klinik.test',
            'password' => Hash::make('password'),
            'role' => 'nurse',
            'specialization' => 'Perawat Triase',
            'license_number' => 'STR-442190',
            'department_id' => $gen->id,
        ]);

        $p1 = Patient::create([
            'mrn' => 'MRN-20261102-K8A1',
            'national_id' => '3174011405900003',
            'first_name' => 'Raka',
            'last_name' => 'Wijaya',
            'dob' => '1990-05-14',
            'gender' => 'male',
            'blood_type' => 'O+',
            'phone' => '0812-8841-2201',
            'email' => 'raka.wijaya@example.id',
            'address' => 'Jl. Kemang Raya No. 42, Jakarta Selatan',
            'emergency_contact_name' => 'Dina Wijaya',
            'emergency_contact_phone' => '0812-8841-2209',
            'insurance_provider' => 'BPJS Kesehatan',
            'insurance_number' => '0002148893102',
        ]);

        $p2 = Patient::create([
            'mrn' => 'MRN-20261114-P4M2',
            'national_id' => '3174025808860011',
            'first_name' => 'Ratna',
            'last_name' => 'Puspita',
            'dob' => '1986-08-18',
            'gender' => 'female',
            'blood_type' => 'A+',
            'phone' => '0813-5520-9142',
            'email' => 'ratna.puspita@example.id',
            'address' => 'Jl. Tebet Barat Dalam No. 17, Jakarta Selatan',
            'insurance_provider' => 'Prudential Health',
            'insurance_number' => 'PRU-88412093',
        ]);

        $p3 = Patient::create([
            'mrn' => 'MRN-20261129-D7C9',
            'national_id' => '3275031102190005',
            'first_name' => 'Fajar',
            'last_name' => 'Nugroho',
            'dob' => '2019-02-11',
            'gender' => 'male',
            'blood_type' => 'B+',
            'phone' => '0815-7703-4421',
            'email' => 'ibu.fajar@example.id',
            'address' => 'Jl. Bintaro Utama Blok E2, Tangerang Selatan',
            'insurance_provider' => 'BPJS Kesehatan',
            'insurance_number' => '0003398120441',
        ]);

        $p4 = Patient::create([
            'mrn' => 'MRN-20261204-L2R5',
            'national_id' => '3171042309720002',
            'first_name' => 'Bambang',
            'last_name' => 'Sutrisno',
            'dob' => '1972-09-23',
            'gender' => 'male',
            'blood_type' => 'AB+',
            'phone' => '0811-9402-6618',
            'email' => 'bambang.s@example.id',
            'address' => 'Jl. Menteng Dalam No. 9, Jakarta Pusat',
            'insurance_provider' => 'Allianz SmartHealth',
            'insurance_number' => 'ALZ-44109821',
        ]);

        $svcCons = MedicalService::create([
            'code' => 'CONS-01',
            'name' => 'Konsultasi Dokter Umum',
            'category' => 'consultation',
            'description' => 'Pemeriksaan fisik dan konsultasi dokter umum rawat jalan.',
            'price' => 150000,
        ]);
        MedicalService::create([
            'code' => 'CONS-DEN',
            'name' => 'Konsultasi & Scaling Gigi',
            'category' => 'consultation',
            'description' => 'Pemeriksaan rongga mulut dan pembersihan karang gigi ultrasonik.',
            'price' => 275000,
        ]);
        $svcPed = MedicalService::create([
            'code' => 'CONS-PED',
            'name' => 'Konsultasi Dokter Spesialis Anak',
            'category' => 'consultation',
            'description' => 'Pemantauan tumbuh kembang anak dan pemeriksaan klinis pediatrik.',
            'price' => 185000,
        ]);
        $svcLab = MedicalService::create([
            'code' => 'LAB-CBC',
            'name' => 'Pemeriksaan Darah Lengkap',
            'category' => 'laboratory',
            'description' => 'Hemoglobin, hematokrit, leukosit, hitung jenis, dan trombosit.',
            'price' => 120000,
        ]);

        $q1 = Queue::create([
            'patient_id' => $p1->id,
            'department_id' => $gen->id,
            'doctor_id' => $drAndi->id,
            'queue_date' => $today,
            'queue_number' => 1,
            'queue_code' => 'GEN-001',
            'priority' => 'normal',
            'status' => 'in_consultation',
            'visit_reason' => 'Batuk kering menetap dan demam ringan sejak 3 hari',
            'called_at' => now()->subMinutes(42),
        ]);

        Queue::create([
            'patient_id' => $p4->id,
            'department_id' => $gen->id,
            'doctor_id' => $drAndi->id,
            'queue_date' => $today,
            'queue_number' => 2,
            'queue_code' => 'GEN-002',
            'priority' => 'urgent',
            'status' => 'waiting',
            'visit_reason' => 'Tekanan darah tinggi (170/100) disertai sakit kepala bagian belakang',
        ]);

        Queue::create([
            'patient_id' => $p2->id,
            'department_id' => $den->id,
            'doctor_id' => $drgSiti->id,
            'queue_date' => $today,
            'queue_number' => 1,
            'queue_code' => 'DEN-001',
            'priority' => 'normal',
            'status' => 'called',
            'visit_reason' => 'Gigi geraham bawah ngilu saat minum air dingin',
            'called_at' => now()->subMinutes(8),
        ]);

        $q5 = Queue::create([
            'patient_id' => $p3->id,
            'department_id' => $ped->id,
            'doctor_id' => $drBudi->id,
            'queue_date' => $today,
            'queue_number' => 1,
            'queue_code' => 'PED-001',
            'priority' => 'normal',
            'status' => 'completed',
            'visit_reason' => 'Kontrol rutin anak dan evaluasi pertumbuhan',
            'called_at' => now()->subMinutes(95),
            'completed_at' => now()->subMinutes(68),
        ]);

        $enc1 = Encounter::create([
            'patient_id' => $p1->id,
            'queue_id' => $q1->id,
            'department_id' => $gen->id,
            'provider_id' => $drAndi->id,
            'encounter_date' => now()->subMinutes(40),
            'onset_date' => now()->subDays(3)->toDateString(),
            'reason' => 'Batuk kering menetap dan demam ringan sejak 3 hari',
            'status' => 'open',
        ]);

        VitalSign::create([
            'encounter_id' => $enc1->id,
            'patient_id' => $p1->id,
            'recorded_by' => $nsDewi->id,
            'recorded_at' => now()->subMinutes(36),
            'bps' => 122,
            'bpd' => 78,
            'pulse' => 86,
            'respiration' => 18,
            'temperature' => 37.9,
            'temp_method' => 'Timpanik',
            'oxygen_saturation' => 98,
            'weight_kg' => 72,
            'height_cm' => 174,
            'notes' => 'Tampak eritema ringan pada faring saat triase.',
        ]);

        SoapNote::create([
            'encounter_id' => $enc1->id,
            'provider_id' => $drAndi->id,
            'subjective' => 'Laki-laki 36 tahun mengeluhkan batuk tidak berdahak dan demam ringan selama 3 hari.',
            'objective' => 'TD 122/78, Nadi 86, Suhu 37,9°C, SpO2 98%. Orofaring hiperemis ringan.',
            'assessment' => 'Infeksi saluran pernapasan atas akut (ISPA), kemungkinan besar etiologi virus.',
            'plan' => 'Hidrasi cukup, istirahat, Paracetamol bila demam, cek darah lengkap.',
            'icd10_code' => 'J06.9',
        ]);

        PatientIssue::create([
            'patient_id' => $p1->id,
            'encounter_id' => $enc1->id,
            'type' => 'allergy',
            'title' => 'Amoxicillin / Penisilin',
            'diagnosis_code' => 'Z88.0',
            'begdate' => '2018-04-12',
            'severity' => 'severe',
            'reaction' => 'Urtikaria menyeluruh dan pembengkakan wajah',
            'comments' => 'Hindari seluruh golongan penisilin beta-laktam.',
            'is_active' => true,
        ]);

        Prescription::create([
            'encounter_id' => $enc1->id,
            'patient_id' => $p1->id,
            'provider_id' => $drAndi->id,
            'drug_name' => 'Paracetamol',
            'dosage' => '500 mg',
            'form' => 'Tablet',
            'route' => 'Oral',
            'frequency' => '3 kali sehari bila demam',
            'quantity' => 12,
            'refills' => 0,
            'instructions' => 'Diminum sesudah makan jika suhu tubuh > 37,8°C.',
            'start_date' => $today,
        ]);

        EncounterService::create([
            'encounter_id' => $enc1->id,
            'medical_service_id' => $svcCons->id,
            'provider_id' => $drAndi->id,
            'quantity' => 1,
            'unit_price' => $svcCons->price,
            'discount' => 0,
            'clinical_notes' => 'Kunjungan rawat jalan umum',
            'billing_status' => 'unbilled',
        ]);

        EncounterService::create([
            'encounter_id' => $enc1->id,
            'medical_service_id' => $svcLab->id,
            'provider_id' => $drAndi->id,
            'quantity' => 1,
            'unit_price' => $svcLab->price,
            'discount' => 0,
            'clinical_notes' => 'Evaluasi ISPA demam',
            'billing_status' => 'unbilled',
        ]);

        $enc2 = Encounter::create([
            'patient_id' => $p3->id,
            'queue_id' => $q5->id,
            'department_id' => $ped->id,
            'provider_id' => $drBudi->id,
            'encounter_date' => now()->subMinutes(92),
            'onset_date' => $today,
            'reason' => 'Kontrol rutin anak dan evaluasi pertumbuhan',
            'status' => 'closed',
        ]);

        EncounterService::create([
            'encounter_id' => $enc2->id,
            'medical_service_id' => $svcPed->id,
            'provider_id' => $drBudi->id,
            'quantity' => 1,
            'unit_price' => $svcPed->price,
            'discount' => 0,
            'clinical_notes' => 'Kontrol rutin selesai',
            'billing_status' => 'paid',
        ]);
    }
}
