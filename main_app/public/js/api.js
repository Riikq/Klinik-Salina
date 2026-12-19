// js/api.js
// Dipakai SEMUA halaman. Dimuat sebelum js/layout.js.
//   Api   : pemanggil REST (fetch) + penanganan error & token
//   Sesi  : token & profil login (petugas = localStorage, pasien = sessionStorage)
//   Fmt   : format tanggal/jam Indonesia, pemetaan status
//   Ui    : notifikasi singkat (toast)
// + helper kecil: esc(), setAktif(), waktuJakarta(), BULAN, HARI_*

(function () {
  'use strict';

  // ---------- helper umum ----------
  const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const HARI_PANJANG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus',
                 'September', 'Oktober', 'November', 'Desember'];
  const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function esc(teks) {
    return String(teks == null ? '' : teks)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Tukar sekumpulan kelas Tailwind sesuai kondisi aktif / tidak
  function setAktif(el, aktif, kelasAktif, kelasNonaktif) {
    if (!el) return;
    el.classList.remove.apply(el.classList, aktif ? kelasNonaktif : kelasAktif);
    el.classList.add.apply(el.classList, aktif ? kelasAktif : kelasNonaktif);
  }

  // Waktu sekarang di zona Asia/Jakarta (WIB), apa pun zona perangkat pengguna
  function waktuJakarta() {
    const bagian = {};
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(new Date()).forEach(function (p) { bagian[p.type] = p.value; });
    return {
      y: +bagian.year, m: +bagian.month, d: +bagian.day,
      jam: bagian.hour === '24' ? '00' : bagian.hour, menit: bagian.minute,
    };
  }

  const dua = function (n) { return String(n).padStart(2, '0'); };

  // ---------- format ----------
  const Fmt = {
    // "2026-10-22" -> Date (UTC, aman dari pergeseran zona)
    tgl: function (iso) {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
      return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
    },
    hariIni: function () { const t = waktuJakarta(); return t.y + '-' + dua(t.m) + '-' + dua(t.d); },
    tambahHari: function (iso, n) {
      const d = Fmt.tgl(iso); d.setUTCDate(d.getUTCDate() + n);
      return d.getUTCFullYear() + '-' + dua(d.getUTCMonth() + 1) + '-' + dua(d.getUTCDate());
    },
    // "Kamis, 22 Oktober 2026"
    tanggalPanjang: function (iso) {
      const d = Fmt.tgl(iso); if (!d) return '-';
      return HARI_PANJANG[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
    },
    // "22 Oktober 2026"
    tanggal: function (iso) {
      const d = Fmt.tgl(iso); if (!d) return '-';
      return d.getUTCDate() + ' ' + BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
    },
    // "22 Okt 2026"
    tanggalSingkat: function (iso) {
      const d = Fmt.tgl(iso); if (!d) return '-';
      return dua(d.getUTCDate()) + ' ' + BULAN_SINGKAT[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
    },
    bulanTahun: function (ym) {                       // "2026-10" -> "Oktober 2026"
      const m = /^(\d{4})-(\d{2})/.exec(ym || ''); return m ? BULAN[+m[2] - 1] + ' ' + m[1] : '-';
    },
    // "09:00" -> "09.00"
    jam: function (h) { return h ? String(h).slice(0, 5).replace(':', '.') : '-'; },
    // {mulai:'09:00', selesai:'09:30'} -> "09.00–09.30"
    rentang: function (j) { return j && j.mulai ? Fmt.jam(j.mulai) + '–' + Fmt.jam(j.selesai) : '-'; },
    // ISO 8601 (dengan zona) -> "08.42 WIB"
    waktuWib: function (iso) {
      if (!iso) return '-';
      const bagian = {};
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false })
        .formatToParts(new Date(iso)).forEach(function (p) { bagian[p.type] = p.value; });
      return (bagian.hour === '24' ? '00' : bagian.hour) + '.' + bagian.minute + ' WIB';
    },
    // ISO 8601 -> "2026-10-22" (tanggal di Jakarta)
    tanggalDariWaktu: function (iso) {
      const bagian = {};
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' })
        .formatToParts(new Date(iso)).forEach(function (p) { bagian[p.type] = p.value; });
      return bagian.year + '-' + bagian.month + '-' + bagian.day;
    },
    // ISO 8601 -> "22 Okt 2026 · 08.42 WIB"
    tanggalWaktu: function (iso) {
      return iso ? Fmt.tanggalSingkat(Fmt.tanggalDariWaktu(iso)) + ' · ' + Fmt.waktuWib(iso) : '-';
    },
    jenisKelamin: function (v) { return v === 'laki-laki' ? 'Laki-laki' : (v === 'perempuan' ? 'Perempuan' : '-'); },
    // "Dewi Lestari" -> "DL"
    inisial: function (nama) {
      const kata = String(nama || '').trim().split(/\s+/).filter(Boolean);
      if (!kata.length) return 'U';
      return (kata[0][0] + (kata.length > 1 ? kata[kata.length - 1][0] : '')).toUpperCase();
    },
    // "Poli umum" -> "umum", "Kesehatan ibu & anak" -> "ibu & anak"
    namaPendek: function (nama) { return String(nama || '').replace(/^(Poli|Kesehatan)\s+/i, ''); },
    // Status API <-> status di UI (komponen badgeStatus & tailwindConfig memakai kunci lama)
    statusUi: function (nilai) { return { sedang_diperiksa: 'diperiksa', dibatalkan: 'batal' }[nilai] || nilai; },
    statusApi: function (ui) { return { diperiksa: 'sedang_diperiksa', batal: 'dibatalkan' }[ui] || ui; },
    label: {
      menunggu: 'Menunggu', dipanggil: 'Dipanggil', diperiksa: 'Sedang Diperiksa', selesai: 'Selesai', batal: 'Dibatalkan',
    },
    usia: function (isoLahir) {
      const l = Fmt.tgl(isoLahir); if (!l) return '';
      const t = waktuJakarta();
      let u = t.y - l.getUTCFullYear();
      if (t.m < l.getUTCMonth() + 1 || (t.m === l.getUTCMonth() + 1 && t.d < l.getUTCDate())) u--;
      return u;
    },
  };

  // ---------- sesi login ----------
  const KUNCI = { pegawai: 'salina_pegawai', pasien: 'salina_pasien' };
  const HALAMAN_MASUK = { pegawai: 'resepsionis/login.html', pasien: 'pasien/masuk.html' };

  const AKAR = new URL('../', document.currentScript.src).href;

  function gudang(peran) { return peran === 'pegawai' ? window.localStorage : window.sessionStorage; }

  const Sesi = {
    ambil: function (peran) {
      try { return JSON.parse(gudang(peran).getItem(KUNCI[peran])); } catch (e) { return null; }
    },
    token: function (peran) { const s = Sesi.ambil(peran); return s ? s.token : null; },
    profil: function (peran) { const s = Sesi.ambil(peran); return s ? s.profil : null; },
    simpan: function (peran, token, profil) {
      try { gudang(peran).setItem(KUNCI[peran], JSON.stringify({ token: token, profil: profil })); } catch (e) { /* mode privat */ }
    },
    perbaruiProfil: function (peran, profil) {
      const s = Sesi.ambil(peran); if (s) Sesi.simpan(peran, s.token, profil);
    },
    hapus: function (peran) { try { gudang(peran).removeItem(KUNCI[peran]); } catch (e) { /* abaikan */ } },
    // Alamat absolut ke halaman login (akar situs = satu tingkat di atas folder js/)
    urlMasuk: function (peran, next) {
      return AKAR + HALAMAN_MASUK[peran] + (next ? '?next=' + encodeURIComponent(next) : '');
    },
    wajibMasuk: function (peran) {
      if (Sesi.token(peran)) return true;
      location.replace(Sesi.urlMasuk(peran, location.pathname + location.search));
      return false;
    },
    keluar: function (peran) {
      const t = Sesi.token(peran);
      const akhir = function () { Sesi.hapus(peran); location.href = Sesi.urlMasuk(peran); };
      if (!t) return akhir();
      Api.post(peran === 'pegawai' ? '/pegawai/logout' : '/pasien/logout', null, { peran: peran, diam: true })
        .then(akhir, akhir);
    },
    // Hanya izinkan tujuan di situs yang sama (cegah open redirect lewat ?next=)
    nextAman: function (next, cadangan) {
      return next && /^\/(?!\/)[^\\]*$/.test(next) ? next : cadangan;
    },
  };

  // ---------- REST ----------
  class ApiError extends Error {
    constructor(status, isi) {
      super(pesanDari(status, isi));
      this.name = 'ApiError';
      this.status = status;
      this.kode = isi && isi.kode;
      this.errors = isi && isi.errors;
      this.data = isi && isi.data;
    }
  }

  function pesanDari(status, isi) {
    if (isi && isi.errors) {
      const semua = Object.keys(isi.errors).reduce(function (a, k) { return a.concat(isi.errors[k]); }, []);
      if (semua.length) return semua.join(' ');
    }
    if (isi && isi.message && !/^validation\./.test(isi.message)) return isi.message;
    if (status === 0) return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.';
    if (status === 401) return 'Sesi Anda berakhir. Silakan masuk kembali.';
    if (status === 403) return 'Anda tidak memiliki izin untuk tindakan ini.';
    if (status === 404) return 'Data tidak ditemukan.';
    if (status === 429) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
    if (status >= 500) return 'Terjadi gangguan pada server. Coba lagi beberapa saat.';
    return 'Terjadi kesalahan (' + status + ').';
  }

  function bangunUrl(path, query) {
    const dasar = String(window.SALINA_API || '/api').replace(/\/$/, '');
    const qs = new URLSearchParams();
    Object.keys(query || {}).forEach(function (k) {
      const v = query[k];
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    });
    const s = qs.toString();
    return dasar + path + (s ? '?' + s : '');
  }

  // opsi: { peran: 'pegawai'|'pasien' (kirim token), query: {...}, diam: true (jangan redirect saat 401) }
  async function panggil(metode, path, body, opsi) {
    opsi = opsi || {};
    const header = { Accept: 'application/json' };
    if (body != null) header['Content-Type'] = 'application/json';
    if (opsi.peran) {
      const t = Sesi.token(opsi.peran);
      if (t) header.Authorization = 'Bearer ' + t;
    }

    let res;
    try {
      res = await fetch(bangunUrl(path, opsi.query), {
        method: metode, headers: header, body: body != null ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      throw new ApiError(0, null);
    }

    let isi = null;
    try { isi = await res.json(); } catch (e) { /* tubuh kosong / bukan JSON */ }

    if (!res.ok) {
      if (res.status === 401 && opsi.peran && !opsi.diam && Sesi.token(opsi.peran)) {
        // Token kedaluwarsa / dicabut: bersihkan lalu kembali ke halaman masuk
        Sesi.hapus(opsi.peran);
        location.replace(Sesi.urlMasuk(opsi.peran, location.pathname + location.search));
      }
      throw new ApiError(res.status, isi);
    }
    return isi;
  }

  const Api = {
    get: function (path, query, opsi) { return panggil('GET', path, null, Object.assign({ query: query }, opsi)); },
    post: function (path, body, opsi) { return panggil('POST', path, body == null ? {} : body, opsi); },
    patch: function (path, body, opsi) { return panggil('PATCH', path, body == null ? {} : body, opsi); },
  };

  // ---------- notifikasi ----------
  // Spinner sederhana (lingkaran berputar, warna mengikuti teks). Dipakai: Ui.memuat('Memuat dokter…')
  (function () {
    if (document.getElementById('salinaSpinnerGaya')) return;
    const gaya = document.createElement('style');
    gaya.id = 'salinaSpinnerGaya';
    gaya.textContent = '.salina-spinner{display:inline-block;width:1.1em;height:1.1em;border:2px solid currentColor;' +
      'border-right-color:transparent;border-radius:50%;opacity:.6;animation:salina-putar .7s linear infinite;flex:none}' +
      '@keyframes salina-putar{to{transform:rotate(360deg)}}' +
      '@media (prefers-reduced-motion:reduce){.salina-spinner{animation-duration:2s}}';
    document.head.appendChild(gaya);
  })();

  const Ui = {
    memuat: function (teks) {
      return '<span class="inline-flex items-center gap-2" role="status"><span class="salina-spinner" aria-hidden="true"></span><span>' +
        (teks || 'Memuat…') + '</span></span>';
    },
    toast: function (teks, jenis) {
      let wadah = document.getElementById('salinaToast');
      if (!wadah) {
        wadah = document.createElement('div');
        wadah.id = 'salinaToast';
        wadah.className = 'fixed top-4 right-4 z-[100] space-y-2 max-w-sm';
        wadah.setAttribute('role', 'status');
        document.body.appendChild(wadah);
      }
      const item = document.createElement('div');
      const galat = jenis === 'error';
      item.className = 'px-4 py-3 rounded-lg border text-isi shadow-lg ' + (galat
        ? 'bg-status-batal-bg text-status-batal-text border-status-batal-border'
        : 'bg-sage-100 text-sage-700 border-sage-200');
      item.textContent = teks;
      wadah.appendChild(item);
      setTimeout(function () { item.remove(); }, galat ? 6000 : 3500);
    },
    // Badge status antrian dari nilai API (menunggu, dipanggil, sedang_diperiksa, selesai, dibatalkan)
    badge: function (nilaiApi, label) {
      const k = Fmt.statusUi(nilaiApi);
      return '<span class="px-2.5 py-1 text-kecil font-medium rounded-md border bg-status-' + k + '-bg text-status-' + k +
        '-text border-status-' + k + '-border">' + esc(label || Fmt.label[k] || k) + '</span>';
    },
    galat: function (e) { Ui.toast(e && e.message ? e.message : String(e), 'error'); },
    ok: function (teks) { Ui.toast(teks, 'ok'); },
  };

  Object.assign(window, {
    Api: Api, ApiError: ApiError, Sesi: Sesi, Fmt: Fmt, Ui: Ui,
    esc: esc, setAktif: setAktif, waktuJakarta: waktuJakarta,
    HARI_SINGKAT: HARI_SINGKAT, HARI_PANJANG: HARI_PANJANG, BULAN: BULAN,
  });
})();
