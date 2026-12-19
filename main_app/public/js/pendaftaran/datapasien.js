// js/pendaftaran/datapasien.js  -> pendaftaran/isiData.html (langkah 3)
// Pasien baru : form identitas (divalidasi lagi oleh server saat "Daftar Sekarang")
// Pasien lama : POST /api/pendaftaran/verifikasi-pasien (No. RM + tanggal lahir)

const CATATAN = {
  lama: 'Pastikan data rekam medis yang tampil sudah sesuai dan nomor WhatsApp aktif agar petugas mudah menghubungi Anda.',
  baru: 'Nama harus sesuai identitas. Gunakan nomor WhatsApp aktif agar petugas dapat menghubungi Anda bila ada perubahan jadwal.',
};
const TOMBOL = {
  aktif: ['bg-sage-700', 'text-white', 'hover:opacity-95', 'cursor-pointer'],
  nonaktif: ['bg-line', 'text-muted', 'cursor-not-allowed'],
};

const $ = function (id) { return document.getElementById(id); };

function hitungUsia(tgl) {
  const u = Fmt.usia(tgl);
  return u !== '' && u >= 0 ? 'Usia ' + u + ' tahun' : '';
}

// "+62 812-3456-7890" -> "081234567890"  (sama dengan normalisasi di server)
function normalisasiWa(teks) {
  return String(teks || '').replace(/[\s\-.()]/g, '').replace(/^(\+62|62)/, '0');
}

function aturTombol(bisaLanjut) {
  const btn = $('btnLanjut');
  btn.disabled = !bisaLanjut;
  setAktif(btn, bisaLanjut, TOMBOL.aktif, TOMBOL.nonaktif);
}

// ---------- pasien baru ----------
function siapkanPasienBaru(data) {
  $('blokPasienLama').remove();
  $('catatanPeriksa').textContent = CATATAN.baru;
  aturTombol(true);

  $('namaLengkap').value = data.nama_lengkap || '';
  $('tanggalLahir').value = data.tanggal_lahir || '';
  $('tanggalLahir').max = Fmt.tambahHari(Fmt.hariIni(), -1);
  if (data.jenis_kelamin) $('jenisKelamin').value = data.jenis_kelamin;
  $('whatsapp').value = data.whatsapp || '';
  $('email').value = data.email && data.email !== '-' ? data.email : '';
  $('alamat').value = data.alamat || '';

  const perbaruiUsia = function () {
    const teks = hitungUsia($('tanggalLahir').value);
    $('teksUsia').textContent = teks;
    $('teksUsia').classList.toggle('hidden', !teks);
  };
  const perbaruiWa = function () {
    const valid = /^08[0-9]{8,12}$/.test(normalisasiWa($('whatsapp').value));
    setAktif($('whatsapp'), valid, ['border-sage-700', 'pr-9'], ['border-muted/40']);
    $('centangWa').classList.toggle('hidden', !valid);
    $('teksWa').textContent = valid ? 'Format nomor sudah sesuai.' : 'Masukkan nomor WhatsApp aktif (diawali 08).';
    setAktif($('teksWa'), valid, ['text-sage-700'], ['text-muted']);
  };

  $('namaLengkap').addEventListener('input', function (e) { perbaruiAvatar(e.target.value); });
  $('tanggalLahir').addEventListener('input', perbaruiUsia);
  $('whatsapp').addEventListener('input', perbaruiWa);
  perbaruiUsia(); perbaruiWa(); perbaruiAvatar($('namaLengkap').value);

  $('formPasien').addEventListener('submit', function (e) {
    e.preventDefault();
    sembunyikanError();
    const nama = $('namaLengkap').value.trim(), alamat = $('alamat').value.trim();
    if (!nama) { tampilkanError('Nama lengkap wajib diisi (tidak boleh hanya spasi).'); $('namaLengkap').focus(); return; }
    if (nama.length > 200) { tampilkanError('Nama lengkap maksimal 200 karakter.'); $('namaLengkap').focus(); return; }
    if (!alamat) { tampilkanError('Alamat wajib diisi (tidak boleh hanya spasi).'); $('alamat').focus(); return; }
    if (alamat.length > 500) { tampilkanError('Alamat maksimal 500 karakter.'); $('alamat').focus(); return; }
    if (!/^08[0-9]{8,12}$/.test(normalisasiWa($('whatsapp').value))) {
      tampilkanError('Format nomor WhatsApp tidak sesuai (contoh: 0812 3456 7890).');
      return;
    }
    const email = $('email').value.trim();
    Pendaftaran.simpan({
      nama_lengkap: $('namaLengkap').value.trim(),
      tanggal_lahir: $('tanggalLahir').value,
      jenis_kelamin: $('jenisKelamin').value,
      whatsapp: normalisasiWa($('whatsapp').value),
      email: email || '-',
      alamat: $('alamat').value.trim(),
      keluhan: $('keluhan').value.trim(),
      nomor_rm: null,
    });
    location.href = 'konfirmasi.html';
  });
}

// ---------- pasien lama ----------
function siapkanPasienLama(data) {
  $('blokPasienBaru').remove();
  $('catatanPeriksa').textContent = CATATAN.lama;
  aturTombol(false);          // baru bisa lanjut setelah data ditemukan
  perbaruiAvatar('');
  $('tanggalLahirLama').max = Fmt.tambahHari(Fmt.hariIni(), -1);

  let ditemukan = false;

  const tampilStatus = function (status) {
    $('statusAwal').classList.toggle('hidden', status !== '');
    $('statusKosong').classList.toggle('hidden', status !== 'kosong');
    $('statusTidakDitemukan').classList.toggle('hidden', status !== 'tidak_ditemukan');
    $('statusDitemukan').classList.toggle('hidden', status !== 'ditemukan');
  };
  const reset = function () {
    ditemukan = false; aturTombol(false); tampilStatus(''); perbaruiAvatar('');
  };

  const cari = async function () {
    const rm = $('keywordRm').value.trim(), lahir = $('tanggalLahirLama').value;
    sembunyikanError();
    if (!rm || !lahir) { tampilStatus('kosong'); aturTombol(false); return; }
    $('btnCari').disabled = true;
    try {
      const p = (await Api.post('/pendaftaran/verifikasi-pasien', { nomor_rekam_medis: rm, tanggal_lahir: lahir })).data;
      $('lamaNama').textContent = p.nama_lengkap;
      $('lamaRm').textContent = p.nomor_rekam_medis;
      $('lamaLahir').textContent = Fmt.tanggal(p.tanggal_lahir) + ' · ' + p.usia + ' tahun';
      $('lamaJk').textContent = Fmt.jenisKelamin(p.jenis_kelamin);
      $('lamaWa').textContent = p.nomor_telepon_samar || '-';
      $('lamaBpjs').textContent = p.bpjs_samar || 'Tidak ada';
      Pendaftaran.simpan({
        nomor_rm: p.nomor_rekam_medis, nama_lengkap: p.nama_lengkap, tanggal_lahir: p.tanggal_lahir,
        jenis_kelamin: p.jenis_kelamin, whatsapp: p.nomor_telepon_samar || '-', email: '-', alamat: '-',
      });
      ditemukan = true; tampilStatus('ditemukan'); aturTombol(true); perbaruiAvatar(p.nama_lengkap);
    } catch (e) {
      ditemukan = false; aturTombol(false); perbaruiAvatar('');
      if (e.status === 404) tampilStatus('tidak_ditemukan');
      else { tampilStatus(''); tampilkanError(e.message); }
    } finally {
      $('btnCari').disabled = false;
    }
  };

  $('keywordRm').value = data.nomor_rm || '';
  $('tanggalLahirLama').value = data.nomor_rm ? data.tanggal_lahir || '' : '';
  if (data.nomor_rm && data.tanggal_lahir) cari();

  $('btnCari').addEventListener('click', cari);
  [$('keywordRm'), $('tanggalLahirLama')].forEach(function (el) {
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); cari(); } });
    el.addEventListener('input', reset);
  });

  $('formPasien').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!ditemukan) {
      tampilkanError('Data pasien lama belum diverifikasi. Cari data dengan No. Rekam Medis dan tanggal lahir.');
      return;
    }
    Pendaftaran.simpan({ keluhan: $('keluhan').value.trim() });
    location.href = 'konfirmasi.html';
  });
}

document.addEventListener('layout:siap', function () {
  if (!Pendaftaran.wajib('id_slot', 'pilihJadwalDokter.html')) return;

  const data = Pendaftaran.ambil();
  const jenis = data.jenis_pasien || 'Pasien baru';
  document.querySelectorAll('[data-jenis-pasien]').forEach(function (el) { el.textContent = jenis; });
  $('keluhan').value = data.keluhan || '';

  if (jenis === 'Pasien Lama') siapkanPasienLama(data);
  else siapkanPasienBaru(data);
});
