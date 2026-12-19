// js/pendaftaran/konfirmasi.js  -> pendaftaran/konfirmasi.html (langkah 4)
// "Daftar Sekarang" -> POST /api/pendaftaran, lalu e-ticket di berhasil.html

const PESAN_JADWAL = ['KUOTA_PENUH', 'SLOT_LEWAT', 'JADWAL_TIDAK_TERSEDIA', 'SLOT_TIDAK_ADA'];

function tampilanData(data) {
  return {
    layanan: data.layanan,
    jenis_pasien: data.jenis_pasien,
    dokter: data.dokter,
    tanggal: Fmt.tanggalPanjang(data.tanggal),
    jam: data.jam + ' WIB',
    lokasi: 'Klinik Salina · ' + data.lokasi,
    nama_lengkap: data.nama_lengkap,
    tanggal_lahir: formatTanggalLahir(data.tanggal_lahir),
    jenis_kelamin: Fmt.jenisKelamin(String(data.jenis_kelamin || '').toLowerCase()),
    whatsapp: data.whatsapp,
    email: data.email && data.email !== '-' ? data.email : '-',
    alamat: data.alamat,
    keluhan: data.keluhan,
  };
}

function bangunPayload(data) {
  const baru = data.jenis_pasien !== 'Pasien Lama';
  return {
    id_slot: data.id_slot,
    jenis_pendaftaran: baru ? 'pasien_baru' : 'pasien_lama',
    persetujuan: true,
    keluhan: data.keluhan || null,
    pasien: baru ? {
      nama_lengkap: data.nama_lengkap,
      tanggal_lahir: data.tanggal_lahir,
      jenis_kelamin: String(data.jenis_kelamin).toLowerCase(),
      nomor_telepon: data.whatsapp,
      email: data.email && data.email !== '-' ? data.email : null,
      alamat: data.alamat,
    } : { nomor_rekam_medis: data.nomor_rm, tanggal_lahir: data.tanggal_lahir },
  };
}

document.addEventListener('layout:siap', function () {
  if (!Pendaftaran.wajib('id_slot', 'pilihJadwalDokter.html')) return;
  if (!Pendaftaran.wajib('nama_lengkap', 'isiData.html')) return;

  const data = Pendaftaran.ambil();
  const tampil = tampilanData(data);

  document.querySelectorAll('[data-isi]').forEach(function (el) {
    const nilai = tampil[el.dataset.isi];
    el.textContent = nilai || '-';
  });
  if (data.keluhan) document.getElementById('barisKeluhan').classList.remove('hidden');

  document.getElementById('formKonfirmasi').addEventListener('submit', async function (e) {
    e.preventDefault();
    sembunyikanError();
    if (!document.getElementById('setuju').checked) {
      tampilkanError('Anda harus menyetujui pernyataan di atas sebelum mendaftar.');
      return;
    }

    const tombol = e.target.querySelector('button[type="submit"]');
    tombol.disabled = true;
    tombol.innerHTML = Ui.memuat('Memproses…');
    document.getElementById('infoProses').classList.remove('hidden');
    try {
      const res = await Api.post('/pendaftaran', bangunPayload(data));
      Pendaftaran.simpanTiket(Object.assign({}, res.data, { tanggal_lahir: data.tanggal_lahir }));
      Pendaftaran.hapus();
      location.href = 'berhasil.html?kode=' + encodeURIComponent(res.data.kode_pendaftaran);
    } catch (err) {
      tombol.disabled = false;
      tombol.textContent = 'Daftar Sekarang';
      document.getElementById('infoProses').classList.add('hidden');
      if (PESAN_JADWAL.indexOf(err.kode) >= 0) {
        tampilkanError(err.message, { href: 'pilihJadwalDokter.html', teks: 'Pilih jadwal lain' });
      } else if (err.kode === 'PASIEN_SUDAH_TERDAFTAR') {
        tampilkanError(err.message, { href: 'pilihPoli.html', teks: 'Mulai ulang' });
      } else if (err.kode === 'PENDAFTARAN_GANDA' && err.data && err.data.kode_pendaftaran) {
        tampilkanError(err.message + ' Kode pendaftaran: ' + err.data.kode_pendaftaran + '.');
      } else if (err.status === 422) {
        tampilkanError(err.message, { href: 'isiData.html', teks: 'Perbaiki data' });
      } else {
        tampilkanError(err.message);
      }
    }
  });
});
