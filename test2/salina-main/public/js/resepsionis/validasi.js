// js/resepsionis/validasi.js -> resepsionis/validasi.html
// Cari pendaftaran (kode / NIK / no. RM) hari ini, periksa, lalu catat validasi + check-in.
// Bisa dibuka dengan ?kode=SLN-... dari halaman lain.
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const OPSI = { peran: 'pegawai' };
  let hasil = [];
  let aktif = null;
  const cek = { identitas: false, kunjungan: false, bpjs: false };

  function gayaCek(baris, nyala, bisa) {
    const ikon = baris.querySelector('[data-ikon-cek]');
    setAktif(ikon, nyala, ['text-sage-700'], ['text-muted']);
    baris.classList.toggle('cursor-pointer', bisa);
    baris.classList.toggle('opacity-60', !bisa);
    baris.setAttribute('aria-pressed', nyala ? 'true' : 'false');
  }

  function renderCek() {
    const a = aktif;
    const sudah = a.status_pendaftaran.nilai === 'tervalidasi';
    const batal = a.status_pendaftaran.nilai === 'dibatalkan';
    document.querySelectorAll('[data-cek]').forEach(function (b) {
      const k = b.dataset.cek;
      if (k === 'bpjs') b.classList.toggle('hidden', !a.pasien.punya_bpjs);
      gayaCek(b, sudah || cek[k], !sudah && !batal);
    });
    const lengkap = cek.identitas && cek.kunjungan;
    const tombol = $('btnValidasi');
    tombol.disabled = !lengkap;
    tombol.classList.toggle('opacity-60', !lengkap);
    tombol.classList.toggle('cursor-not-allowed', !lengkap);
  }

  function tampilkan(a) {
    aktif = a;
    cek.identitas = cek.kunjungan = cek.bpjs = false;
    const st = a.antrian ? a.antrian.status_antrian : { nilai: 'menunggu', label: 'Menunggu' };
    const valid = a.status_pendaftaran.nilai === 'tervalidasi';
    const batal = a.status_pendaftaran.nilai === 'dibatalkan';

    $('valNama').textContent = a.pasien.nama_lengkap;
    $('valRmKode').textContent = a.pasien.nomor_rekam_medis + ' · ' + a.kode_pendaftaran;
    isiHtml($('valBadge'), '<span data-komponen="badgeStatus" data-status="' + Fmt.statusUi(st.nilai) + '" data-gaya="lembut"></span>');
    $('valPoliNomor').textContent = a.layanan.nama + ' · ' + (a.antrian ? a.antrian.kode_antrian : '-');
    $('valDokter').textContent = a.dokter.nama;
    $('valTanggal').textContent = Fmt.tanggal(a.tanggal_kunjungan);
    $('valJam').textContent = Fmt.rentang(a.jam_kunjungan) + ' WIB';
    $('valNik').textContent = a.pasien.nik_samar || '-';
    $('valLahir').textContent = Fmt.tanggal(a.pasien.tanggal_lahir);
    $('valBpjs').textContent = a.pasien.punya_bpjs ? a.pasien.bpjs_samar : 'Tidak ada';
    $('catatanStatus').textContent = valid
      ? 'Tervalidasi berarti data telah diperiksa dan pasien sudah check-in. Status antrian tetap ' + st.label + (st.nilai === 'menunggu' ? ' sampai dipanggil.' : '.')
      : 'Pendaftaran belum divalidasi. Periksa identitas dan kepesertaan pasien sebelum mencatat check-in.';

    $('valChip').textContent = valid ? 'Tervalidasi' : (batal ? 'Dibatalkan' : 'Belum divalidasi');
    setAktif($('valChip'), valid, ['bg-sage-100', 'text-sage-700'], ['bg-status-menunggu-bg', 'text-status-menunggu-text']);
    $('valCheckin').textContent = a.waktu_checkin ? Fmt.tanggalWaktu(a.waktu_checkin) : 'Belum tercatat';
    $('valPetugas').textContent = valid && a.divalidasi_oleh
      ? (a.divalidasi_oleh.nama_pengguna + (a.divalidasi_oleh.jabatan ? ' · ' + a.divalidasi_oleh.jabatan : '')) : '-';

    $('btnValidasi').classList.toggle('hidden', valid || batal);
    $('btnBukaAntrian').href = 'dashboard.html?pilih=' + encodeURIComponent(a.kode_pendaftaran);
    $('valTeksAksi').textContent = valid ? 'Check-in sudah tercatat' : (batal ? 'Pendaftaran dibatalkan' : 'Check-in belum tercatat');
    $('valCatatan').textContent = valid ? 'Tidak perlu melakukan check-in ulang.'
      : (batal ? 'Pendaftaran yang dibatalkan tidak dapat divalidasi.' : 'Tandai pemeriksaan identitas dan kunjungan, lalu catat check-in.');
    renderCek();
    renderChip();
  }

  function renderChip() {
    const el = $('chipHasil');
    if (hasil.length < 2) { el.innerHTML = ''; return; }
    el.innerHTML = hasil.map(function (h, i) {
      const on = h.id_pendaftaran === aktif.id_pendaftaran;
      return '<button type="button" data-i="' + i + '" class="px-3 py-1.5 rounded-lg border text-kecil font-medium ' +
        (on ? 'bg-sage-700 text-white border-sage-700' : 'bg-white text-ink border-line hover:bg-sage-50') + '">' +
        esc((h.antrian ? h.antrian.kode_antrian : h.kode_pendaftaran) + ' · ' + h.pasien.nama_lengkap) + '</button>';
    }).join('');
  }

  async function jalankanCari() {
    const kata = $('kataKunci').value.trim();
    const blok = $('blokHasil');
    if (!kata) {
      $('hasilCari').textContent = 'Masukkan kode pendaftaran, NIK, atau no. RM terlebih dahulu.';
      blok.classList.add('hidden'); return;
    }
    try {
      const r = await Api.get('/resepsionis/pendaftaran/cari', { q: kata }, OPSI);
      hasil = r.data;
      if (!hasil.length) {
        $('hasilCari').textContent = 'Pendaftaran hari ini tidak ditemukan. Periksa kembali kode, NIK, atau no. RM.';
        blok.classList.add('hidden'); return;
      }
      blok.classList.remove('hidden');
      $('hasilCari').textContent = hasil.length + ' pendaftaran ditemukan · ' + Fmt.tanggalPanjang(Fmt.hariIni());
      tampilkan(hasil[0]);
    } catch (e) { Ui.galat(e); }
  }

  async function validasi() {
    const a = aktif;
    const body = { identitas_sesuai: true, kunjungan_sesuai: true };
    if (a.pasien.punya_bpjs && cek.bpjs) body.bpjs_aktif = true;
    $('btnValidasi').disabled = true;
    try {
      const r = await Api.post('/resepsionis/pendaftaran/' + a.id_pendaftaran + '/validasi', body, OPSI);
      Ui.ok(r.message || 'Tervalidasi.');
      const i = hasil.findIndex(function (h) { return h.id_pendaftaran === a.id_pendaftaran; });
      if (i >= 0) hasil[i] = r.data;
      tampilkan(r.data);
    } catch (e) { Ui.galat(e); renderCek(); }
  }

  document.addEventListener('layout:siap', function () {
    $('btnCari').addEventListener('click', jalankanCari);
    $('kataKunci').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); jalankanCari(); } });
    $('chipHasil').addEventListener('click', function (e) {
      const b = e.target.closest('[data-i]');
      if (b) tampilkan(hasil[+b.dataset.i]);
    });
    document.querySelectorAll('[data-cek]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!aktif || aktif.status_pendaftaran.nilai !== 'terdaftar') return;
        cek[b.dataset.cek] = !cek[b.dataset.cek];
        renderCek();
      });
    });
    $('btnValidasi').addEventListener('click', function () { if (!this.disabled) validasi(); });

    const awal = new URLSearchParams(location.search).get('kode');
    if (awal) { $('kataKunci').value = awal; jalankanCari(); }
  });
})();
