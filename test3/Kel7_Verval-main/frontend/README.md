# Klinik Salina

Front-end demonstrasi layanan kesehatan berbasis HTML, CSS, dan JavaScript ES Modules tanpa framework runtime. Seluruh pasien dan data adalah fiktif; aplikasi ini bukan sistem pelayanan klinis atau rekam medis produksi.

## Menjalankan

```sh
cd /home/hfz/Dokumen/fe_klinik
python3 -m http.server 8080
```

Buka http://127.0.0.1:8080. Server HTTP diperlukan untuk memuat JSON dan modul JavaScript. Untuk hosting statis, unggah `index.html`, `pages`, `css`, `js`, `data`, dan `assets` dengan struktur direktori yang sama; jangan unggah `references` atau hasil pengujian internal.

Beranda, dashboard, lima layanan dan lima halaman penyelesaian tersedia. Menu Pasien, Resepsionis, Daftar Online, login, dan back-end belum tersedia.

Data awal berada di `data/clinic.json`; hasil tindakan simulasi disimpan di sessionStorage untuk tab yang sama. Tutup tab atau hapus kunci `salina:*` di sessionStorage untuk mereset. Jangan memasukkan data pasien sungguhan. Storage browser bukan database produksi.

Pengujian browser memerlukan Playwright sebagai alat pengembangan dan server lokal. Lihat `docs/test-report.md` untuk hasil aktual dan keterbatasan. Rancangan adapter dan persyaratan produksi ada di `docs/backend-integration.md`.

Untuk menjalankan pemeriksaan yang disediakan, pasang Playwright secara terpisah sebagai development dependency, sediakan browser Chromium, jalankan server di port 8080, lalu jalankan `node tests/functional.cjs`. Suite ini tidak mencakup seluruh persyaratan visual atau aksesibilitas.

Pemeriksaan lanjutan: jalankan `node tests/advanced.cjs` dengan Playwright dan Chromium tersedia. Ambil screenshot dengan `node tests/visual/capture.cjs`, kemudian buat bukti dengan `python3 tests/visual/compare.py` (memerlukan PyMuPDF dan Pillow untuk development). Lihat `docs/design-audit.md` untuk tabel 17 frame dan `docs/test-report.md` untuk hasil aktual. `tests/visual/captures/` serta PDF referensi tidak disertakan dalam deployment publik.

Pengujian aksesibilitas otomatis tersedia melalui `node tests/accessibility.cjs` dengan development dependencies `playwright` dan `@axe-core/playwright`. Variabel opsional `KLINIK_CHROMIUM_PATH` dapat menunjuk executable Chromium lokal. Pengujian otomatis tidak menggantikan audit aksesibilitas manual.
