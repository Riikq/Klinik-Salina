// js/pasien/detail.js -> pasien/detail.html?kode=SLN-...
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const teks = function (id, v) { $(id).textContent = v; };
  const kode = new URLSearchParams(location.search).get('kode');
  let data = null;

  function tampilError(pesan) {
    $('isiDetail').classList.add('hidden');
    const e = $('pesanError');
    e.classList.remove('hidden');
    e.innerHTML = esc(pesan) + ' <a href="kunjungan.html" class="underline font-medium">Kembali ke riwayat</a>';
  }

  function langkah(judul, waktu, keadaan, ket) {
    // keadaan: selesai | sekarang | batal | nanti
    const titik = { selesai: 'bg-sage-700 border-sage-700', sekarang: 'bg-white border-sage-700 ring-4 ring-sage-100',
      batal: 'bg-status-batal-text border-status-batal-text', nanti: 'bg-white border-line' }[keadaan];
    const warna = keadaan === 'nanti' ? 'text-muted' : 'text-ink';
    return '<div class="relative pl-6"><span class="absolute -left-[9px] top-1 w-4 h-4 rounded-full border-2 ' + titik + '"></span>' +
      '<p class="text-isi font-semibold ' + warna + '">' + esc(judul) + '</p>' +
      '<p class="text-kecil text-muted">' + esc(waktu || ket || '') + '</p></div>';
  }

  function perjalanan(d, riwayat) {
    const L = [];
    L.push(langkah('Pendaftaran dibuat', Fmt.tanggalWaktu(d.waktu_daftar), 'selesai'));
    const adaCheckin = !!d.waktu_checkin;
    L.push(langkah('Check-in & validasi petugas', adaCheckin ? Fmt.tanggalWaktu(d.waktu_checkin) : '',
      adaCheckin ? 'selesai' : 'sekarang', 'Tunjukkan e-ticket ke petugas'));

    const st = d.antrian ? d.antrian.status_antrian.nilai : 'menunggu';
    const waktuDari = function (n) {
      const r = riwayat.filter(function (x) { return x.status.nilai === n; }).pop();
      return r ? Fmt.tanggalWaktu(r.waktu) : '';
    };
    const urut = ['menunggu', 'dipanggil', 'sedang_diperiksa', 'selesai'];
    const judul = { menunggu: 'Menunggu antrian', dipanggil: 'Nomor dipanggil', sedang_diperiksa: 'Sedang diperiksa', selesai: 'Pemeriksaan selesai' };

    if (st === 'dibatalkan') {
      urut.slice(0, 3).forEach(function (n) {
        const w = waktuDari(n);
        if (w) L.push(langkah(judul[n], w, 'selesai'));
      });
      L.push(langkah('Dibatalkan', Fmt.tanggalWaktu(d.waktu_batal) + (d.alasan_batal ? ' · ' + d.alasan_batal : ''), 'batal'));
    } else {
      const idx = urut.indexOf(st);
      urut.forEach(function (n, i) {
        if (n === 'menunggu' && !adaCheckin) { L.push(langkah(judul[n], '', 'nanti', 'Setelah check-in')); return; }
        const keadaan = i < idx || st === 'selesai' ? 'selesai' : (i === idx ? 'sekarang' : 'nanti');
        L.push(langkah(judul[n], waktuDari(n), keadaan, 'Belum dimulai'));
      });
    }
    $('perjalanan').innerHTML = L.join('');
  }

  function isi(resp) {
    const d = resp.data;
    data = d;
    const st = d.antrian ? d.antrian.status_antrian : { nilai: 'menunggu', label: 'Menunggu' };

    teks('subJudul', 'Kunjungan ' + Fmt.tanggal(d.tanggal_kunjungan) + ' · ' + d.layanan.nama);
    teks('detJudul', d.layanan.nama);
    $('detBadge').innerHTML = Ui.badge(st.nilai, st.label);
    teks('detNomor', d.antrian ? d.antrian.kode_antrian : '-');
    teks('detKode', d.kode_pendaftaran);
    teks('detDokter', d.dokter.nama);
    teks('detLokasi', d.lokasi);
    teks('detTanggal', Fmt.tanggalPanjang(d.tanggal_kunjungan));
    teks('detJam', Fmt.rentang(d.jam_kunjungan) + ' WIB');
    teks('detPasien', d.pasien.nama_lengkap + ' · ' + d.pasien.nomor_rekam_medis);

    const valid = d.status_pendaftaran.nilai === 'tervalidasi';
    const v = $('detValidasi');
    v.textContent = valid ? 'Tervalidasi' : (d.status_pendaftaran.nilai === 'dibatalkan' ? 'Dibatalkan' : 'Belum check-in');
    v.className = 'px-2.5 py-0.5 text-kecil font-medium rounded border ' +
      (valid ? 'bg-sage-100 text-sage-700 border-sage-200' : 'bg-status-menunggu-bg text-status-menunggu-text border-status-menunggu-border');
    teks('detCatatan', valid && d.divalidasi_oleh
      ? 'Divalidasi oleh ' + d.divalidasi_oleh.nama_pengguna + ' pada ' + Fmt.tanggalWaktu(d.waktu_checkin) + '.'
      : (valid ? '' : 'Validasi dilakukan petugas saat Anda tiba di klinik.'));

    $('blokKeluhan').classList.toggle('hidden', !d.keluhan);
    if (d.keluhan) teks('detKeluhan', d.keluhan);

    const pos = resp.posisi;
    const c = $('blokCatatanAktif');
    if (pos) {
      c.classList.remove('hidden');
      teks('catJudul', 'Posisi antrian Anda');
      teks('catIsi', pos.sebelum_anda === 0 ? 'Tidak ada antrian di depan Anda.' : pos.sebelum_anda + ' antrian di depan Anda di ' + d.layanan.nama + '.');
    } else c.classList.add('hidden');

    $('blokBatal').classList.toggle('hidden', !(st.nilai === 'menunggu' && d.status_pendaftaran.nilai !== 'dibatalkan'));
    perjalanan(d, resp.riwayat_antrian || []);

    $('pesanError').classList.add('hidden');
    $('isiDetail').classList.remove('hidden');
    Layout.perbaruiWaktu();
  }

  async function muat(diam) {
    try { isi(await Api.get('/pasien/kunjungan/' + encodeURIComponent(kode), null, { peran: 'pasien', diam: diam })); }
    catch (e) {
      if (diam) return;
      tampilError(e.status === 404 ? 'Kunjungan tidak ditemukan.' : e.message);
    }
  }

  document.addEventListener('layout:siap', function () {
    if (!kode) { tampilError('Kode kunjungan tidak ada pada alamat.'); return; }
    muat(false);
    setInterval(function () { if (!document.hidden && data) muat(true); }, 15000);

    $('btnBatal').addEventListener('click', async function () {
      if (!confirm('Batalkan pendaftaran ini? Kuota jadwal akan dikembalikan.')) return;
      const t = this; t.disabled = true;
      try {
        await Api.post('/pasien/kunjungan/' + encodeURIComponent(kode) + '/batal', {}, { peran: 'pasien' });
        Ui.ok('Pendaftaran dibatalkan.');
        await muat(false);
      } catch (e) { Ui.galat(e); }
      t.disabled = false;
    });
  });
})();
