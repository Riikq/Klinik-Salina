// js/layout.js
// Pemuat layout & komponen. Dipakai semua halaman (pasien, pendaftaran, resepsionis).
//
// Cara pakai di halaman:
//   <div data-layout="pasien" data-aktif="dashboard" data-breadcrumb='[["Pasien"],["Dashboard"]]'>
//   (layout lain boleh memakai {{judul}} dan data-jika="kembali" yang diisi dari data-* di elemen ini)
//       ...isi halaman...
//   </div>
//
// Komponen dipanggil dengan: <span data-komponen="badgeStatus" data-status="menunggu"></span>
// Setiap data-xxx menjadi {{xxx}} di file components/<nama>.html
//
// Layout 'pasien' dan 'reseptionis' hanya tampil bila sudah login (lihat js/api.js -> Sesi);
// bila belum, pengunjung diarahkan ke halaman masuk. Nama di pojok kanan atas diisi dari sesi.
//
// PENTING: harus dibuka lewat server (php artisan serve / Railway), bukan klik dua kali
// file-nya, karena browser memblokir fetch() dari file://

(function () {
  const ROOT = new URL('../', document.currentScript.src).href;
  const cache = {};

  // layout -> peran login yang wajib (layout 'publik' bebas akses)
  const PERAN_LAYOUT = { pasien: 'pasien', reseptionis: 'pegawai' };

  const LABEL_STATUS = {
    menunggu: 'Menunggu',
    dipanggil: 'Dipanggil',
    diperiksa: 'Sedang Diperiksa',
    selesai: 'Selesai',
    batal: 'Dibatalkan',
  };

  // Ikon garis (gaya Lucide). Pakai: <span data-komponen="ikon" data-nama="cari" data-ukuran="w-4 h-4"></span>
  const IKON = {
    klinik: '<path d="M12 6v4"/><path d="M14 14h-4"/><path d="M14 18h-4"/><path d="M14 8h-4"/><path d="M18 12h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2"/><path d="M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18"/>',
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
    pasien: '<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>',
    kalender: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>',
    headset: '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
    lonceng: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    cari: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    bawah: '<path d="m6 9 6 6 6-6"/>',
    stetoskop: '<path d="M11 2v2"/><path d="M5 2v2"/><path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1"/><path d="M8 15a6 6 0 0 0 12 0v-3"/><circle cx="20" cy="10" r="2"/>',
    centang: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  };

  // Komponen yang butuh perhitungan sebelum {{...}} diisi
  const HITUNG = {
    ikon: function (d) {
      return { isi: IKON[d.nama] || '', ukuran: d.ukuran || 'w-5 h-5' };
    },
    badgeStatus: function (d) {
      return { garis: d.gaya === 'lembut' ? 'border-transparent' : 'border-status-' + d.status + '-border' };
    },
    kartuAntrian: function (d) {
      const sudah = d.valid === '1';
      return {
        chip: sudah ? 'Tervalidasi' : 'Belum check-in',
        kelasChip: sudah ? 'bg-sage-100 text-sage-700 border-sage-200' : 'bg-status-menunggu-bg text-status-menunggu-text border-status-menunggu-border',
        keteranganCheckin: sudah ? 'Check-in · ' + d.checkin : 'Tunjukkan e-ticket ke petugas',
      };
    },
    indikatorLangkah: function (d) {
      const n = Number(d.langkah) || 1, h = {};
      for (let i = 1; i <= 4; i++) {
        h['c' + i] = n >= i ? 'bg-sage-700 text-white' : 'bg-sage-200 text-sage-700';
        h['t' + i] = n >= i ? 'text-ink' : 'text-muted';
      }
      for (let i = 1; i <= 3; i++) h['g' + i] = n > i ? 'bg-sage-700' : 'bg-sage-200';
      return h;
    },
  };

  function ambil(path) {
    if (!cache[path]) {
      cache[path] = fetch(ROOT + path).then(function (r) {
        if (!r.ok) throw new Error('Gagal memuat ' + path + ' (' + r.status + ')');
        return r.text();
      });
    }
    return cache[path];
  }

  function isi(html, data) {
    return html.replace(/\{\{(\w+)\}\}/g, function (_, k) { return data[k] != null ? data[k] : ''; });
  }

  async function muatKomponen(root) {
    let daftar;
    while ((daftar = root.querySelectorAll('[data-komponen]')).length) {
      await Promise.all(Array.from(daftar).map(async function (el) {
        const data = Object.assign({}, el.dataset);
        if (data.status && !data.label) data.label = LABEL_STATUS[data.status] || data.status;
        if (HITUNG[data.komponen]) Object.assign(data, HITUNG[data.komponen](data));
        const html = await ambil('components/' + data.komponen + '.html');
        el.outerHTML = isi(html, data);
      }));
    }
  }

  function buatBreadcrumb(daftar) {
    return daftar.map(function (item, i) {
      const teks = item[0], href = item[1];
      if (i === daftar.length - 1) return '<span class="text-ink font-medium">' + teks + '</span>';
      const label = href ? '<a href="' + href + '" class="hover:text-ink">' + teks + '</a>' : teks;
      return label + '<span class="mx-1">/</span>';
    }).join('');
  }

  function tandaiMenuAktif(host, aktif) {
    host.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.dataset.nav !== aktif) return;
      a.classList.remove('text-muted', 'hover:bg-sage-100');
      a.classList.add('justify-between', 'bg-sage-100', 'text-sage-700');
      a.insertAdjacentHTML('beforeend', '<span class="w-1 h-4 bg-sage-700 rounded-full"></span>');
    });
  }

  // Data topbar (inisial, nama, peran) dari sesi login
  function tampilanSesi(peran) {
    const p = Sesi.profil(peran) || {};
    if (peran === 'pegawai') {
      const nama = String(p.nama_pengguna || 'Petugas').replace(/^./, function (c) { return c.toUpperCase(); });
      const jabatan = String(p.jabatan || '').replace(/^./, function (c) { return c.toUpperCase(); });
      return { inisial: esc(Fmt.inisial(nama)), nama: esc(nama), peran: esc(jabatan || 'Petugas') };
    }
    return { inisial: esc(Fmt.inisial(p.nama_lengkap)), nama: esc(p.nama_lengkap || 'Pasien'), peran: esc('Pasien · ' + (p.nomor_rekam_medis || '-')) };
  }

  // Tanggal & jam hari ini (WIB) pada elemen [data-tanggal-hari-ini] dan [data-diperbarui]
  function perbaruiWaktu() {
    const t = waktuJakarta();
    const iso = Fmt.hariIni();
    document.querySelectorAll('[data-tanggal-hari-ini]').forEach(function (el) { el.textContent = Fmt.tanggalPanjang(iso); });
    document.querySelectorAll('[data-diperbarui]').forEach(function (el) {
      el.textContent = 'Diperbarui ' + Fmt.tanggalSingkat(iso) + ' · ' + t.jam + '.' + t.menit + ' WIB';
    });
  }

  function pasangMenuAkun(host, peran) {
    const tombol = host.querySelector('[data-aksi="menu-akun"]');
    const menu = host.querySelector('[data-menu-akun]');
    if (!tombol || !menu || !peran) return;
    tombol.addEventListener('click', function (e) { e.stopPropagation(); menu.classList.toggle('hidden'); });
    document.addEventListener('click', function () { menu.classList.add('hidden'); });
    host.querySelector('[data-aksi="keluar"]').addEventListener('click', function () { Sesi.keluar(peran); });
  }

  async function muatHalaman() {
    const host = document.querySelector('[data-layout]');
    if (!host) return;
    const peran = PERAN_LAYOUT[host.dataset.layout];
    if (peran && !Sesi.wajibMasuk(peran)) return;
    try {
      const konten = host.innerHTML;
      const dataLayout = Object.assign({}, peran ? tampilanSesi(peran) : {}, host.dataset);
      host.innerHTML = isi(await ambil('layouts/' + host.dataset.layout + '.html'), dataLayout);
      // elemen dengan data-jika="nama" hanya tampil kalau host punya data-nama
      host.querySelectorAll('[data-jika]').forEach(function (el) {
        if (!host.dataset[el.dataset.jika]) el.remove();
      });
      host.querySelector('[data-slot="konten"]').innerHTML = konten;
      await muatKomponen(host);

      tandaiMenuAktif(host, host.dataset.aktif);
      pasangMenuAkun(host, peran);
      perbaruiWaktu();
      const slot = host.querySelector('[data-slot="breadcrumb"]');
      if (slot && host.dataset.breadcrumb) slot.innerHTML = buatBreadcrumb(JSON.parse(host.dataset.breadcrumb));

      document.dispatchEvent(new CustomEvent('layout:siap'));
    } catch (err) {
      console.error(err);
      host.innerHTML = '<p class="p-8 text-isi text-ink">Halaman gagal dimuat. Pastikan dibuka lewat alamat server ' +
                       '(http://...), bukan langsung dari file. Detail: ' + esc(err.message) + '</p>';
    } finally {
      host.classList.remove('invisible');
    }
  }

  // Untuk konten yang dibuat JS setelah halaman jadi: el.innerHTML = '...<span data-komponen=...>'; Layout.muatKomponen(el)
  window.Layout = { muatKomponen: muatKomponen, perbaruiWaktu: perbaruiWaktu };

  document.addEventListener('DOMContentLoaded', muatHalaman);
})();

