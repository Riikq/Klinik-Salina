// js/pasien/riwayat.js -> pasien/kunjungan.html (daftar kunjungan + filter di sisi browser)
(function () {
  const $ = function (id) { return document.getElementById(id); };
  let semua = [];

  const nilaiUi = function (p) { return Fmt.statusUi(p.antrian ? p.antrian.status_antrian.nilai : 'menunggu'); };

  function isiOpsi(sel, pertama, daftar) {
    const lama = sel.value;
    sel.innerHTML = '<option value="all">' + esc(pertama) + '</option>' +
      daftar.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('');
    if (daftar.some(function (o) { return o[0] === lama; })) sel.value = lama;
  }

  function siapkanFilter() {
    const bulan = Array.from(new Set(semua.map(function (p) { return p.tanggal_kunjungan.slice(0, 7); }))).sort().reverse();
    isiOpsi($('filterTanggal'), 'Semua bulan', bulan.map(function (b) { return [b, Fmt.bulanTahun(b)]; }));
    const poli = Array.from(new Set(semua.map(function (p) { return p.layanan.nama; }))).sort();
    isiOpsi($('filterPoli'), 'Semua poli', poli.map(function (n) { return [n, n]; }));
  }

  function gambar() {
    const bln = $('filterTanggal').value, poli = $('filterPoli').value, st = $('filterStatus').value;
    const lolos = semua.filter(function (p) {
      return (bln === 'all' || p.tanggal_kunjungan.slice(0, 7) === bln) &&
             (poli === 'all' || p.layanan.nama === poli) &&
             (st === 'all' || nilaiUi(p) === st);
    });
    const tb = $('tabelBody');
    tb.innerHTML = lolos.length ? lolos.map(function (p) {
      const s = p.antrian ? p.antrian.status_antrian : { nilai: 'menunggu', label: 'Menunggu' };
      return '<tr><td class="py-3"><p class="font-semibold text-ink">' + esc(Fmt.tanggalSingkat(p.tanggal_kunjungan)) +
        '</p><p class="text-muted">' + esc(p.antrian ? p.antrian.kode_antrian : '-') + '</p></td>' +
        '<td class="py-3"><p class="font-medium text-ink">' + esc(p.layanan.nama) + '</p><p class="text-muted">' + esc(p.dokter.nama) + '</p></td>' +
        '<td class="py-3 text-ink">' + esc(Fmt.rentang(p.jam_kunjungan)) + '</td>' +
        '<td class="py-3">' + Ui.badge(s.nilai, s.label) + '</td>' +
        '<td class="py-3 text-right"><a class="text-sage-700 font-medium hover:underline" href="detail.html?kode=' +
        encodeURIComponent(p.kode_pendaftaran) + '">Detail</a></td></tr>';
    }).join('') : '<tr><td colspan="5" class="py-8 text-center text-muted">Tidak ada kunjungan yang cocok dengan filter.</td></tr>';
    $('jumlahTampil').textContent = 'Menampilkan ' + lolos.length + ' dari ' + semua.length + ' kunjungan';
  }

  function ringkasan(r) {
    $('statTotal').textContent = r.total;
    $('statRentang').textContent = r.total ? Fmt.tanggalSingkat(r.dari) + ' – ' + Fmt.tanggalSingkat(r.sampai) : 'Belum ada data';
    $('statAktif').textContent = r.aktif;
    $('statAktifKet').textContent = r.aktif_ket || 'Tidak ada antrian aktif';
    $('statSelesai').textContent = r.selesai;
    $('statBatal').textContent = r.dibatalkan;
  }

  document.addEventListener('layout:siap', async function () {
    ['filterTanggal', 'filterPoli', 'filterStatus'].forEach(function (id) { $(id).addEventListener('change', gambar); });
    $('btnResetFilter').addEventListener('click', function () {
      $('filterTanggal').value = 'all'; $('filterPoli').value = 'all'; $('filterStatus').value = 'all'; gambar();
    });
    try {
      const r = await Api.get('/pasien/kunjungan', null, { peran: 'pasien' });
      semua = r.data;
      ringkasan(r.ringkasan);
      siapkanFilter();
      gambar();
    } catch (e) { Ui.galat(e); $('jumlahTampil').textContent = 'Gagal memuat data.'; }
  });
})();
