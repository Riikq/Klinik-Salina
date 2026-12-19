<?php

return [
    'brand' => 'Klinik Salina',
    'timezone' => 'Asia/Jakarta',
    'registration_prefix' => 'SLN',

    // Daftar izin akses modul klinik (Tree 2 & Tree 3)
    'permissions' => [
        'antrian.lihat' => 'Lihat Papan Antrean & Jadwal',
        'antrian.kelola' => 'Panggil, Lewati, & Batalkan Antrean',
        'pendaftaran.validasi' => 'Validasi Check-In Resepsionis',
        'pasien.lihat' => 'Lihat Rekam Medis OpenEMR',
        'pasien.kelola' => 'Kelola Data Pasien & Masalah Medis',
        'jadwal.lihat' => 'Lihat Jadwal Praktik & Slot',
        'igd' => 'Pelayanan IGD & Triase (BVA-1)',
        'rawat_jalan' => 'Poli Rawat Jalan & Konsultasi',
        'rawat_inap' => 'Rawat Inap, Bed Map (ST-1) & CPPT',
        'ruang_operasi' => 'Jadwal & Checklist Ruang Operasi',
        'validasi_operasi' => 'Pengelola Hak Akses & Validasi OK',
    ],

    'slot_duration_minutes' => 15,
    'max_calls_before_auto_skip' => 3,
];
