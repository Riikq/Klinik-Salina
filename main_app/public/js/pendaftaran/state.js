// js/pendaftaran/state.js
// Data bersama untuk 5 halaman pendaftaran, disimpan di sessionStorage (hilang saat tab ditutup).
// Dimuat SETELAH js/api.js dan SEBELUM js halaman.
//
// Kunci yang disimpan: layanan_id, layanan, jenis_pasien ('Pasien baru' | 'Pasien Lama'),
// tanggal (YYYY-MM-DD), id_jadwal, dokter, lokasi, id_slot, jam ('09.00–09.30'),
// nama_lengkap, tanggal_lahir (YYYY-MM-DD), jenis_kelamin, whatsapp, email, alamat, keluhan, nomor_rm.

const KUNCI_DATA = 'salina_pendaftaran';
const KUNCI_TIKET = 'salina_tiket';

const Pendaftaran = {
  ambil() {
    try { return JSON.parse(sessionStorage.getItem(KUNCI_DATA)) || {}; } catch (e) { return {}; }
  },
  simpan(sebagian) {
    sessionStorage.setItem(KUNCI_DATA, JSON.stringify(Object.assign(this.ambil(), sebagian)));
  },
  hapus() { sessionStorage.removeItem(KUNCI_DATA); },

  tiket() {
    try { return JSON.parse(sessionStorage.getItem(KUNCI_TIKET)); } catch (e) { return null; }
  },
  simpanTiket(t) { sessionStorage.setItem(KUNCI_TIKET, JSON.stringify(t)); },
  hapusTiket() { sessionStorage.removeItem(KUNCI_TIKET); },

  // Penjaga urutan langkah: kalau data langkah sebelumnya belum ada, kembalikan ke halaman itu
  wajib(kunci, halamanTujuan) {
    if (!this.ambil()[kunci]) { location.replace(halamanTujuan); return false; }
    return true;
  },
};

function tampilkanError(pesan, tautan) {
  const el = document.getElementById('pesanError');
  if (!el) return;
  el.textContent = pesan;
  if (tautan) {
    const a = document.createElement('a');
    a.href = tautan.href; a.textContent = tautan.teks; a.className = 'underline font-medium ml-2';
    el.appendChild(a);
  }
  el.classList.remove('hidden');
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function sembunyikanError() {
  document.getElementById('pesanError')?.classList.add('hidden');
}

// Huruf pertama nama pasien di pojok kanan atas navbar (default "U")
function perbaruiAvatar(nama) {
  const el = document.getElementById('avatarInisial');
  if (!el) return;
  const bersih = (nama || '').trim();
  el.textContent = bersih ? bersih.charAt(0).toUpperCase() : 'U';
}

// "1997-05-14" -> "14 Mei 1997"
function formatTanggalLahir(nilai) { return Fmt.tgl(nilai) ? Fmt.tanggal(nilai) : (nilai || '-'); }

document.addEventListener('layout:siap', function () {
  perbaruiAvatar(Pendaftaran.ambil().nama_lengkap);
});
