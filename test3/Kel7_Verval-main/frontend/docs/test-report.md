# Laporan pengujian

## Hasil aktual

- Server `python3 -m http.server 8080`: HTTP 200 untuk beranda dan route Rawat Jalan.
- `node --check` untuk dua modul JavaScript: lulus.
- Playwright dengan browser cache Chromium dan Firefox: masing-masing 17 pemeriksaan navigasi/simpan, termasuk lima URL selesai langsung dalam sesi kosong, pemilihan pasien IGD dan jadwal operasi, lima penyimpanan, dan lima viewport mobile; tidak ada page error atau HTTP 4xx/5xx yang tercatat. Screenshot 17 frame tersimpan di `tests/visual/captures/` (hasil pengujian internal, tidak untuk deployment).
- Chromium: 119 assertion lulus, 0 gagal. Meliputi menu luar scope, anchor, status lima layanan, refresh hasil, poli tanpa data, checklist serta overflow pada tujuh halaman di 15 lebar: 320, 360, 375, 390, 402, 414, 430, 768, 820, 1024, 1280, 1366, 1440, 1920 dan 2560 px. Tidak ada page error tercatat. Ini bukan pengujian menyeluruh semua halaman selesai, zoom, orientasi, keyboard atau perangkat fisik.
- Chromium: validasi konteks draf kosong dan penyimpanan draf yang terisi lulus.
- WebKit gagal diluncurkan di lingkungan ini; kompatibilitas WebKit/Safari belum teruji. Tidak ada pengujian perangkat fisik atau audit aksesibilitas otomatis.

## Perbandingan visual

Semua 17 halaman PDF telah dirender dan diperiksa sebagai inventaris desain; 17 screenshot aplikasi telah dibuat. Perbandingan terperinci yang dilakukan baru Rawat Jalan desktop dan mobile: komposisi utama serupa, tetapi ukuran/posisi, tabel, kartu, logo, avatar, ikon dan tipografi masih berbeda. Nilai warna diperbaiki dengan warna fill PDF; pengujian overlay/diff dan iterasi visual seluruh frame belum dilakukan. Screenshot pada putaran awal dibuat sebelum penyesuaian warna; screenshot terbaru diambil ulang setelah audit aset sebagaimana dicatat di bawah. Area status bar perangkat tidak diimplementasikan. Tidak ada klaim pixel-perfect.

## Keterbatasan

Belum semua tindakan, aksesibilitas, error penyimpanan, keyboard, pergantian viewport saat mengisi formulir, dan seluruh route pada seluruh lebar diuji. Test otomatis lengkap tidak tersedia sebagai satu suite; `tests/functional.cjs` menyediakan pemeriksaan status dan lebar layar dengan Playwright yang dipasang terpisah dan server pada port 8080. Tampilan mobile dan detail referensi masih memerlukan penyempurnaan. Mock adapter dan renderer belum dipisah menjadi semua komponen yang direncanakan. Tidak ada integrasi back-end atau jaminan keamanan produksi.

## Verifikasi setelah audit aset

- Figma tidak dapat mengakses file; aset grafis diambil dari PDF. Lihat `docs/asset-audit.md` untuk asal, crop, keterbatasan transparansi, font dan lisensi.
- Seluruh 17 screenshot baru dibuat setelah penggantian aset dan disusun berdampingan dengan PDF di `tests/visual/captures/comparison-01.png`, `comparison-07.png`, dan `comparison-13.png`. Perbandingan visual keseluruhan menunjukkan aset utama sesuai sumber PDF, tetapi belum pixel-perfect: dimensi dan susunan homepage berbeda, mobile memiliki konten/spacing dan tata letak berbeda, serta kartu, tabel, font, penempatan sidebar dan panel desktop masih berbeda. Ini adalah pemeriksaan berdampingan, bukan skor pixel-diff atau bukti kesamaan 100%.
- Chromium dan Firefox: masing-masing 17 pemeriksaan rute dan tindakan lulus tanpa page error atau resource HTTP gagal. WebKit gagal diluncurkan sehingga tetap belum teruji.
- Chromium: pemeriksaan pemuatan gambar dan overflow pada 12 route di lebar 320, 402, dan 1440 px: 36 kombinasi, tidak ditemukan gambar rusak atau overflow. Layout Shift API melaporkan maksimum 0 selama pemuatan awal yang diukur; bukan jaminan tidak ada pergeseran pada seluruh perangkat atau interaksi. Halaman selesai dalam pemeriksaan ini menggunakan state langsung tanpa transaksi.
- Pengujian pertama terputus karena server lama berhenti; server dinyalakan kembali dan tes di atas diulangi. Pengujian tidak mencakup semua perangkat, perubahan jaringan atau seluruh interaksi.

- Chromium: 119 assertion navigasi, status, refresh dan overflow kembali lulus setelah penggantian aset; tidak ada page error.

## Verifikasi lanjutan — iterasi saat ini

- `tests/advanced.cjs`, Chromium: 208 pemeriksaan lulus, 0 gagal. Mencakup pemilihan keyboard dan fokus, draf dan perubahan viewport, validasi, simulasi kegagalan sessionStorage, percobaan submit ganda, lima halaman penyelesaian dibuka langsung, refresh, serta 12 route pada 15 lebar yang diminta dan satu ukuran landscape. Pemeriksaan route menguji overflow horizontal, gambar rusak dan ID ganda; pemeriksaan ini tidak membuktikan tidak adanya setiap bentuk overlap atau pemotongan teks.
- Playwright Chromium dan Firefox: masing-masing 17 pemeriksaan rute/tindakan dengan screenshot, tanpa page error atau respons HTTP gagal yang tercatat. Screenshot disimpan dalam `tests/visual/captures/`.
- Axe-core pada Chromium: tujuh halaman utama pada lebar 402 dan 1440 px, 14 kombinasi; tidak ada pelanggaran yang dilaporkan untuk tag WCAG 2 A/AA dan 2.1 A/AA yang dijalankan. Halaman penyelesaian, WCAG 2.2, pembaca layar dan perangkat fisik belum diaudit secara menyeluruh; hasil otomatis bukan sertifikasi aksesibilitas.
- WebKit tidak berhasil diluncurkan. Menjalankan binary WebKit langsung menunjukkan `libgtk-4.so.1: cannot open shared object file`. Tidak ada perubahan paket atau konfigurasi sistem untuk mengatasinya. Tidak ada klaim Safari asli atau perangkat fisik.
- `tests/visual/compare.py` menghasilkan 17 perbandingan berdampingan dan 17 overlay; untuk lima frame mobile, 44 px status bar perangkat dihapus dari referensi. Bukti per-frame dan temuan ada pada `docs/design-audit.md`. Perbandingan menunjukkan perbedaan material tersisa; pixel-perfect belum tercapai.
- Kualitas kode belum dapat dinyatakan selesai sepenuhnya: renderer masih terpusat dan stylesheet memiliki beberapa aturan override dari iterasi; pembersihan dan pemisahan komponen menyeluruh masih diperlukan. Tidak ada framework runtime yang ditambahkan.
- Suite lama `tests/functional.cjs` kembali lulus 119 assertion dengan 0 page error setelah selector diperbaiki agar mengklik label poliklinik yang memang terlihat. Sebelum perbaikan, test mencoba mengklik input radio desktop yang secara visual tersembunyi dan gagal; pemilihan dengan keyboard tetap diuji terpisah pada suite lanjutan.

## Verifikasi refinemen aset dan geometri

- Sebelum perubahan, suite lanjutan melewati 208 pemeriksaan setelah tes diperbaiki untuk menunggu `image.decode()`; satu kegagalan awal pada lebar 320 disebabkan pemeriksaan aset sebelum pemuatan selesai, dan pemeriksaan terpisah menunjukkan tidak ada overflow atau gambar rusak setelah pemuatan. Suite lama sebelum perubahan lulus 119 assertion.
- Setelah pemisahan stylesheet dan pembuangan selector mati, screenshot Chromium untuk beranda desktop, Rawat Jalan desktop/mobile dan formulir mobile dibandingkan per piksel sebelum/sesudah; keempatnya identik. Setelah perubahan geometri dan aset, semua 17 screenshot diambil ulang, disandingkan dan dioverlay dengan PDF. Analisis tersisa tersedia di `docs/design-audit.md`.
- Hasil akhir Chromium: 210 pemeriksaan lanjutan lulus, 0 gagal. Dua pemeriksaan tambahan memastikan tombol Daftar Online pada panel referensi menampilkan pemberitahuan demonstrasi yang sama dan tidak menavigasi ke halaman baru. Chromium dan Firefox masing-masing lulus 17 pemeriksaan rute/transaksi dan screenshot, tanpa page error atau HTTP gagal yang tercatat.
- Axe-core Chromium pada tujuh halaman utama dalam lebar 402 dan 1440 px: 14 kombinasi, tidak ada pelanggaran yang dilaporkan untuk aturan WCAG 2 dan 2.1 A/AA yang dijalankan. Ini bukan audit manual, WCAG 2.2 lengkap atau pengujian fisik.
- Refleksi terakhir memperbaiki overflow hero pada 768, 820 dan 844 px; tidak ada overflow pada pemeriksaan lanjutan. Pemeriksaan kotak judul dan tombol panel pendaftaran pada 901, 1024, 1280 dan 1440 px menunjukkan tidak beririsan.
- Runtime aktif adalah Freedesktop SDK dalam Flatpak. `rpm` pada host Fedora melaporkan `gtk4-4.24.2-1.fc45.x86_64` sudah menyediakan `libgtk-4.so.1`, tetapi library tersebut tidak terlihat dari runtime Flatpak. Pemeriksaan `ldd` host pada binary WebKit juga menunjukkan `libicudata.so.74`, `libicui18n.so.74`, `libicuuc.so.74`, `libbacktrace.so.0`, `libjxl.so.0.8` dan `libjpeg.so.8` tidak ditemukan. Referensi paket: https://packages.fedoraproject.org/pkgs/gtk4/gtk4/fedora-45-updates.html ; panduan dependensi Playwright: https://playwright.dev/docs/browsers . Tidak ada paket sistem, symlink atau konfigurasi yang diubah; WebKit tetap belum teruji.
- Parser CSS tidak menemukan kesalahan sintaks. Beberapa kelompok selector responsif masih berulang karena urutan cascade perlu dipertahankan; pembersihan seluruh stylesheet dan pemisahan renderer belum diklaim selesai. Tidak ada framework runtime baru.
- Suite regresi lama setelah perubahan terakhir: 119 assertion lulus dan tidak ada page error yang tercatat.
