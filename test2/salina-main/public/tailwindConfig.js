tailwind.config = {
    theme: {
        extend: {

            // 1. Font
            fontFamily: {
                sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
            },

            // 2. Warna
            colors: {
                ink: '#111827',     // teks utama
                muted: '#6B7280',   // teks sekunder
                line: '#E5E7EB',    // garis / border
                sage: {             // warna utama
                    50: '#F9FAF8',  // latar halaman
                    100: '#EFF3EC', // isian lembut (badge, avatar, kotak info)
                    200: '#DCE5D5', // border lembut
                    600: '#5A7548',
                    700: '#475E38', // tombol, teks aktif
                    800: '#3A4D2E', // hover tombol
                },
                // warna status antrian (border ditambahkan supaya badge sama persis seperti sebelumnya)
                status: {
                    menunggu:  { bg: '#FFFBEB', text: '#B45309', border: '#FDE68A' },
                    dipanggil: { bg: '#F0F9FF', text: '#0369A1', border: '#BAE6FD' },
                    diperiksa: { bg: '#EEF2FF', text: '#4338CA', border: '#C7D2FE' },
                    selesai:   { bg: '#EFF3EC', text: '#475E38', border: '#DCE5D5' },
                    batal:     { bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3' },
                },
            },

            // 3. Ukuran teks
            fontSize: {
                judul: ['24px', '1.2'],   // judul halaman
                seksi: ['16px', '1.4'],   // judul card
                isi:   ['14px', '1.5'],
                kecil: ['12px', '1.4'],
                nomor: ['36px', '1.1'],   // nomor antrian besar
                judulBesar: ['36px', '1.1'],  // judul halaman resepsionis
                seksiBesar: ['20px', '1.3'],  // judul card & nomor antrian di tabel resepsionis
            },

            // 4. Sudut & lebar
            borderRadius: {
                kartu: '12px',
            },
            maxWidth: {
                halaman: '1152px',
            },
            width: {
                sidebar: '256px',         // satu angka, dipakai sidebar & padding konten
            },
            spacing: {
                sidebar: '256px',         // agar bisa dipakai di pl-sidebar
            },
        },
    },
};
