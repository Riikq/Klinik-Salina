// js/pasien/dashboard.js -> pasien/dashboard.html
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const teks = function (id, v) { const e = $(id); if (e) e.textContent = v; };

  function statusAntrian(p) { return p.antrian ? p.antrian.status_antrian.nilai : 'menunggu'; }

  function catatan(p, nilai) {
    const sudahCheckin = p.status_pendaftaran.nilai === 'tervalidasi';
    if (nilai === 'sedang_diperiksa') return ['Anda sedang diperiksa', 'Silakan ikuti arahan dokter atau petugas.'];
    if (nilai === 'dipanggil') return ['Nomor Anda dipanggil', 'Segera menuju ' + p.lokasi + '.'];
    if (!sudahCheckin) return ['Belum check-in', 'Tunjukkan e-ticket ke petugas di resepsionis agar antrian Anda diproses.'];
    return ['Anda sudah check-in', 'Mohon menunggu di area tunggu. Layar ini diperbarui otomatis.'];
  }

  function isiAktif(d) {
    const p = d.aktif;
    $('kosongAktif').classList.toggle('hidden', !!p);
    $('isiAktif').classList.toggle('hidden', !p);
    $('isiAktif').classList.toggle('contents', !!p);
    $('catatanAktif').classList.toggle('hidden', !p);
    if (!p) return;

    const st = statusAntrian(p);
    $('aktifBadge').innerHTML = Ui.badge(st, p.antrian && p.antrian.status_antrian.label);

    const valid = p.status_pendaftaran.nilai === 'tervalidasi';
    $('aktifKartu').innerHTML = '<div id="_k" data-komponen="kartuAntrian" data-nomor="' + esc(p.antrian ? p.antrian.kode_antrian : '-') +
      '" data-poli="' + esc(p.layanan.nama) + '" data-kode="' + esc(p.kode_pendaftaran) +
      '" data-valid="' + (valid ? '1' : '0') + '" data-checkin="' + esc(p.waktu_checkin ? Fmt.waktuWib(p.waktu_checkin) : '') + '"></div>';
    Layout.muatKomponen($('aktifKartu'));

    teks('aktifDokter', p.dokter.nama);
    teks('aktifLayanan', p.layanan.nama);
    teks('aktifTanggal', Fmt.tanggal(p.tanggal_kunjungan));
    teks('aktifJam', Fmt.rentang(p.jam_kunjungan) + ' WIB');
    teks('aktifLokasi', 'Lokasi: ' + p.lokasi);
    $('aktifDetail').href = 'detail.html?kode=' + encodeURIComponent(p.kode_pendaftaran);

    const pos = d.posisi || {};
    teks('posDipanggil', (pos.sedang_dipanggil && pos.sedang_dipanggil.length) ? pos.sedang_dipanggil.join(', ')
      : ((pos.sedang_diperiksa && pos.sedang_diperiksa.length) ? pos.sedang_diperiksa.join(', ') + ' (diperiksa)' : '-'));
    teks('posSebelum', (pos.sebelum_anda != null ? pos.sebelum_anda : '-') + ' antrian');

    const urutan = pos.urutan || [];
    const grid = $('posUrutan');
    grid.style.gridTemplateColumns = 'repeat(' + Math.max(urutan.length, 1) + ', minmax(0, 1fr))';
    grid.innerHTML = urutan.map(function (kode) {
      const saya = p.antrian && kode === p.antrian.kode_antrian;
      return '<div class="pt-3"><span class="' + (saya ? 'font-bold text-ink' : 'text-muted') + '">' + esc(kode) +
        '</span>' + (saya ? '<p class="text-kecil text-sage-700 font-semibold">Anda</p>' : '') + '</div>';
    }).join('');

    const c = catatan(p, st);
    $('catatanJudul').textContent = c[0];
    $('catatanIsi').textContent = c[1];
  }

  function isiProfil(pas) {
    teks('profInisial', Fmt.inisial(pas.nama_lengkap));
    teks('profNama', pas.nama_lengkap);
    teks('profJkUsia', Fmt.jenisKelamin(pas.jenis_kelamin) + ' · ' + pas.usia + ' tahun');
    teks('profRm', pas.nomor_rekam_medis);
    teks('profBpjs', pas.punya_bpjs ? pas.bpjs_samar : 'Tidak terdaftar');
    const chip = $('profChipBpjs');
    chip.textContent = pas.punya_bpjs ? 'Terdaftar' : 'Umum';
    chip.className = 'px-2 py-0.5 text-kecil font-medium rounded border ' +
      (pas.punya_bpjs ? 'bg-sage-100 text-sage-700 border-sage-200' : 'bg-white text-muted border-line');
    const depan = String(pas.nama_lengkap || '').split(/\s+/)[0];
    teks('sapaan', 'Selamat datang, ' + depan);
    Sesi.perbaruiProfil('pasien', pas);
  }

  function isiRingkasan(r) {
    teks('ringSelesai', r.selesai + ' kali');
    teks('ringTerakhir', r.terakhir_berkunjung ? Fmt.tanggalSingkat(r.terakhir_berkunjung) : '-');
    teks('ringBatal', r.dibatalkan);
  }

  function isiTabel(daftar) {
    const tb = $('tabelSebelumnya');
    if (!daftar.length) {
      tb.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-muted">Belum ada kunjungan sebelumnya.</td></tr>';
      return;
    }
    tb.innerHTML = daftar.map(function (p) {
      const st = statusAntrian(p);
      return '<tr><td class="py-3"><p class="font-semibold text-ink">' + esc(Fmt.tanggalSingkat(p.tanggal_kunjungan)) + '</p><p class="text-muted">' +
        esc(p.antrian ? p.antrian.kode_antrian : '-') + '</p></td>' +
        '<td class="py-3"><p class="font-medium text-ink">' + esc(p.layanan.nama) + '</p><p class="text-muted">' + esc(p.dokter.nama) + '</p></td>' +
        '<td class="py-3 text-ink">' + esc(Fmt.rentang(p.jam_kunjungan)) + '</td>' +
        '<td class="py-3">' + Ui.badge(st, p.antrian && p.antrian.status_antrian.label) + '</td>' +
        '<td class="py-3 text-right"><a class="text-sage-700 font-medium hover:underline" href="detail.html?kode=' +
        encodeURIComponent(p.kode_pendaftaran) + '">Detail</a></td></tr>';
    }).join('');
  }

  let sedangMuat = false;
  async function muat(diam) {
    if (sedangMuat) return;
    sedangMuat = true;
    try {
      const d = (await Api.get('/pasien/beranda', null, { peran: 'pasien', diam: diam })).data;
      isiProfil(d.pasien);
      isiAktif(d);
      isiRingkasan(d.ringkasan);
      isiTabel(d.sebelumnya);
      Layout.perbaruiWaktu();
    } catch (e) {
      if (!diam) Ui.galat(e);
    } finally { sedangMuat = false; }
  }

  document.addEventListener('layout:siap', function () {
    muat(false);
    setInterval(function () { if (!document.hidden) muat(true); }, 15000);
  });
})();
