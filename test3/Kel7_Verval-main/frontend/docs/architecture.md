# Arsitektur

Aplikasi multi-page dengan HTML per route, stylesheet dasar `css/style.css` dan penyesuaian responsif `css/responsive.css`, renderer dan event handler `js/app.js`, adapter asinkron `js/service.js`, dan data fiktif di `data/clinic.json`. Path dihitung relatif terhadap root aplikasi sehingga dapat dipasang pada subdirektori static hosting. Tiap hasil transaksi disimpan berdasarkan jenis layanan pada sessionStorage. Halaman selesai tanpa hasil yang sesuai menunjukkan keadaan kosong.

Pemisahan komponen dan stylesheet saat ini masih terbatas; renderer aplikasi masih terpusat dalam satu modul dan perlu dipecah sebelum pengembangan lebih lanjut. Pilihan poli tanpa data pasien tidak mengizinkan konfirmasi. Penyimpanan tidak mengubah status klinis, ketersediaan tempat tidur atau checklist operasi.
