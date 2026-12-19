// js/pendaftaran/pilihPoli.js  -> pendaftaran/pilihPoli.html (langkah 1)
// Daftar layanan dari GET /api/layanan.

let LAYANAN = [];

const JENIS_PASIEN = [
  { nama: 'Pasien baru' },
  { nama: 'Pasien Lama' },
];

const KETERANGAN_JENIS = {
  'Pasien baru': 'Pasien baru akan mengisi data diri pada langkah Data pasien.',
  'Pasien Lama': 'Pasien lama memverifikasi identitas dengan nomor rekam medis dan tanggal lahir.',
  '': 'Pilih status pasien untuk melihat alur pengisian data.',
};

const pilihan = { layanan_id: null, layanan: '', jenis_pasien: '' };

const KARTU = {
  aktif: ['border-sage-700', 'bg-sage-100/60', 'ring-1', 'ring-sage-700'],
  nonaktif: ['border-line', 'bg-white', 'hover:border-muted/40'],
};
const RADIO_BESAR = { aktif: ['border-2', 'border-sage-700'], nonaktif: ['border', 'border-muted/40'] };

function jadwalHariIni(item) {
  const j = item.jam_hari_ini;
  return j ? 'Hari ini · ' + Fmt.jam(j.mulai) + '–' + Fmt.jam(j.selesai) + ' WIB' : 'Tidak ada jadwal hari ini';
}

function renderDaftar() {
  document.getElementById('daftarLayanan').innerHTML = LAYANAN.length ? LAYANAN.map(function (item) {
    return `
      <label data-layanan="${esc(item.id)}" class="block p-5 border rounded-kartu cursor-pointer transition">
        <input type="radio" name="layanan" value="${esc(item.id)}" class="sr-only" ${pilihan.layanan_id === item.id ? 'checked' : ''}>
        <div class="flex items-start justify-between gap-4">
          <div class="flex items-start gap-3.5">
            <div class="w-10 h-10 rounded-kartu bg-sage-100 text-sage-700 flex items-center justify-center font-semibold text-seksi shrink-0">+</div>
            <div>
              <h3 class="font-semibold text-isi text-ink">${esc(item.nama)}</h3>
              <p class="text-kecil text-muted mt-1 leading-relaxed">${esc(item.deskripsi)}</p>
              <p class="text-kecil text-muted mt-2">${esc(jadwalHariIni(item))}</p>
            </div>
          </div>
          <div data-radio class="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5">
            <span data-titik class="w-2.5 h-2.5 rounded-full bg-sage-700"></span>
          </div>
        </div>
      </label>`;
  }).join('') : '<p class="text-isi text-muted">Belum ada layanan yang tersedia.</p>';

  document.getElementById('daftarJenisPasien').innerHTML = JENIS_PASIEN.map(function (jp) {
    return `
      <label data-jenis="${esc(jp.nama)}" class="flex items-center justify-between p-4 border rounded-kartu cursor-pointer transition">
        <div class="flex items-center gap-3">
          <input type="radio" name="jenis_pasien" value="${esc(jp.nama)}" class="sr-only" ${pilihan.jenis_pasien === jp.nama ? 'checked' : ''}>
          <div data-radio class="w-4 h-4 rounded-full flex items-center justify-center shrink-0">
            <span data-titik class="w-2 h-2 rounded-full bg-sage-700"></span>
          </div>
          <span class="text-isi font-medium text-ink">${esc(jp.nama)}</span>
        </div>
      </label>`;
  }).join('');
}

function segarkan() {
  document.querySelectorAll('[data-layanan]').forEach(function (el) {
    const aktif = Number(el.dataset.layanan) === pilihan.layanan_id;
    setAktif(el, aktif, KARTU.aktif, KARTU.nonaktif);
    setAktif(el.querySelector('[data-radio]'), aktif, RADIO_BESAR.aktif, RADIO_BESAR.nonaktif);
    el.querySelector('[data-titik]').classList.toggle('hidden', !aktif);
  });
  document.querySelectorAll('[data-jenis]').forEach(function (el) {
    const aktif = el.dataset.jenis === pilihan.jenis_pasien;
    setAktif(el, aktif, KARTU.aktif, KARTU.nonaktif);
    setAktif(el.querySelector('[data-radio]'), aktif, RADIO_BESAR.aktif, RADIO_BESAR.nonaktif);
    el.querySelector('[data-titik]').classList.toggle('hidden', !aktif);
  });

  document.getElementById('keteranganJenis').textContent = KETERANGAN_JENIS[pilihan.jenis_pasien] || KETERANGAN_JENIS[''];

  [['ringkasanLayanan', pilihan.layanan], ['ringkasanJenis', pilihan.jenis_pasien]].forEach(function (x) {
    const el = document.getElementById(x[0]);
    el.textContent = x[1] || 'Belum dipilih';
    setAktif(el, !!x[1], ['text-ink'], ['text-muted']);
  });
}

document.addEventListener('layout:siap', async function () {
  // Mulai pendaftaran baru: tiket lama dibuang, pilihan sebelumnya (kalau ada) tetap terisi
  Pendaftaran.hapusTiket();
  const tersimpan = Pendaftaran.ambil();
  pilihan.layanan_id = tersimpan.layanan_id || null;
  pilihan.layanan = tersimpan.layanan || '';
  pilihan.jenis_pasien = tersimpan.jenis_pasien || '';

  document.getElementById('daftarLayanan').innerHTML = '<p class="text-isi text-muted">' + Ui.memuat('Memuat layanan…') + '</p>';
  try {
    LAYANAN = (await Api.get('/layanan')).data;
  } catch (e) {
    document.getElementById('daftarLayanan').innerHTML = '';
    tampilkanError(e.message);
  }
  if (!LAYANAN.some(function (l) { return l.id === pilihan.layanan_id; })) { pilihan.layanan_id = null; pilihan.layanan = ''; }

  renderDaftar();
  segarkan();

  document.getElementById('formLayanan').addEventListener('change', function (e) {
    if (e.target.name === 'layanan') {
      pilihan.layanan_id = Number(e.target.value);
      pilihan.layanan = (LAYANAN.find(function (l) { return l.id === pilihan.layanan_id; }) || {}).nama || '';
    }
    if (e.target.name === 'jenis_pasien') pilihan.jenis_pasien = e.target.value;
    sembunyikanError();
    segarkan();
  });

  document.getElementById('btnTutupInfo').addEventListener('click', function () {
    document.getElementById('infoTambahan').classList.add('hidden');
  });

  document.getElementById('formLayanan').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!pilihan.layanan_id || !pilihan.jenis_pasien) {
      tampilkanError('Pilih layanan dan status pasien terlebih dahulu.');
      return;
    }
    // Ganti layanan/jenis pasien membuat pilihan jadwal & data pasien sebelumnya tidak berlaku lagi
    const lama = Pendaftaran.ambil();
    if (lama.layanan_id !== pilihan.layanan_id) {
      Pendaftaran.simpan({ tanggal: null, id_jadwal: null, dokter: null, lokasi: null, id_slot: null, jam: null });
    }
    if (lama.jenis_pasien && lama.jenis_pasien !== pilihan.jenis_pasien) {
      Pendaftaran.simpan({ nomor_rm: null, nama_lengkap: null, tanggal_lahir: null, jenis_kelamin: null, whatsapp: null, email: null, alamat: null });
    }
    Pendaftaran.simpan({ layanan_id: pilihan.layanan_id, layanan: pilihan.layanan, jenis_pasien: pilihan.jenis_pasien });
    location.href = 'pilihJadwalDokter.html';
  });
});
