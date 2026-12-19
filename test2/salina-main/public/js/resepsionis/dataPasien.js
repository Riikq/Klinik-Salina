// js/resepsionis/dataPasien.js -> resepsionis/dataPasien.html
// Daftar pasien (cari + filter + halaman), detail, riwayat, pengajuan perubahan, tambah/ubah pasien.
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const OPSI = { peran: 'pegawai' };
  const PER_HALAMAN = 6;
  const filter = { q: '', jk: 'all', halaman: 1 };
  let daftar = [];
  let meta = { total: 0, last_page: 1, from: 0, to: 0 };
  let detail = null;       // data lengkap pasien terpilih
  let idTerpilih = null;
  let mode = 'tambah';
  let urutMuat = 0;

  const JK = function (v) { return Fmt.jenisKelamin(v); };

  // ---------- daftar ----------
  function renderDaftar() {
    const adaFilter = filter.q || filter.jk !== 'all';
    $('daftarPasien').innerHTML = daftar.length ? daftar.map(function (p) {
      const dipilih = p.id_pasien === idTerpilih;
      return '<button type="button" data-id="' + p.id_pasien + '" class="w-full text-left p-4 border rounded-kartu transition ' +
        (dipilih ? 'bg-sage-100 border-sage-100' : 'bg-white border-line hover:border-muted/40') + '">' +
        '<div class="flex items-start justify-between gap-3"><p class="text-isi font-semibold text-ink">' + esc(p.nama_lengkap) + '</p>' +
        '<span class="text-kecil ' + (dipilih ? 'text-muted' : 'text-sage-700 font-medium') + '">' + (dipilih ? 'Dipilih' : 'Detail →') + '</span></div>' +
        '<p class="text-kecil text-muted mt-2">' + esc(p.nomor_rekam_medis) + ' · ' + esc(JK(p.jenis_kelamin)) + ' · ' + p.usia + ' tahun</p>' +
        '<p class="text-kecil text-muted mt-1.5">NIK ' + esc(p.nik_samar || '-') + '</p></button>';
    }).join('') : '<p class="py-8 text-center text-isi text-muted">Pasien tidak ditemukan.</p>';

    $('infoDaftar').textContent = meta.total
      ? meta.from + '–' + meta.to + ' dari ' + meta.total + (adaFilter ? ' pasien yang cocok' : ' pasien')
      : '0 pasien' + (adaFilter ? ' yang cocok' : '');

    let o = '';
    for (let i = 1; i <= meta.last_page; i++) o += '<option value="' + i + '">Halaman ' + i + ' dari ' + meta.last_page + '</option>';
    $('pilihHalaman').innerHTML = o;
    $('pilihHalaman').value = String(filter.halaman);
  }

  async function muatDaftar(pilihPertama) {
    const kode = ++urutMuat;
    const q = { per_page: PER_HALAMAN, page: filter.halaman };
    if (filter.q.trim()) q.q = filter.q.trim();
    if (filter.jk !== 'all') q.jenis_kelamin = filter.jk;
    const r = await Api.get('/resepsionis/pasien', q, Object.assign({ diam: true }, OPSI));
    if (kode !== urutMuat) return;
    daftar = r.data;
    meta = { total: r.total, last_page: r.last_page, from: r.from || 0, to: r.to || 0 };
    if (filter.halaman > meta.last_page) { filter.halaman = meta.last_page; return muatDaftar(pilihPertama); }
    if (pilihPertama && daftar.length && !daftar.some(function (p) { return p.id_pasien === idTerpilih; })) {
      await pilih(daftar[0].id_pasien); return;
    }
    renderDaftar();
    if (!daftar.length) { idTerpilih = null; detail = null; renderDetail(); }
  }

  // ---------- detail ----------
  function renderDetail() {
    const p = detail;
    const ada = !!p;
    $('btnUbah').disabled = !ada;
    $('btnUbah').classList.toggle('opacity-60', !ada);
    if (!ada) {
      $('detNama').textContent = 'Belum ada pasien dipilih';
      ['detRmJk', 'detLahir', 'detNik', 'detWa', 'detEmail', 'detAlamat', 'detBpjs'].forEach(function (i) { $(i).textContent = ''; });
      $('chipBpjs').textContent = '-';
      $('linkSemua').textContent = '';
      $('daftarRiwayat').innerHTML = '';
      $('blokPerubahan').classList.add('hidden');
      return;
    }
    $('detNama').textContent = p.nama_lengkap;
    $('detRmJk').textContent = p.nomor_rekam_medis + ' · ' + JK(p.jenis_kelamin);
    $('detLahir').textContent = Fmt.tanggal(p.tanggal_lahir) + ' · ' + p.usia + ' tahun';
    $('detNik').textContent = p.nik_samar || 'Belum diisi';
    $('detWa').textContent = p.nomor_telepon || '-';
    $('detEmail').textContent = p.email || '-';
    $('detAlamat').textContent = p.alamat || '-';
    $('detBpjs').textContent = p.punya_bpjs ? p.bpjs_samar : 'Belum terdaftar';
    $('chipBpjs').textContent = p.punya_bpjs ? 'Terdaftar' : 'Tidak ada';
    setAktif($('chipBpjs'), p.punya_bpjs, ['bg-sage-100', 'text-sage-700'], ['bg-sage-50', 'text-muted']);

    const r = p.riwayat_kunjungan || [];
    $('linkSemua').textContent = r.length ? 'Semua ' + r.length + ' pendaftaran →' : '';
    $('linkSemua').href = 'dashboard.html?cari=' + encodeURIComponent(p.nomor_rekam_medis);

    const perubahan = p.permintaan_perubahan || [];
    $('blokPerubahan').classList.toggle('hidden', !perubahan.length);
    $('daftarPerubahan').innerHTML = perubahan.map(function (x) {
      return '<div class="flex items-start justify-between gap-4 bg-white border border-line rounded-lg p-3">' +
        '<div><p class="text-isi text-ink">' + esc(x.pesan) + '</p><p class="text-kecil text-muted mt-1">' + esc(Fmt.tanggalWaktu(x.created_at)) + '</p></div>' +
        '<button type="button" data-selesai="' + x.id_permintaan + '" class="shrink-0 px-3 py-1.5 border border-line rounded-lg text-kecil font-semibold text-sage-700 hover:bg-sage-50">Tandai selesai</button></div>';
    }).join('');

    return isiHtml($('daftarRiwayat'), r.length ? r.map(function (x, i) {
      const st = x.status_antrian ? x.status_antrian.nilai : (x.status_pendaftaran.nilai === 'dibatalkan' ? 'dibatalkan' : 'menunggu');
      return '<div class="flex items-center justify-between gap-4 py-3 ' + (i ? '' : 'pt-0') + '"><div>' +
        '<p class="text-isi font-semibold text-ink">' + esc(Fmt.tanggalSingkat(x.tanggal_kunjungan)) + ' · ' + esc(x.kode_antrian || x.kode_pendaftaran) + '</p>' +
        '<p class="text-kecil text-muted mt-1.5">' + esc(x.layanan) + ' · ' + esc(Fmt.rentang(x.jam_kunjungan)) + ' WIB</p></div>' +
        '<span data-komponen="badgeStatus" data-status="' + Fmt.statusUi(st) + '" data-gaya="lembut"></span></div>';
    }).join('') : '<p class="text-isi text-muted">Belum ada riwayat kunjungan.</p>');
  }

  async function pilih(id) {
    idTerpilih = id;
    renderDaftar();
    try {
      detail = (await Api.get('/resepsionis/pasien/' + id, null, OPSI)).data;
      renderDetail();
    } catch (e) { Ui.galat(e); }
  }

  // ---------- modal tambah / ubah ----------
  function bukaModal(m) {
    mode = m;
    const p = m === 'ubah' ? detail : null;
    if (m === 'ubah' && !p) return;
    $('judulModalPasien').textContent = m === 'ubah' ? 'Ubah data pasien' : 'Tambah data pasien';
    $('fNama').value = p ? p.nama_lengkap : '';
    $('fJk').value = p ? p.jenis_kelamin : 'perempuan';
    $('fLahir').value = p ? String(p.tanggal_lahir).slice(0, 10) : '';
    $('fWa').value = p ? (p.nomor_telepon || '') : '';
    $('fEmail').value = p ? (p.email || '') : '';
    $('fAlamat').value = p ? (p.alamat || '') : '';
    $('fNik').value = ''; $('fBpjs').value = '';
    $('fNik').placeholder = p && p.nik_samar ? p.nik_samar : '';
    $('fBpjs').placeholder = p && p.punya_bpjs ? p.bpjs_samar : '';
    $('catatanFormPasien').textContent = m === 'ubah'
      ? 'NIK dan No. BPJS disamarkan. Kosongkan kolom tersebut jika tidak ingin mengubahnya.' : 'Nomor rekam medis dibuat otomatis.';
    $('galatFormPasien').classList.add('hidden');
    $('modalPasien').classList.remove('hidden');
    $('fNama').focus();
  }
  const tutupModal = function () { $('modalPasien').classList.add('hidden'); };

  async function simpan(e) {
    e.preventDefault();
    const body = {
      nama_lengkap: $('fNama').value.trim(), jenis_kelamin: $('fJk').value, tanggal_lahir: $('fLahir').value,
      nomor_telepon: $('fWa').value.trim(), email: $('fEmail').value.trim(), alamat: $('fAlamat').value.trim(),
      nik: $('fNik').value.trim(), nomor_bpjs: $('fBpjs').value.trim(),
    };
    Object.keys(body).forEach(function (k) { if (body[k] === '') delete body[k]; });
    const tombol = $('btnSimpanPasien'); tombol.disabled = true;
    try {
      const r = mode === 'ubah'
        ? await Api.patch('/resepsionis/pasien/' + idTerpilih, body, OPSI)
        : await Api.post('/resepsionis/pasien', body, OPSI);
      tutupModal();
      Ui.ok(r.message);
      idTerpilih = r.data.id_pasien;
      detail = r.data;
      await muatDaftar(false);
      renderDaftar();
      renderDetail();
    } catch (err) {
      const g = $('galatFormPasien');
      g.textContent = err.message; g.classList.remove('hidden');
    }
    tombol.disabled = false;
  }

  document.addEventListener('layout:siap', async function () {
    const cariTunda = tunda(function () { filter.halaman = 1; muatDaftar(true).catch(Ui.galat); }, 300);
    $('cari').addEventListener('input', function (e) { filter.q = e.target.value; cariTunda(); });
    $('filterJk').addEventListener('change', function (e) { filter.jk = e.target.value; filter.halaman = 1; muatDaftar(true).catch(Ui.galat); });
    $('pilihHalaman').addEventListener('change', function (e) { filter.halaman = +e.target.value; muatDaftar(false).catch(Ui.galat); });
    $('daftarPasien').addEventListener('click', function (e) {
      const k = e.target.closest('[data-id]'); if (k) pilih(+k.dataset.id);
    });
    $('daftarPerubahan').addEventListener('click', async function (e) {
      const b = e.target.closest('[data-selesai]'); if (!b) return;
      b.disabled = true;
      try {
        await Api.post('/resepsionis/perubahan-data/' + b.dataset.selesai + '/selesai', {}, OPSI);
        Ui.ok('Pengajuan ditandai selesai.');
        await pilih(idTerpilih);
      } catch (err) { Ui.galat(err); b.disabled = false; }
    });
    $('btnTambah').addEventListener('click', function () { bukaModal('tambah'); });
    $('btnUbah').addEventListener('click', function () { bukaModal('ubah'); });
    document.querySelectorAll('[data-tutup-pasien]').forEach(function (b) { b.addEventListener('click', tutupModal); });
    $('formPasien').addEventListener('submit', simpan);

    const cari = new URLSearchParams(location.search).get('cari');
    if (cari) { filter.q = cari; $('cari').value = cari; }
    try { await muatDaftar(true); } catch (e) { Ui.galat(e); }
    renderDetail();
  });
})();
