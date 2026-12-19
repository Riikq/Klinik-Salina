# Audit desain Klinik Salina

PDF berisi 17 frame. Hasil render halaman berada sementara di `/tmp/klinik-reference/`. PDF menggunakan glyph Type 3 (`Unnamed-T3`); keluarga font asli dan aset logo terpisah tidak tersedia. Implementasi menggunakan Arial; logo, ikon, ilustrasi hero dan avatar sekarang diambil dari PDF sebagaimana dicatat di asset-audit.md. Tipografi dan sebagian detail visual masih berbeda.

| Frame | Referensi | Ukuran PDF (pt) | Route |
|---|---|---:|---|
| 1 | Beranda desktop | 1440 × 1261 | / |
| 2 | Rawat Jalan mobile | 402 × 1154 | /pages/rawat-jalan/ |
| 3 | Rawat Inap mobile | 402 × 1010 | /pages/rawat-inap/ |
| 4 | IGD mobile | 402 × 905 | /pages/igd/ |
| 5 | Ruang Operasi mobile | 402 × 923 | /pages/ruang-operasi/ |
| 6 | Aktivitas Medis mobile | 402 × 1339 | /pages/aktivitas-medis/ |
| 7 | Dashboard desktop | 1440 × 1024 | /pages/dashboard.html |
| 8–17 | Lima layanan dan lima penyelesaian desktop, berurutan | 1440 × 1024 masing-masing | /pages/{layanan}/index.html dan selesai.html |

Ukuran ini merupakan kotak PDF dan belum dibuktikan sebagai ukuran frame CSS asli Figma. Warna fill PDF yang sering muncul: hijau `#4f6345`, sage `#e7ebdd`, cream `#f3ede3`, teks `#3e392f`, teks sekunder `#716657`, border `#e4e4e4`, putih `#ffffff`. Sidebar sekitar 216 pt, topbar sekitar 80 pt. Homepage terdiri atas navbar, hero hijau, direktori, pengenalan, langkah dan footer. Workspace desktop memakai sidebar, topbar, stepper, tabel/statistik, dan panel samping; mobile memakai header, kartu vertikal dan formulir satu kolom. Status bar perangkat dihilangkan. Beranda, dashboard dan lima penyelesaian mobile adalah adaptasi, bukan frame asli. Lima layanan mobile memiliki referensi sendiri.

Komponen bersama: logo, navigasi, kartu layanan, statistik, panel, status, pilihan pasien, stepper, formulir, dan tombol. Perbedaan yang diketahui: font asli belum tersedia, aset PDF dirasterisasi dari area sumber; beberapa tabel desktop menjadi daftar dan tata letak mobile, teks, ukuran serta jarak belum identik. Kesamaan 100% belum diverifikasi. Detail tindak lanjut/kolom input yang dapat dipakai ditambahkan untuk alur simulasi; desktop dan mobile menggunakan state sama.

## Pemeriksaan lanjutan per frame

Semua frame dibandingkan berdampingan dan dalam overlay 50% pada ukuran PDF. Bukti berada di `tests/visual/captures/frame-NN-side-by-side.png` dan `frame-NN-overlay.png`; referensi mobile dipotong 44 px di atas untuk menghilangkan status bar perangkat, tanpa memotong konten aplikasi. Ukuran PDF merupakan ukuran rendering referensi, belum bukti dimensi node Figma.

Status “beda” berarti telah ditinjau tetapi belum identik; tidak ada frame yang dinyatakan pixel-perfect. Temuan font yang sama untuk semua frame: PDF menggunakan glyph Type 3 tanpa nama font yang dapat diidentifikasi, sedangkan aplikasi menggunakan Arial/Helvetica sistem.

| Frame | Halaman | Perbedaan awal | Perbaikan | Perbedaan tersisa | Status | Screenshot / overlay |
|---:|---|---|---|---|---|---|
| 1 | Beranda | Konten, ukuran dan ikon | Teks referensi dan aset PDF | Font, ukuran hero, ikon tautan dan jarak | Beda | `tests/visual/captures/frame-01-side-by-side.png` |
| 2 | Rawat Jalan mobile | Ringkasan, kartu pasien dan tombol | Ringkasan, ikon poli, antrean, alur dan dua tindakan | Font, jarak dan label | Beda | `tests/visual/captures/frame-02-side-by-side.png` |
| 3 | Rawat Inap mobile | Ringkasan dan pasien terpisah dari referensi | Ringkasan tempat tidur dan kartu pasien | Catatan tambahan untuk fungsi, font dan jarak | Beda | `tests/visual/captures/frame-03-side-by-side.png` |
| 4 | IGD mobile | Ringkasan dan tindak lanjut berbeda | Ringkasan triase, kartu dan tindak lanjut | Catatan tambahan, warna status dan jarak | Beda | `tests/visual/captures/frame-04-side-by-side.png` |
| 5 | Ruang Operasi mobile | Ringkasan dan kesiapan berbeda | Ringkasan jadwal, kartu, panel kesiapan | Catatan tambahan dan detail font/jarak | Beda | `tests/visual/captures/frame-05-side-by-side.png` |
| 6 | Aktivitas Medis mobile | Kartu pasien hilang; SOAP terisi | Kartu pasien dan placeholder sesuai referensi saat mulai mobile | Input tanggal/waktu terpisah untuk interaksi; font dan tinggi kontrol | Beda | `tests/visual/captures/frame-06-side-by-side.png` |
| 7 | Dashboard | Sidebar dan teks/kartu berbeda | Geometri sidebar, teks dan warna | Font, tabel dan jarak panel | Beda | `tests/visual/captures/frame-07-side-by-side.png` |
| 8 | Rawat Jalan desktop | Sidebar, tabel dan teks terlalu kecil | Sidebar, header tabel, status dan ukuran teks | Font, pengukuran baris dan jarak panel | Beda | `tests/visual/captures/frame-08-side-by-side.png` |
| 9 | Penyelesaian Rawat Jalan | Panel informasi meregang | Panel grid disejajarkan di atas | Font, teks rincian dan dimensi kartu | Beda | `tests/visual/captures/frame-09-side-by-side.png` |
| 10 | Rawat Inap desktop | Sidebar dan isi tabel | Geometri dan tipografi bersama | Ruang perawatan masih berupa daftar; catatan tambahan | Beda | `tests/visual/captures/frame-10-side-by-side.png` |
| 11 | Penyelesaian Rawat Inap | Panel informasi meregang | Panel grid disejajarkan di atas | Font, rincian dan dimensi kartu | Beda | `tests/visual/captures/frame-11-side-by-side.png` |
| 12 | IGD desktop | Sidebar dan isi tabel | Geometri dan tipografi bersama | Tampilan daftar/pilihan dan catatan tambahan | Beda | `tests/visual/captures/frame-12-side-by-side.png` |
| 13 | Penyelesaian IGD | Panel informasi meregang | Panel grid disejajarkan di atas | Font, rincian dan dimensi kartu | Beda | `tests/visual/captures/frame-13-side-by-side.png` |
| 14 | Ruang Operasi desktop | Sidebar dan isi tabel | Geometri dan tipografi bersama | Tampilan daftar dan catatan tambahan | Beda | `tests/visual/captures/frame-14-side-by-side.png` |
| 15 | Penyelesaian Ruang Operasi | Panel informasi meregang | Panel grid disejajarkan di atas | Font, rincian dan dimensi kartu | Beda | `tests/visual/captures/frame-15-side-by-side.png` |
| 16 | Aktivitas Medis desktop | Label dan ukuran form | Tipografi bersama; input tidak lagi bold | Tanggal/waktu terpisah, font dan dimensi form | Beda | `tests/visual/captures/frame-16-side-by-side.png` |
| 17 | Penyelesaian Aktivitas Medis | Panel informasi meregang | Panel grid disejajarkan di atas | Font, isi ringkasan dan dimensi kartu | Beda | `tests/visual/captures/frame-17-side-by-side.png` |

## Koreksi geometri dan bukti terbaru

Pada viewport 1440, ukuran sumber PDF menunjukkan navbar y=0–75, hero y=75–507 (432 px), isi direktori mulai x=72, kartu y≈661–867 (206 px), panel bawah y≈915–1140 (225 px), dan footer y=1184–1261. Ukuran tersebut digunakan untuk memperbaiki beranda desktop; screenshot aktual berukuran 1440 × 1261. Ilustrasi hero kini memuat area PDF (876,130)–(1356,452), termasuk garis luar. Judul hero dan direktori menggunakan ukuran PDF 62 dan 34 px; font sistem tetap berbeda. Kolom tabel poliklinik disesuaikan ke proporsi sekitar 31% / 35% / 34% berdasarkan posisi kolom sumber. Select mobile memakai `appearance:none` namun tetap kontrol native dan dapat digunakan dengan keyboard.

Overlay terbaru tetap menunjukkan perbedaan nyata pada bentuk dan posisi glyph, beberapa detail tombol/ikon, isi dan jarak panel, dan form mobile (tanggal serta waktu masih dua kontrol native). Hasilnya belum pixel-perfect. Screenshot dan overlay terbaru tersedia pada `tests/visual/captures/frame-NN-side-by-side.png` serta `frame-NN-overlay.png`.
