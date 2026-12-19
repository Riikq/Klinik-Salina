// js/resepsionis/umum.js -> pembantu bersama halaman resepsionis
// Gaya tombol: 'utama' (hijau penuh) atau 'garis' (putih bergaris); nonaktif = redup
const GAYA_TOMBOL = {
  utama: ['bg-sage-700', 'text-white', 'border-sage-700', 'hover:bg-sage-800'],
  garis: ['bg-white', 'text-sage-700', 'border-line', 'hover:bg-sage-50'],
  mati: ['bg-white', 'text-muted', 'border-line', 'cursor-not-allowed', 'opacity-60'],
};

function aturTombol(btn, aktif, jenis) {
  if (!btn) return;
  btn.disabled = !aktif;
  setAktif(btn, aktif, GAYA_TOMBOL[jenis], GAYA_TOMBOL.mati);
}

// Isi markup yang dibuat JS lalu pasang komponennya (badge, ikon)
function isiHtml(el, html) {
  el.innerHTML = html;
  return Layout.muatKomponen(el);
}

// Tunda pemanggilan fungsi (untuk kotak pencarian)
function tunda(fn, ms) {
  let t;
  return function () { const a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(null, a); }, ms); };
}
