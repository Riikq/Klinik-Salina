<?php

namespace App\Support;

final class Enum
{
    public const STATUS_PENDAFTARAN = [
        'menunggu',
        'tervalidasi',
        'dipanggil',
        'dalam_konsultasi',
        'selesai',
        'dibatalkan',
        'tidak_hadir',
    ];

    public const KATEGORI_TRIASE = ['merah', 'kuning', 'hijau', 'hitam'];

    public const DISPOSISI_IGD = ['Observasi IGD', 'Rawat Inap', 'Operasi Darurat', 'Pulang', 'Rujuk'];

    public const STATUS_BED = ['Kosong', 'Terisi', 'Dibersihkan', 'Pemeliharaan'];

    public const STATUS_INAP = ['Dirawat', 'Rencana Pulang', 'Pulang'];

    public const STATUS_OPERASI = ['Terjadwal', 'Berlangsung', 'Pasca Operasi - RR', 'Selesai', 'Dibatalkan'];
}
