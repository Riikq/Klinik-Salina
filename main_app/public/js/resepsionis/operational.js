// js/resepsionis/operational.js -> resepsionis/dashboard.html
// Tabel antrian (cari + filter + halaman), panel kelola antrian, ringkasan & pelayanan per poli.
// Parameter alamat: ?layanan=ID, ?cari=teks, ?pilih=KODE_PENDAFTARAN
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const PER_HALAMAN = 10;
  const OPSI = { peran: 'pegawai' };

  const filter = { q: '', layanan: 'all', status: 'all', halaman: 1 };
  let daftar = [];          // antrian pada halaman aktif
  let meta = { total: 0, last_page: 1, from: 0, to: 0 };
  let terpilih = null;      // objek antrian terpilih
  let kodePilihAwal = null; // dari ?pilih=
  let muatKe = 0;

  const ui = function (a) { return Fmt.statusUi(a.status_antrian.nilai); };

  // ---------- ringkasan & poli ----------
  function rincian(perPoli, ambil) {
    const bagian = perPoli.map(function (p) { return ambil(p) + ' ' + Fmt.namaPendek(p.nama).toLowerCase(); });
    return bagian.join(' · ');
  }

  function renderRingkasan(d) {
    const r = d.ringkasan;
    const set = function (k, angka, ket) {
      const el = document.querySelector('[data-stat="' + k + '"]');
      if (!el) return;
      el.querySelector('[data-angka]').textContent = angka;
      el.querySelector('[data-rincian]').innerHTML = ket || '&nbsp;';
    };
    const pp = d.per_poli;
    set('total', r.total, esc(rincian(pp, function (p) { return p.total; })));
    set('menunggu', r.menunggu, esc(rincian(pp, function (p) { return p.per_status.menunggu; })));
    set('diperiksa', r.sedang_diperiksa, esc(rincian(pp, function (p) { return p.per_status.sedang_diperiksa; })));
    set('selesai', r.selesai, esc(rincian(pp, function (p) { return p.per_status.selesai; })));
    $('jumlahDipanggil').textContent = r.dipanggil;
    $('jumlahBatal').textContent = r.dibatalkan;

    $('perPoli').innerHTML = pp.map(function (p) {
      const dip = p.dipanggil.length ? p.dipanggil.join(', ') : '—';
      const per = p.sedang_diperiksa.length ? p.sedang_diperiksa.join(', ') : '—';
      return '<div class="flex items-center justify-between py-4 border-b border-line/50"><div>' +
        '<p class="text-isi font-semibold text-ink">' + esc(p.nama) + '</p>' +
        '<p class="text-kecil text-muted mt-2">Dipanggil ' + esc(dip) + ' · Diperiksa ' + esc(per) + '</p></div>' +
        '<p class="text-kecil text-muted self-start">' + p.per_status.menunggu + ' menunggu</p></div>';
    }).join('') || '<p class="text-isi text-muted py-4">Belum ada poli aktif.</p>';

    const sel = $('filterPoli');
    if (sel.options.length !== pp.length + 1) {
      sel.innerHTML = '<option value="all">Semua poli</option>' +
        pp.map(function (p) { return '<option value="' + p.id_layanan + '">' + esc(p.nama) + '</option>'; }).join('');
      sel.value = filter.layanan;
    }
    Layout.perbaruiWaktu();
  }

  // ---------- tabel ----------
  function renderTabel() {
    const adaFilter = filter.q || filter.layanan !== 'all' || filter.status !== 'all';
    $('tabelBody').innerHTML = daftar.length ? daftar.map(function (a) {
      const dipilih = terpilih && a.id_antrian === terpilih.id_antrian;
      return '<tr data-id="' + a.id_antrian + '" class="border-b border-line/50 cursor-pointer ' + (dipilih ? 'bg-sage-100' : 'hover:bg-sage-50') + '">' +
        '<td class="py-4 pl-3 pr-4 text-seksiBesar font-semibold text-sage-700 whitespace-nowrap">' + esc(a.kode_antrian) + '</td>' +
        '<td class="py-4 pr-4 text-isi text-ink whitespace-nowrap">' + esc(a.kode_pendaftaran) + '</td>' +
        '<td class="py-4 pr-4"><p class="text-isi font-semibold text-ink">' + esc(a.pasien.nama_lengkap) + '</p><p class="text-kecil text-muted mt-1">' + esc(a.pasien.nomor_rekam_medis) + '</p></td>' +
        '<td class="py-4 pr-4"><p class="text-isi text-ink">' + esc(a.layanan.nama) + '</p><p class="text-kecil text-muted mt-1">' + esc(a.dokter) + '</p></td>' +
        '<td class="py-4 pr-4 text-isi text-ink whitespace-nowrap">' + esc(Fmt.rentang(a.jam_kunjungan)) + '</td>' +
        '<td class="py-4 pr-4"><span data-komponen="badgeStatus" data-status="' + ui(a) + '" data-gaya="lembut"></span></td>' +
        '<td class="py-4 pr-3 text-kecil font-semibold whitespace-nowrap ' + (dipilih ? 'text-muted' : 'text-sage-700') + '">' + (dipilih ? 'Dipilih' : 'Pilih →') + '</td></tr>';
    }).join('') : '<tr><td colspan="7" class="py-10 text-center text-isi text-muted">' +
      (adaFilter ? 'Tidak ada pendaftaran yang cocok.' : 'Belum ada antrian hari ini.') + '</td></tr>';

    $('infoTabel').textContent = meta.total
      ? 'Menampilkan ' + meta.from + '–' + meta.to + ' dari ' + meta.total + ' pendaftaran · Prioritas pelayanan'
      : 'Tidak ada data';

    const sel = $('pilihHalaman');
    let o = '';
    for (let i = 1; i <= meta.last_page; i++) o += '<option value="' + i + '">Halaman ' + i + ' dari ' + meta.last_page + '</option>';
    sel.innerHTML = o;
    sel.value = String(filter.halaman);

    return Layout.muatKomponen($('tabelBody'));
  }

  // ---------- panel ----------
  function renderPanel() {
    const a = terpilih;
    const adaPilihan = !!a;
    if (!a) {
      $('panelNama').textContent = 'Belum ada antrian dipilih';
      $('panelNomorRm').textContent = '';
      $('panelRingkas').textContent = 'Pilih satu baris pada tabel untuk mengelola antriannya.';
      $('panelBadge').innerHTML = '';
      $('chipValidasi').textContent = '-';
      $('panelCheckin').textContent = '';
    } else {
      const valid = a.status_pendaftaran.nilai === 'tervalidasi';
      $('panelNama').textContent = a.pasien.nama_lengkap;
      $('panelNomorRm').textContent = a.kode_antrian + ' · ' + a.pasien.nomor_rekam_medis;
      $('panelRingkas').textContent = a.kode_pendaftaran + ' · ' + a.layanan.nama + ' ' + a.dokter + ' · ' + Fmt.rentang(a.jam_kunjungan) + ' WIB';
      isiHtml($('panelBadge'), '<span data-komponen="badgeStatus" data-status="' + ui(a) + '" data-gaya="lembut"></span>');
      $('chipValidasi').textContent = valid ? 'Tervalidasi' : 'Belum divalidasi';
      setAktif($('chipValidasi'), valid, ['bg-sage-100', 'text-sage-700'], ['bg-status-menunggu-bg', 'text-status-menunggu-text']);
      const bpjs = a.pasien.punya_bpjs ? 'Peserta BPJS' : 'Tanpa BPJS';
      $('panelCheckin').textContent = (a.waktu_checkin ? 'Check-in ' + Fmt.waktuWib(a.waktu_checkin) : 'Belum check-in') + ' · ' + bpjs +
        (a.dilewati ? ' · Dilewati' : '');
    }
    const st = a ? a.status_antrian.nilai : '';
    aturTombol($('btnPanggil'), adaPilihan && st === 'menunggu', 'utama');
    aturTombol($('btnPanggilUlang'), adaPilihan && st === 'dipanggil', 'garis');
    aturTombol($('btnLewati'), adaPilihan && (st === 'dipanggil' || (st === 'menunggu' && !a.dilewati)), 'garis');
    aturTombol($('btnUbahStatus'), adaPilihan, 'garis');
    document.querySelectorAll('[data-ubah]').forEach(function (b) {
      const aktif = adaPilihan && Fmt.statusApi(b.dataset.ubah) === st;
      b.disabled = !adaPilihan;
      b.classList.toggle('ring-2', aktif);
      b.classList.toggle('ring-sage-700', aktif);
      b.classList.toggle('ring-offset-1', aktif);
    });
  }

  function pesan(teks, galat) {
    const el = $('pesanAksi');
    el.textContent = teks;
    el.classList.remove('hidden', 'bg-sage-100', 'text-sage-700', 'bg-status-batal-bg', 'text-status-batal-text');
    el.classList.add.apply(el.classList, galat ? ['bg-status-batal-bg', 'text-status-batal-text'] : ['bg-sage-100', 'text-sage-700']);
  }

  // ---------- muat data ----------
  async function muatRingkasan() {
    renderRingkasan((await Api.get('/resepsionis/dashboard', null, Object.assign({ diam: true }, OPSI))).data);
  }

  async function muatTabel() {
    const kode = ++muatKe;
    const q = { per_page: PER_HALAMAN, urut: 'prioritas', page: filter.halaman };
    if (filter.q.trim()) q.q = filter.q.trim();
    if (filter.layanan !== 'all') q.id_layanan = filter.layanan;
    if (filter.status !== 'all') q.status = Fmt.statusApi(filter.status);
    const r = await Api.get('/resepsionis/antrian', q, Object.assign({ diam: true }, OPSI));
    if (kode !== muatKe) return;
    daftar = r.data;
    meta = { total: r.meta.total, last_page: r.meta.last_page, from: r.meta.from || 0, to: r.meta.to || 0 };
    if (filter.halaman > meta.last_page) { filter.halaman = meta.last_page; return muatTabel(); }

    if (kodePilihAwal) {
      terpilih = daftar.find(function (a) { return a.kode_pendaftaran === kodePilihAwal; }) || null;
      kodePilihAwal = null;
    } else if (terpilih) {
      terpilih = daftar.find(function (a) { return a.id_antrian === terpilih.id_antrian; }) || terpilih;
    }
    await renderTabel();
    renderPanel();
  }

  async function segarkan(diam) {
    try { await Promise.all([muatRingkasan(), muatTabel()]); }
    catch (e) { if (!diam) Ui.galat(e); }
  }

  // ---------- aksi ----------
  async function aksi(fn, ok) {
    if (!terpilih) return;
    try {
      const r = await fn(terpilih);
      if (r && r.data) terpilih = r.data;
      pesan((r && r.message) || ok || 'Berhasil.');
      await segarkan(true);
    } catch (e) { pesan(e.message, true); await segarkan(true); }
  }

  const url = function (a, akhir) { return '/resepsionis/antrian/' + a.id_antrian + akhir; };

  function pasangAksi() {
    $('btnPanggil').addEventListener('click', function () { aksi(function (a) { return Api.post(url(a, '/panggil'), {}, OPSI); }); });
    $('btnPanggilUlang').addEventListener('click', function () { aksi(function (a) { return Api.post(url(a, '/panggil-ulang'), {}, OPSI); }); });
    $('btnLewati').addEventListener('click', function () { aksi(function (a) { return Api.post(url(a, '/lewati'), {}, OPSI); }); });
    $('btnUbahStatus').addEventListener('click', function () { $('blokUbahStatus').scrollIntoView({ behavior: 'smooth', block: 'center' }); });

    document.querySelectorAll('[data-ubah]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!terpilih) return;
        const baru = Fmt.statusApi(b.dataset.ubah);
        const batal = baru === 'dibatalkan';
        if (batal && !confirm('Batalkan antrian ' + terpilih.kode_antrian + ' atas nama ' + terpilih.pasien.nama_lengkap + '? Kuota jadwal akan dikembalikan.')) return;
        aksi(function (a) { return Api.patch(url(a, '/status'), { status: baru, konfirmasi: batal }, OPSI); },
          'Status ' + terpilih.kode_antrian + ' diubah menjadi ' + Fmt.label[b.dataset.ubah] + '.');
      });
    });
  }

  function pasangFilter() {
    const cariTunda = tunda(function () { filter.halaman = 1; segarkan(false); }, 300);
    $('cari').addEventListener('input', function (e) { filter.q = e.target.value; cariTunda(); });
    $('filterPoli').addEventListener('change', function (e) { filter.layanan = e.target.value; filter.halaman = 1; segarkan(false); });
    $('filterStatus').addEventListener('change', function (e) { filter.status = e.target.value; filter.halaman = 1; segarkan(false); });
    $('pilihHalaman').addEventListener('change', function (e) { filter.halaman = +e.target.value; muatTabel().catch(Ui.galat); });
    $('tabelBody').addEventListener('click', function (e) {
      const baris = e.target.closest('tr[data-id]');
      if (!baris) return;
      terpilih = daftar.find(function (a) { return String(a.id_antrian) === baris.dataset.id; }) || null;
      $('pesanAksi').classList.add('hidden');
      renderTabel(); renderPanel();
    });
  }

  document.addEventListener('layout:siap', async function () {
    const p = new URLSearchParams(location.search);
    if (p.get('layanan')) { filter.layanan = p.get('layanan'); }
    if (p.get('cari')) { filter.q = p.get('cari'); $('cari').value = filter.q; }
    if (p.get('pilih')) { kodePilihAwal = p.get('pilih'); filter.q = kodePilihAwal; $('cari').value = kodePilihAwal; }

    pasangFilter();
    pasangAksi();
    renderPanel();
    await segarkan(false);
    $('filterPoli').value = filter.layanan;
    setInterval(function () { if (!document.hidden) segarkan(true); }, 15000);
  });
})();
