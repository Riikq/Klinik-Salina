// js/resepsionis/jadwalDokter.js -> resepsionis/jadwalDokter.html
// Kartu dokter, ringkasan kuota, dan rincian slot dokter terpilih (dari API).
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const OPSI = { peran: 'pegawai' };
  let tanggal = Fmt.hariIni();
  let jadwal = [];
  let poli = 'all';
  let terpilih = null; // id_jadwal
  let slot = [];

  const tampil = function () { return jadwal.filter(function (j) { return poli === 'all' || String(j.id_layanan) === poli; }); };

  function renderRingkasan() {
    const t = tampil();
    const terisi = t.reduce(function (n, j) { return n + j.kuota_terpakai; }, 0);
    const total = t.reduce(function (n, j) { return n + j.kuota_total; }, 0);
    const isi = function (k, a, r) {
      const el = document.querySelector('[data-stat="' + k + '"]');
      el.querySelector('[data-angka]').textContent = a;
      el.querySelector('[data-rincian]').textContent = r;
    };
    const hariIni = tanggal === Fmt.hariIni();
    isi('dokter', t.length, t.length + ' poli praktik ' + (hariIni ? 'hari ini' : 'pada tanggal ini'));
    isi('terisi', terisi, 'Pendaftaran aktif');
    isi('tersedia', total - terisi, 'Dari total ' + total + ' kuota praktik');
  }

  function renderKartu() {
    const t = tampil();
    if (!t.length) {
      $('kartuDokter').innerHTML = '<p class="md:col-span-3 py-8 text-center text-isi text-muted">Tidak ada jadwal praktik pada tanggal ini.</p>';
      return;
    }
    isiHtml($('kartuDokter'), t.map(function (j) {
      const dipilih = j.id_jadwal === terpilih;
      const persen = j.kuota_total ? Math.round(j.kuota_terpakai / j.kuota_total * 100) : 0;
      return '<article data-jadwal="' + j.id_jadwal + '" class="bg-white border rounded-kartu p-6 cursor-pointer transition ' + (dipilih ? 'border-sage-700' : 'border-line hover:border-muted/40') + '">' +
        '<div class="flex items-center gap-4 pb-5 border-b border-line/50"><div class="w-12 h-12 rounded-kartu bg-sage-100 text-sage-700 flex items-center justify-center">' +
        '<span data-komponen="ikon" data-nama="stetoskop" data-ukuran="w-6 h-6"></span></div><div>' +
        '<p class="text-seksi font-semibold text-ink">' + esc(j.dokter) + '</p><p class="text-isi text-muted mt-1">' + esc(j.layanan) + '</p></div></div>' +
        '<div class="mt-5 space-y-5">' +
        '<div><p class="text-kecil text-muted">Jam praktik · WIB</p><p class="text-seksi font-semibold text-ink mt-1">' + esc(Fmt.rentang(j.jam_praktik)) + '</p></div>' +
        '<div><p class="text-kecil text-muted">Lokasi</p><p class="text-seksi font-semibold text-ink mt-1">' + esc(j.lokasi) + '</p></div>' +
        '<div><div class="flex items-center justify-between"><p class="text-isi font-semibold text-ink">' + j.kuota_terpakai + ' / ' + j.kuota_total + ' terisi</p>' +
        '<p class="text-isi text-sage-700">' + (j.kuota_total - j.kuota_terpakai) + ' tersedia</p></div>' +
        '<div class="h-1.5 rounded-full bg-sage-200 mt-3 overflow-hidden"><div class="h-full rounded-full bg-sage-700" style="width:' + persen + '%"></div></div></div>' +
        '<p class="text-kecil text-muted">Prefix antrian ' + esc(j.kode_antrian) + ' · Dihitung per poli</p>' +
        (tanggal === Fmt.hariIni()
          ? '<a href="dashboard.html?layanan=' + j.id_layanan + '" class="block text-center py-2.5 rounded-lg border border-line text-isi font-semibold text-sage-700 hover:bg-sage-50 transition">Lihat antrian poli</a>' : '') +
        '</div></article>';
    }).join(''));
  }

  function renderSlot() {
    const j = jadwal.find(function (x) { return x.id_jadwal === terpilih; });
    if (!j) { $('judulSesi').textContent = 'Rincian sesi'; $('tabelSesi').innerHTML = ''; return; }
    $('judulSesi').textContent = 'Rincian sesi · ' + j.dokter;
    $('tabelSesi').innerHTML = slot.length ? slot.map(function (s) {
      const sisa = s.kuota - s.terpakai;
      const ket = s.pendaftar.length ? s.pendaftar.join(', ') : (sisa > 0 ? 'Tersedia' : 'Kuota penuh');
      return '<tr class="border-b border-line/50"><td class="py-5 pr-4 text-isi text-ink">' + esc(Fmt.rentang(s)) + '</td>' +
        '<td class="py-5 pr-4 text-isi text-ink">' + s.terpakai + ' / ' + s.kuota + '</td>' +
        '<td class="py-5 pr-4 text-isi text-ink">' + sisa + '</td>' +
        '<td class="py-5 text-isi text-ink">' + esc(ket) + '</td></tr>';
    }).join('') : '<tr><td colspan="4" class="py-6 text-isi text-muted">Belum ada slot.</td></tr>';
  }

  async function pilihJadwal(id) {
    terpilih = id;
    renderKartu();
    slot = [];
    if (id) {
      try { slot = (await Api.get('/resepsionis/jadwal/' + id + '/slot', null, OPSI)).data; } catch (e) { Ui.galat(e); }
    }
    renderSlot();
  }

  async function muat() {
    try {
      jadwal = (await Api.get('/resepsionis/jadwal', { tanggal: tanggal }, OPSI)).data.jadwal;
    } catch (e) { Ui.galat(e); jadwal = []; }

    const sel = $('filterPoli');
    const unik = [];
    jadwal.forEach(function (j) { if (!unik.some(function (u) { return u.id === j.id_layanan; })) unik.push({ id: j.id_layanan, nama: j.layanan }); });
    if (sel.options.length !== unik.length + 1) {
      sel.innerHTML = '<option value="all">Semua poli</option>' + unik.map(function (u) { return '<option value="' + u.id + '">' + esc(u.nama) + '</option>'; }).join('');
      if (!unik.some(function (u) { return String(u.id) === poli; })) poli = 'all';
      sel.value = poli;
    }
    renderRingkasan();
    const t = tampil();
    await pilihJadwal(t.length ? (t.some(function (j) { return j.id_jadwal === terpilih; }) ? terpilih : t[0].id_jadwal) : null);
    const info = $('infoTanggal');
    info.classList.toggle('hidden', tanggal === Fmt.hariIni());
    info.textContent = 'Menampilkan jadwal ' + Fmt.tanggalPanjang(tanggal) + '.';
    Layout.perbaruiWaktu();
  }

  document.addEventListener('layout:siap', function () {
    const hari = Fmt.hariIni();
    const sel = $('pilihTanggal');
    let o = '';
    for (let i = 0; i < 7; i++) { const t = Fmt.tambahHari(hari, i); o += '<option value="' + t + '">' + esc(Fmt.tanggalPanjang(t)) + '</option>'; }
    sel.innerHTML = o;

    sel.addEventListener('change', function () { tanggal = sel.value; terpilih = null; muat(); });
    $('btnHariIni').addEventListener('click', function () { tanggal = hari; sel.value = hari; terpilih = null; muat(); });
    $('filterPoli').addEventListener('change', function (e) {
      poli = e.target.value; renderRingkasan();
      const t = tampil();
      pilihJadwal(t.length ? t[0].id_jadwal : null);
    });
    $('kartuDokter').addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      const k = e.target.closest('[data-jadwal]');
      if (k) pilihJadwal(+k.dataset.jadwal);
    });
    muat();
  });
})();
