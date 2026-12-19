// js/pendaftaran/jadwalDokter.js  -> pendaftaran/pilihJadwalDokter.html (langkah 2)
// Tanggal  : GET /api/layanan/{id}/tanggal
// Dokter   : GET /api/layanan/{id}/dokter?tanggal=
// Jam      : GET /api/jadwal/{id_jadwal}/slot

let tanggals = [];      // [{iso, hari, tgl, label, lewat, tersedia}]
let dokters = [];
let jams = [];
const pilihan = { tanggal: '', id_jadwal: null, id_slot: null };

const K = {
  dokter: { aktif: ['border-sage-700', 'ring-1', 'ring-sage-700'], nonaktif: ['border-line', 'hover:border-muted/40'] },
  centang: { aktif: ['bg-sage-700', 'text-white'], nonaktif: ['border', 'border-muted/40', 'text-transparent'] },
  pilihan: { aktif: ['bg-sage-100', 'border-sage-700'], nonaktif: ['bg-white', 'border-line', 'hover:border-muted/40'] },
  info: { aktif: ['text-sage-700', 'font-medium'], nonaktif: ['text-muted'] },
};

async function muatTanggal(layananId) {
  const kemarin = Fmt.tambahHari(Fmt.hariIni(), -1);
  const dk = Fmt.tgl(kemarin);
  const hasil = [{ iso: kemarin, hari: HARI_SINGKAT[dk.getUTCDay()], tgl: String(dk.getUTCDate()), label: 'Terlewat', lewat: true, tersedia: false }];
  const r = await Api.get('/layanan/' + layananId + '/tanggal', { hari: 6 });
  r.data.forEach(function (d) {
    hasil.push({ iso: d.tanggal, hari: HARI_SINGKAT[Fmt.tgl(d.tanggal).getUTCDay()], tgl: String(Fmt.tgl(d.tanggal).getUTCDate()), label: d.label, lewat: false, tersedia: d.tersedia });
  });
  tanggals = hasil;
}

async function muatDokter() {
  const layananId = Pendaftaran.ambil().layanan_id;
  document.getElementById('daftarDokter').innerHTML = '<p class="text-isi text-muted">' + Ui.memuat('Memuat dokter…') + '</p>';
  dokters = (await Api.get('/layanan/' + layananId + '/dokter', { tanggal: pilihan.tanggal })).data;
  const tersimpan = Pendaftaran.ambil();
  const cocok = function (id) { return dokters.find(function (d) { return d.id_jadwal === id && d.tersedia; }); };
// Tidak ada dokter terpilih otomatis; hanya pulihkan pilihan tersimpan (tombol Back) untuk tanggal yang sama.
pilihan.id_jadwal = tersimpan.tanggal === pilihan.tanggal ? (cocok(tersimpan.id_jadwal) || {}).id_jadwal || null : null;
}

async function muatJam() {
  pilihan.id_slot = null;
  jams = [];
  if (!pilihan.id_jadwal) return;
  document.getElementById('daftarJam').innerHTML = '<p class="text-isi text-muted col-span-full">' + Ui.memuat('Memuat jam kunjungan…') + '</p>';
  jams = (await Api.get('/jadwal/' + pilihan.id_jadwal + '/slot')).data;
  const tersimpan = Pendaftaran.ambil();
  const bisa = function (id) { return jams.find(function (s) { return s.id_slot === id && s.bisa_dipilih; }); };
// Tidak ada jam terpilih otomatis; hanya pulihkan pilihan tersimpan (tombol Back).
pilihan.id_slot = (bisa(tersimpan.id_slot) || {}).id_slot || null;
}

function render() {
  document.getElementById('judulDokter').textContent = 'Dokter di ' + (Pendaftaran.ambil().layanan || 'Poli Umum');

  document.getElementById('daftarDokter').innerHTML = dokters.length ? dokters.map(function (d) {
    const sub = [d.dokter.spesialisasi, d.lokasi].filter(Boolean).join(' · ');
    const status = d.tersedia ? d.jumlah_slot_tersedia + ' jam tersedia' : 'Kuota penuh';
    return `
      <label data-dokter="${esc(d.id_jadwal)}" class="block p-4 border rounded-kartu bg-white transition ${d.tersedia ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}">
        <input type="radio" name="dokter" value="${esc(d.id_jadwal)}" class="sr-only" ${d.tersedia ? '' : 'disabled'} ${pilihan.id_jadwal === d.id_jadwal ? 'checked' : ''}>
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div class="w-12 h-12 rounded-lg bg-sage-100 text-sage-700 flex items-center justify-center font-bold text-isi shrink-0">${esc(Fmt.inisial(d.dokter.nama.replace(/^(dr|drg)\.?\s*/i, '')))}</div>
            <div>
              <h3 class="font-semibold text-isi text-ink">${esc(d.dokter.nama)}</h3>
              <p class="text-kecil text-muted mt-0.5">${esc(sub)}</p>
            </div>
          </div>
          <div data-centang class="w-5 h-5 rounded-full flex items-center justify-center text-kecil shrink-0">✓</div>
        </div>
        <div class="mt-4 pt-3 border-t border-line/50 flex items-center justify-between text-kecil text-muted">
          <span>Praktik ${esc(Fmt.jam(d.jam_praktik.mulai))}–${esc(Fmt.jam(d.jam_praktik.selesai))} WIB</span>
          <span class="font-medium ${d.tersedia ? 'text-sage-700' : 'text-muted'}">${esc(status)}</span>
        </div>
      </label>`;
  }).join('') : '<p class="text-isi text-muted">Tidak ada dokter yang praktik pada tanggal ini.</p>';

  document.getElementById('daftarTanggal').innerHTML = tanggals.map(function (d) {
    if (d.lewat || !d.tersedia) {
      return `
        <div title="${d.lewat ? 'Tanggal sudah terlewat' : 'Tidak ada kuota pada tanggal ini'}" class="border border-line bg-sage-50 rounded-kartu py-3 px-2 text-center opacity-55 cursor-not-allowed select-none">
          <p class="text-kecil text-muted">${esc(d.hari)}</p>
          <p class="text-lg font-semibold text-muted my-0.5">${esc(d.tgl)}</p>
          <p class="text-kecil text-muted">${esc(d.lewat ? d.label : (d.label === 'Hari ini' ? 'Hari ini' : 'Penuh'))}</p>
        </div>`;
    }
    return `
      <label data-tanggal="${esc(d.iso)}" class="border rounded-kartu py-3 px-2 text-center cursor-pointer transition select-none">
        <input type="radio" name="tanggal" value="${esc(d.iso)}" class="sr-only" ${pilihan.tanggal === d.iso ? 'checked' : ''}>
        <p class="text-kecil text-muted">${esc(d.hari)}</p>
        <p class="text-lg font-semibold text-ink my-0.5">${esc(d.tgl)}</p>
        <p class="text-kecil ${d.label === 'Hari ini' ? 'text-sage-700 font-medium' : 'text-muted'}">${esc(d.label)}</p>
      </label>`;
  }).join('');

  document.getElementById('daftarJam').innerHTML = !pilihan.id_jadwal
    ? '<p class="text-isi text-muted col-span-full">Pilih dokter yang tersedia untuk melihat jam kunjungan.</p>'
    : jams.map(function (s) {
      const rentang = Fmt.jam(s.mulai) + '–' + Fmt.jam(s.selesai);
      if (!s.bisa_dipilih) {
        return `
        <div class="p-4 border border-line rounded-kartu bg-sage-50 text-muted cursor-not-allowed">
          <div class="flex items-center justify-between">
            <span class="font-semibold text-isi">${esc(rentang)}</span>
            <span class="text-kecil">🔒</span>
          </div>
          <p class="text-kecil mt-1.5">${esc(s.keterangan)}</p>
        </div>`;
      }
      return `
      <label data-jam="${esc(s.id_slot)}" data-info="${esc(s.keterangan)}" class="p-4 border rounded-kartu cursor-pointer transition block">
        <input type="radio" name="jam" value="${esc(s.id_slot)}" class="sr-only" ${pilihan.id_slot === s.id_slot ? 'checked' : ''}>
        <div class="flex items-center justify-between">
          <span class="font-semibold text-isi text-ink">${esc(rentang)}</span>
          <span data-centang-jam class="text-kecil text-sage-700 font-bold">✓</span>
        </div>
        <p data-teks-info class="text-kecil mt-1.5"></p>
      </label>`;
    }).join('');
}

function segarkan() {
  document.querySelectorAll('[data-dokter]').forEach(function (el) {
    const aktif = Number(el.dataset.dokter) === pilihan.id_jadwal;
    setAktif(el, aktif, K.dokter.aktif, K.dokter.nonaktif);
    setAktif(el.querySelector('[data-centang]'), aktif, K.centang.aktif, K.centang.nonaktif);
  });
  document.querySelectorAll('[data-tanggal]').forEach(function (el) {
    setAktif(el, el.dataset.tanggal === pilihan.tanggal, K.pilihan.aktif, K.pilihan.nonaktif);
  });
  document.querySelectorAll('[data-jam]').forEach(function (el) {
    const aktif = Number(el.dataset.jam) === pilihan.id_slot;
    setAktif(el, aktif, K.pilihan.aktif, K.pilihan.nonaktif);
    el.querySelector('[data-centang-jam]').classList.toggle('hidden', !aktif);
    const info = el.querySelector('[data-teks-info]');
    info.textContent = aktif ? 'Jadwal terpilih' : el.dataset.info;
    setAktif(info, aktif, K.info.aktif, K.info.nonaktif);
  });
  document.getElementById('labelTanggal').textContent = Fmt.tanggalPanjang(pilihan.tanggal) + ' · WIB';
}

async function ganti(muat) {
  try { await muat(); } catch (e) { tampilkanError(e.message); }
  render(); segarkan();
}

document.addEventListener('layout:siap', async function () {
  if (!Pendaftaran.wajib('layanan_id', 'pilihPoli.html')) return;
  const tersimpan = Pendaftaran.ambil();

  try {
    await muatTanggal(tersimpan.layanan_id);
  } catch (e) { tampilkanError(e.message); return; }

  const bisa = tanggals.filter(function (d) { return !d.lewat && d.tersedia; });
  const pilihTersimpan = bisa.find(function (d) { return d.iso === tersimpan.tanggal; });
  pilihan.tanggal = (pilihTersimpan || bisa[0] || tanggals.find(function (d) { return !d.lewat; })).iso;

  await ganti(async function () { await muatDokter(); await muatJam(); });

  document.getElementById('formJadwal').addEventListener('change', function (e) {
    sembunyikanError();
    if (e.target.name === 'tanggal') {
      pilihan.tanggal = e.target.value;
      ganti(async function () { await muatDokter(); await muatJam(); });
    } else if (e.target.name === 'dokter') {
      pilihan.id_jadwal = Number(e.target.value);
      ganti(muatJam);
    } else if (e.target.name === 'jam') {
      pilihan.id_slot = Number(e.target.value);
      segarkan();
    }
  });

  document.getElementById('formJadwal').addEventListener('submit', function (e) {
    e.preventDefault();
    const dokter = dokters.find(function (d) { return d.id_jadwal === pilihan.id_jadwal; });
    const slot = jams.find(function (s) { return s.id_slot === pilihan.id_slot; });
    if (!dokter) { tampilkanError('Pilih dokter terlebih dahulu.'); return; }
    if (!slot) { tampilkanError('Pilih jam kunjungan terlebih dahulu.'); return; }

    Pendaftaran.simpan({
      tanggal: pilihan.tanggal, id_jadwal: dokter.id_jadwal, dokter: dokter.dokter.nama, lokasi: dokter.lokasi,
      id_slot: slot.id_slot, jam: Fmt.jam(slot.mulai) + '–' + Fmt.jam(slot.selesai),
    });
    location.href = 'isiData.html';
  });
});
