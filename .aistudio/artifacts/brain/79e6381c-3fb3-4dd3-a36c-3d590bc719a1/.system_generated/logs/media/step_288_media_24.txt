<?php
/**
 * Pengaturan modul Layanan Medis. Sesuaikan dengan ISI data tim di database Railway.
 * Jalankan `php artisan salina:cek-db` untuk melihat nilai enum dan jenis lokasi yang sebenarnya.
 */
return [
    // Nilai location.jenis_lokasi (huruf kecil) yang dianggap Bed / Ruang Operasi / IGD
    'lokasi' => [
        'bed'    => ['bed', 'tempat tidur', 'kamar', 'kamar rawat inap'],
        'operasi'=> ['ruang operasi', 'operasi', 'ok'],
        'igd'    => ['igd', 'instalasi gawat darurat', 'emergency'],
    ],
    'encounter' => [
        'jenis'  => ['igd' => 'Emergency', 'rajal' => 'Rawat Jalan', 'ranap' => 'Rawat Inap', 'operasi' => 'Operasi'],
        'status' => ['aktif' => 'in-progress', 'selesai' => 'finished', 'batal' => 'cancelled'],
    ],
    'tarif' => ['rajal' => 75000, 'bed_per_malam' => 300000],
    'modul' => ['igd' => 'IGD & Triase', 'rawat_jalan' => 'Rawat Jalan', 'rawat_inap' => 'Rawat Inap & Bed', 'ruang_operasi' => 'Ruang Operasi'],

    // Pemetaan status logis -> kemungkinan nilai enum di database (dinormalisasi: huruf kecil tanpa simbol)
    'sinonim' => [
        'menunggu'  => ['menunggu', 'waiting', 'booked', 'pending', 'registered', 'terdaftar'],
        'dipanggil' => ['dipanggil', 'called'],
        'diperiksa' => ['sedangdiperiksa', 'diperiksa', 'inprogress', 'dilayani', 'sedangdilayani', 'proses'],
        'selesai'   => ['selesai', 'finished', 'done', 'completed', 'fulfilled'],
        'batal'     => ['dibatalkan', 'batal', 'cancelled', 'canceled'],
        'merah'     => ['merah', 'red', 'p1', 'resusitasi'],
        'kuning'    => ['kuning', 'yellow', 'p2', 'urgen'],
        'hijau'     => ['hijau', 'green', 'p3', 'nonurgen'],
        'hitam'     => ['hitam', 'black', 'meninggal', 'p0'],
        'aktif'     => ['aktif', 'active', 'enabled'],
    ],
    'label' => ['menunggu' => 'Menunggu', 'dipanggil' => 'Dipanggil', 'diperiksa' => 'Sedang Diperiksa', 'selesai' => 'Selesai', 'batal' => 'Dibatalkan',
                'merah' => 'Merah', 'kuning' => 'Kuning', 'hijau' => 'Hijau', 'hitam' => 'Hitam', 'aktif' => 'Aktif'],
];
