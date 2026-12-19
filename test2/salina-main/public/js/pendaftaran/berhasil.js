// js/pendaftaran/berhasil.js  -> pendaftaran/berhasil.html (e-ticket)
// Tiket datang dari sessionStorage (setelah daftar). Bila dibuka lewat ?kode=... tanpa tiket,
// pasien memasukkan tanggal lahir lalu tiket diambil dari GET /api/pendaftaran/{kode}.

const $ = function (id) { return document.getElementById(id); };

// QR dibuat di browser (js/vendor/qrcode.js); kode pendaftaran tidak dikirim ke layanan pihak ketiga
function gambarQr(teks) {
  const qr = qrcode(0, 'M');
  qr.addData(teks);
  qr.make();
  return qr.createDataURL(4, 2);
}

async function masukRuangPasien(t) {
  // Pasien baru saja membuktikan identitasnya (tanggal lahir) saat mendaftar, jadi langsung masuk ke Ruang Pasien
  try {
    const r = await Api.post('/pasien/login', { identitas: t.kode_pendaftaran, tanggal_lahir: t.tanggal_lahir }, { diam: true });
    Sesi.simpan('pasien', r.token, r.pasien);
    $('btnRuangPasien').href = '../pasien/dashboard.html';
  } catch (e) {
    $('btnRuangPasien').href = '../pasien/masuk.html?kode=' + encodeURIComponent(t.kode_pendaftaran);
  }
}

function tampilkanTiket(t) {
  $('blokCari').classList.add('hidden');
  $('blokTiket').classList.remove('hidden');

  $('tiketKode').textContent = t.kode_pendaftaran;
  $('tiketWaktu').textContent = 'Terdaftar ' + Fmt.tanggalWaktu(t.waktu_daftar);
  $('tiketAntrean').textContent = t.antrian ? t.antrian.kode_antrian : '-';
  $('tiketLayanan').textContent = t.layanan.nama;
  $('tiketPasien').textContent = t.pasien.nama_lengkap + ' · ' + t.pasien.nomor_rekam_medis;
  $('tiketTanggal').textContent = Fmt.tanggalPanjang(t.tanggal_kunjungan);
  $('tiketJam').textContent = Fmt.rentang(t.jam_kunjungan) + ' WIB · ' + t.dokter.nama;
  $('tiketLokasi').textContent = 'Klinik Salina · ' + t.lokasi;

  const qr = $('tiketQr');
  qr.alt = 'QR Code ' + t.kode_pendaftaran;
  try { qr.src = gambarQr(t.qr_payload || t.kode_pendaftaran); } catch (e) { qr.classList.add('hidden'); }

  perbaruiAvatar(t.pasien.nama_lengkap);
  if (t.tanggal_lahir) masukRuangPasien(t);
}

document.addEventListener('layout:siap', function () {
  const kodeUrl = new URLSearchParams(location.search).get('kode');
  const tiket = Pendaftaran.tiket();

  if (tiket && (!kodeUrl || tiket.kode_pendaftaran === kodeUrl)) { tampilkanTiket(tiket); return; }
  if (!kodeUrl) { location.replace('pilihPoli.html'); return; }

  $('blokCari').classList.remove('hidden');
  $('kodeCari').textContent = kodeUrl;
  $('formCari').addEventListener('submit', async function (e) {
    e.preventDefault();
    sembunyikanError();
    const lahir = $('lahirCari').value;
    try {
      const res = await Api.get('/pendaftaran/' + encodeURIComponent(kodeUrl), { tanggal_lahir: lahir });
      const t = Object.assign({}, res.data, { tanggal_lahir: lahir });
      Pendaftaran.simpanTiket(t);
      tampilkanTiket(t);
    } catch (err) {
      tampilkanError(err.status === 404 ? 'Kode pendaftaran atau tanggal lahir tidak cocok.' : err.message);
    }
  });
});
