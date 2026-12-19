// js/pasien/profile.js -> pasien/profile.html
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const teks = function (id, v) { $(id).textContent = (v == null || v === '') ? '-' : v; };

  function isi(p) {
    teks('hdrInisial', Fmt.inisial(p.nama_lengkap));
    teks('hdrNama', p.nama_lengkap);
    teks('hdrRm', 'No. RM ' + p.nomor_rekam_medis);
    teks('pNama', p.nama_lengkap);
    teks('pNik', p.nik_samar);
    teks('pLahir', Fmt.tanggal(p.tanggal_lahir) + ' (' + p.usia + ' tahun)');
    teks('pJk', Fmt.jenisKelamin(p.jenis_kelamin));
    teks('pWa', p.nomor_telepon);
    teks('pEmail', p.email);
    teks('pAlamat', p.alamat);
    const chip = $('bChip');
    chip.textContent = p.punya_bpjs ? 'Terdaftar' : 'Umum';
    chip.className = 'px-2 py-0.5 text-kecil font-medium rounded border ' +
      (p.punya_bpjs ? 'bg-sage-100 text-sage-700 border-sage-200' : 'bg-white text-muted border-line');
    teks('bNomor', p.punya_bpjs ? p.bpjs_samar : 'Tidak terdaftar');
    teks('bNama', p.punya_bpjs ? p.nama_lengkap : '');
    Sesi.perbaruiProfil('pasien', p);
  }

  const modal = function () { return $('modalPerubahan'); };
  function tutup() { modal().classList.add('hidden'); }

  async function kirim() {
    const input = $('pesanPerubahan');
    const pesan = input.value.trim();
    if (pesan.length < 5) { Ui.toast('Isi keterangan perubahan data minimal 5 karakter.', 'error'); return; }
    const t = $('btnKirim'); t.disabled = true;
    try {
      const r = await Api.post('/pasien/perubahan-data', { pesan: pesan }, { peran: 'pasien' });
      Ui.ok(r.message || 'Pengajuan tercatat.');
      input.value = '';
      tutup();
    } catch (e) { Ui.galat(e); }
    t.disabled = false;
  }

  $('btnKirim').addEventListener('click', kirim);
  document.querySelectorAll('[data-tutup-modal]').forEach(function (el) { el.addEventListener('click', tutup); });

  document.addEventListener('layout:siap', async function () {
    $('btnAjukan').addEventListener('click', function () { modal().classList.remove('hidden'); });
    try { isi((await Api.get('/pasien/me', null, { peran: 'pasien' })).data); }
    catch (e) { Ui.galat(e); }
  });
})();
