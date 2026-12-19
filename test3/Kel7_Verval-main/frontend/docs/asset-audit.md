# Audit asal aset grafis

Audit dilakukan terhadap HTML, JavaScript, JSON, CSS, `assets/`, inline SVG, data URI, canvas, font dan favicon. Figma `poAkYJq7kRYCjHdaiQvuli` tidak dapat diakses oleh koneksi Figma (permintaan sesi ditolak); sumber yang diverifikasi adalah `references/klinik.pdf`. PNG dari vektor PDF di bawah merupakan render area elemen asli pada 3× ukuran koordinat PDF, bukan gambar ulang atau satu halaman penuh. Render mempertahankan warna dan proporsi; area latar di sekitar elemen tetap menjadi bagian gambar karena PDF berisi latar opak. Avatar diambil dari raster tertanam dan soft mask aslinya, 64 × 64 px. Aset tersimpan lokal; tidak ada CDN grafis.

| Aset | Lokasi | Sumber dan halaman / koordinat PDF (pt) | Format | Status |
|---|---|---|---|---|
| Logo navbar dan sidebar | `assets/logo/salina-navbar.png` | PDF 1, (80,21)–(256,57) | PNG, render vektor | Sumber terverifikasi; versi putih |
| Logo footer | `assets/logo/salina-footer.png` | PDF 1, (80,1206)–(256,1242) | PNG, render vektor | Sumber terverifikasi; latar footer |
| Favicon tanda logo | `assets/logo/salina-mark.png` | PDF 1, (81,25)–(109,50) | PNG, render vektor | Sumber terverifikasi |
| Ilustrasi hero | `assets/illustrations/hero-full-reference.png` | PDF 1, (876,130)–(1356,452) | PNG, render vektor 3× | Sumber terverifikasi; meliputi garis luar hero, latar opak |
| Ikon lima kartu layanan | `assets/icons/service-{rawat-jalan,rawat-inap,igd,ruang-operasi,aktivitas-medis}.png` | PDF 1, lima kotak 42 × 42 pada y=680–722 | PNG, render vektor | Sumber terverifikasi |
| Ikon tiga pilihan poli mobile | `assets/icons/{poli-umum,poli-gigi,kesehatan-ibu-anak}-mobile.png` | PDF 2, x=44–92, y=426.5–474.5, 583.5–631.5, 733–781 | PNG, render vektor | Sumber terverifikasi; latar asli opak |
| Ikon navigasi dashboard dan layanan | `assets/icons/nav-{dashboard,rawat-jalan,rawat-inap,igd,ruang-operasi,aktivitas-medis}.png` | PDF 8, x=28–46, baris sidebar; Rawat Jalan dari PDF 7, y=189–207 | PNG, render vektor | Sumber terverifikasi; bidang latar putih; CSS multiply mempertahankan keterbacaan pada item aktif |
| Ikon kembali mobile | `assets/icons/mobile-back.png` | PDF 2, (20,66)–(40,86) | PNG, render vektor | Sumber terverifikasi |
| Ikon sukses | `assets/icons/success.png` | PDF 9, (273,294)–(321,342) | PNG, render vektor | Sumber terverifikasi |
| Avatar mobile | `assets/avatars/mobile-reference.png` | PDF 2–6, gambar tertanam xref 921 dan soft mask xref 919 | PNG RGBA | Sumber terverifikasi, ukuran asli 64 × 64 |
| Avatar desktop | Teks `NS` di `js/app.js` | PDF 7–17 menampilkan inisial NS | HTML dan CSS | Teks dan lingkaran antarmuka, bukan gambar generatif |
| Font | `Arial, Helvetica, sans-serif` pada `css/style.css` | PDF memakai glyph Type 3 tanpa nama keluarga teridentifikasi | Font sistem | **Belum diverifikasi sebagai font asli**; bukan aset font ekspor, perlu file font/nama dan izin lisensi dari Figma |

Lisensi PDF/desain dan hak penggunaan aset turunannya belum disediakan; asal dari PDF terverifikasi, **izin distribusi atau penggunaan di luar tugas belum diverifikasi**. Figma dapat menyediakan ekspor SVG asli yang lebih fleksibel dan font yang benar jika akses diberikan. Versi PNG di atas merasterisasi vektor pada 3×, sehingga bukan file vektor asli dan detail di luar batas crop tidak disertakan.

## Temuan dan tindakan

Logo dan favicon SVG buatan, ikon Unicode/emoji pengganti, ikon sukses karakter dan dekorasi hero CSS buatan dihapus. Tidak ada SVG inline/terpisah, data URI gambar, canvas, gambar generatif, atau sumber gambar eksternal yang ditemukan dalam kode runtime. Panah dekoratif buatan dalam label dihapus; tombol kembali memakai ikon asli PDF dengan nama yang dapat diakses. Elemen UI seperti lingkaran avatar inisial, radio, badge, border, kartu dan tombol tetap HTML/CSS.

## Yang masih diperlukan dari Figma

- Nama dan file font asli beserta izin penggunaan; PDF hanya menunjukkan Type 3 tanpa nama.
- Ekspor logo, ikon dan ilustrasi sebagai vektor asli dengan transparansi untuk menggantikan render PDF yang memiliki latar opak, terutama ikon sidebar pada item aktif dan dekorasi hero di berbagai warna/ukuran.
- Ikon panah tautan dan aset lain yang belum dipasang sesuai node referensi; tidak digunakan pengganti generik.
- Hak/lisensi publikasi untuk seluruh aset dan desain, bila aplikasi akan dipublikasikan.

Tidak ada klaim bahwa seluruh elemen visual yang belum diimplementasikan sudah tersedia; audit ini mencatat aset yang dipakai dan kesenjangan yang diketahui.

## Pemeriksaan objek font dan kebutuhan ekspor lanjutan

Pemeriksaan seluruh 17 halaman menemukan 35 resource font PDF: seluruhnya `/Subtype /Type3`, seluruh `/BaseFont` dan `/FontFamily` kosong, dan seluruh descriptor memiliki `/FontName /FigmaGlyphs`. Nama tersebut adalah nama glyph generik pada ekspor, bukan identifikasi keluarga atau nama PostScript font sumber. Tidak ditemukan `/FontFile`, `/FontFile2`, atau `/FontFile3`; yang tersedia adalah program glyph (`/CharProcs`) dan pemetaan Unicode. Bentuknya sans-serif, tetapi kemiripan bentuk tidak cukup untuk menentukan nama font atau lisensi. Figma tidak dapat diakses pada pemeriksaan sebelumnya; belum ada bukti hak untuk memakai file font asli. Arial/Helvetica tetap fallback, bukan klaim font asli.

Mohon periksa di Figma, lalu sediakan jika izinnya tersedia:

| Diperlukan | Referensi dan lokasi | Format yang diminta |
|---|---|---|
| Nama keluarga, weight/style, ukuran dan line-height font | Teks judul, isi, tombol dan label pada PDF 1–17, khususnya judul 1, 2 dan 7 | Nama family/PostScript dan berkas WOFF2 regular, medium, bold beserta lisensi |
| Logo lengkap dan favicon | PDF 1, (80,21)–(256,57), simbol di (81,25)–(109,50); PDF 7–17 sidebar | SVG ekspor asli transparan, viewBox asli |
| Ilustrasi hero lengkap | PDF 1, (876,130)–(1356,452) | SVG asli transparan atau PNG transparan resolusi penuh |
| Ikon sidebar dan lima kartu layanan | PDF 7–17 sidebar x≈28–46; PDF 1 kartu y=680–722 | SVG asli per ikon dengan viewBox dan warna asli |
| Ikon tautan dan tombol | PDF 1 tombol navbar (1222,16)–(1368,59), tombol hero (72,401)–(400,447), CTA kartu sekitar y=833 | SVG ekspor asli transparan |
| Ikon tiga poli dan kembali | PDF 2, x=44–92 pada y=426.5–474.5, 583.5–631.5 dan 733–781; kembali (20,66)–(40,86) | SVG asli transparan per ikon |
| Ikon sukses | PDF 9, (273,294)–(321,342), juga PDF 11/13/15/17 | SVG asli transparan |

Ilustrasi hero yang sebelumnya terpotong telah diganti oleh render PNG 3× dari area vektor PDF yang lebih lengkap; file potongan lama yang tidak lagi digunakan dihapus. Ini masih render PDF dengan latar opak, bukan ekspor SVG Figma. Lisensi publikasi desain dan foto avatar tetap belum terverifikasi.
