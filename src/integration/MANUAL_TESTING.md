# Uji Manual Integrasi Rekam Medis

## Lingkungan

- Jalankan aplikasi lokal dengan `npm run dev`.
- Gunakan hanya data demo lokal. Jangan jalankan skenario ini pada data pasien nyata atau lingkungan produksi.
- Catat browser, commit/versi aplikasi, waktu pengujian, dan akun/staf demo yang dipakai.

## Skenario utama: chart sampai kunjungan ditutup

1. Buka menu **Pasien & Rekam Medis**, pilih pasien demo, lalu buka chart pasien.
   - Harapan: profil, isu medis, tanda vital, resep, dan riwayat kunjungan tampil tanpa pesan gagal.
2. Mulai kunjungan baru dengan poli dan dokter yang tersedia.
   - Harapan: kunjungan terbentuk dengan status terbuka dan halaman catatan kunjungan terbuka.
3. Pada tab tanda vital, isi nilai demo yang wajar, misalnya tekanan darah 120/80, nadi 72, berat 70 kg, tinggi 175 cm. Simpan.
   - Harapan: tanda vital muncul di daftar dan IMT dihitung menjadi 22,86.
4. Pada tab SOAP, coba simpan semua bagian kosong.
   - Harapan: aplikasi menolak penyimpanan dan memberi pesan validasi.
5. Isi sekurangnya satu bagian SOAP, lengkapi bagian lain, dan masukkan kode ICD-10 huruf kecil. Simpan.
   - Harapan: SOAP muncul pada kunjungan dan kode tersimpan dalam huruf kapital.
6. Tambahkan resep dengan nama obat, dosis, aturan pakai, dan jumlah positif.
   - Harapan: resep muncul pada kunjungan dan chart pasien.
7. Muat ulang kunjungan, lalu kembali ke chart pasien.
   - Harapan: catatan dan resep tetap tampil setelah data dimuat ulang.
8. Tutup kunjungan, lalu muat ulang halaman.
   - Harapan: status kunjungan tetap tertutup.

## Skenario validasi resep

1. Coba simpan resep dengan salah satu isian wajib kosong atau jumlah nol.
2. Pastikan UI memberi umpan balik yang jelas dan tidak menampilkan resep sebagai berhasil tersimpan.
3. Ulangi dengan isian valid dan pastikan resep muncul setelah data dimuat ulang.

## Bukti hasil

Untuk setiap skenario, catat **Lulus/Gagal**, waktu, versi commit, langkah aktual, hasil aktual, hasil harapan, dan ID data demo yang digunakan. Ambil screenshot hanya dari data demo. Jika gagal, simpan pesan error dan langkah reproduksi tanpa memasukkan informasi pasien nyata.
