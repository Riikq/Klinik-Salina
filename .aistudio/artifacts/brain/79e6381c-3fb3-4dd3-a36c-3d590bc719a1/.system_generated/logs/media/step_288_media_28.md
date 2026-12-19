# Kontrak API – Modul Pelayanan Medis

Basis URL: `http://127.0.0.1:8000/api`. Semua respons JSON: `{status: "success"|"error", message, data|errors}`.
Kecuali `/health` dan `/auth/login`, kirim header `Authorization: Bearer <token>` dan `Accept: application/json`.
Kode: 401 belum login · 403 tanpa izin modul · 404 tidak ditemukan · 409 konflik jadwal/bed · 422 validasi/aturan bisnis.

## Auth
| Method | Path | Keterangan |
|---|---|---|
| POST | `/auth/login` | `{email, password}` → `data.token`, `data.user{modul[], manager, validasi_operasi}`. Maks. 5 percobaan/menit. Token berlaku 8 jam |
| GET | `/auth/me` | Profil + izin |
| POST | `/auth/logout` | Mencabut token |

## Referensi (baca data kelompok lain)
`GET /referensi/pasien?q=` · `/referensi/practitioner` · `/referensi/obat` · `/referensi/lokasi?jenis=bed|operasi|igd`

## IGD (`akses:igd`) – sistem hanya MENYARANKAN, tenaga kesehatan MENETAPKAN (SRS 4.5)
| Method | Path | Body / catatan |
|---|---|---|
| POST | `/igd/saran-triase` | `{tekanan_darah:"120/80", frekuensi_nadi:0-300, spo2?:0-100, skor_gcs?:3-15, suhu_tubuh?}` → `kategori_saran`, `perlu_penilaian_manual`, `peringatan_kritis` (tidak menyimpan) |
| POST | `/igd` | vital di atas + `id_pasien, keluhan_utama, penentu_klinis` (wajib) + `kategori_triase?` (merah/kuning/hijau/hitam; kosong = ikuti saran) + `alasan_override` (wajib bila berbeda dari saran) + `tindakan_awal?` |
| GET | `/igd?tanggal=&status_lanjut=` | Urut prioritas, memuat vital, saran, override |
| GET | `/igd/{id}` | Detail |
| PATCH | `/igd/{id}/disposisi` | `{status_lanjut: Ditangani IGD\|Rawat Jalan\|Transfer Rawat Inap\|Rujuk Ruang Operasi\|Pulang}` – hanya dari "Ditangani IGD" |

## Rawat jalan (`akses:rawat_jalan`)
`GET /rawat-jalan?tanggal=&status=` · `GET /rawat-jalan/{id_antrian}` · `POST /{id}/panggil` (panggil/panggil ulang) · `POST /{id}/mulai` ·
`POST /{id}/selesai` `{anamnesis_keluhan, diagnosis_kode (ICD-10), diagnosis_nama, tarif, tindakan_medis?, tekanan_darah?, frekuensi_nadi?, suhu_tubuh?, spo2?, resep?:[{id_medication,dosis,frekuensi,jumlah}]}`

## Rawat inap & bed (`akses:rawat_inap`)
| Method | Path | Keterangan |
|---|---|---|
| GET | `/kamar-bed?status=` | Peta bed + BOR + ALOS |
| PATCH | `/kamar-bed/{id_location}/status` | `{status_bed: Kosong\|Pemeliharaan}` (Terisi hanya via admisi; Dibersihkan hanya via pulang/mutasi) |
| GET | `/rawat-inap?aktif=1&status_inap=` · `/rawat-inap/{id}` | Daftar / detail + CPPT |
| POST | `/rawat-inap/admisi` | `{id_location, id_pasien, diagnosis_masuk}` – 409 bila bed tidak Kosong; 422 bila pasien masih dirawat |
| PATCH | `/rawat-inap/{id}/rencana-pulang` · `/pulang` (`{konfirmasi:true}`) · `/mutasi` (`{id_location_tujuan}`) | |
| GET/POST | `/rawat-inap/{id}/cppt` | SOAP `{subjektif, objektif, asesmen, perencanaan, instruksi?}`; penulis dari akun login; append-only |

## Ruang operasi (`akses:ruang_operasi`; ubah status & checklist butuh izin validasi)
`GET /ruang-operasi?tanggal=&status_operasi=` · `GET /cek-bentrok?id_location&waktu_mulai&waktu_selesai&dokter_bedah` · `POST /` `{id_pasien, id_location, waktu_mulai, waktu_selesai, jenis_operasi, dokter_bedah, dokter_anestesi?}` (409 bila bentrok ruang/dokter) ·
`PATCH /{id}` (jadwal ulang, hanya Terjadwal) · `PATCH /{id}/checklist {verified}` · `PATCH /{id}/status {status_operasi: Berlangsung|Pasca Operasi - RR|Selesai|Dibatalkan, laporan_operasi?, alasan?}`
Alur: Terjadwal → Berlangsung (wajib checklist) → Pasca Operasi - RR → Selesai (wajib laporan). Terjadwal → Dibatalkan (wajib alasan, soft-cancel).

## Manager (`akses:manager`)
`GET /hak-akses` · `PUT /hak-akses/{id_users_pegawai} {izin:{igd,rawat_jalan,rawat_inap,ruang_operasi,validasi_operasi}}` · `GET /audit-log?aktivitas=&limit=`

## Integrasi Kelompok 8
`GET /pelayanan-medis/riwayat/{nomor_rekam_medis}` → kunjungan, diagnosis, IGD, rawat inap, CPPT.

> Tidak ada endpoint DELETE: riwayat tidak boleh dihapus (FR-AUD-03). Pembatalan memakai status.
