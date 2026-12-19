<?php

return [
    // Jabatan di users_pegawai.jabatan yang boleh memakai semua layar petugas. Pisahkan dengan koma.
    // Jabatan lain hanya boleh sesuai baris di tabel custom_access_permissions (kode_permission).
    'jabatan_akses_penuh' => array_values(array_filter(array_map(
        fn ($j) => mb_strtolower(trim($j)),
        explode(',', env('SALINA_JABATAN_AKSES_PENUH', 'admin,administrator,resepsionis'))
    ))),

    // Lama satu slot kunjungan (menit) saat membuat slot untuk baris tabel schedule. Satu slot = satu pasien.
    'durasi_slot_menit' => max(5, (int) env('SLOT_DURASI_MENIT', 30)),
];
