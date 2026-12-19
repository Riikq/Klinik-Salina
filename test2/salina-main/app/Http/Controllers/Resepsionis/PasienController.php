<?php

namespace App\Http\Controllers\Resepsionis;

use App\Exceptions\BisnisException;
use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\Task;
use App\Services\PasienService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PasienController extends Controller
{
    public function __construct(private PasienService $service, private \App\Services\NomorService $nomor)
    {
    }

    /** "Data pasien": pencarian nama (sebagian) atau NIK / no. RM (persis). NIK & BPJS disamarkan. */
    public function index(Request $request)
    {
        $d = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'jenis_kelamin' => ['nullable', Rule::in(['laki-laki', 'perempuan'])],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $hasil = Patient::query()
            ->when($d['q'] ?? null, fn ($q, $v) => $q->where(fn ($w) => $w
                ->where('nama_lengkap', 'like', '%'.addcslashes($v, '%_\\').'%')
                ->orWhere('nomor_rekam_medis', $v)
                ->orWhere('nik', $v)))
            ->when($d['jenis_kelamin'] ?? null, fn ($q, $v) => $q->where('jenis_kelamin', $v === 'laki-laki' ? 'male' : 'female'))
            ->orderBy('nama_lengkap')
            ->paginate($d['per_page'] ?? 20)->withQueryString();

        $hasil->getCollection()->transform(fn (Patient $p) => $this->ringkas($p));

        return response()->json($hasil);
    }

    public function show(Patient $pasien)
    {
        $riwayat = $pasien->pendaftaran()
            ->with(['jadwal.healthcareService', 'jadwal.practitioner', 'antrian', 'appointment'])
            ->orderByDesc('tanggal_kunjungan')->orderByDesc('id_pendaftaran')->limit(20)->get()
            ->map(fn ($p) => [
                'kode_pendaftaran' => $p->kode_pendaftaran,
                'tanggal_kunjungan' => $p->tanggal_kunjungan,
                'layanan' => $p->jadwal->healthcareService->nama_layanan,
                'dokter' => $p->jadwal->practitioner->nama_lengkap,
                'kode_antrian' => $p->antrian?->kode_antrian,
                'jam_kunjungan' => [
                    'mulai' => $p->appointment?->waktu_mulai?->format('H:i'),
                    'selesai' => $p->appointment?->waktu_selesai?->format('H:i'),
                ],
                'status_pendaftaran' => $p->status_pendaftaran->toArray(),
                'status_antrian' => $p->antrian?->status_antrian->toArray(),
            ]);

        $perubahan = Task::where('id_pasien', $pasien->id_pasien)->where('nama_tugas', Task::PERUBAHAN_DATA)
            ->where('status', 'requested')->orderBy('created_at')->get()
            ->map(fn ($t) => ['id_permintaan' => $t->id_task, 'pesan' => $t->deskripsi, 'created_at' => $t->created_at])->values();

        return response()->json(['data' => $this->ringkas($pasien) + [
            'email' => $pasien->email,
            'alamat' => $pasien->alamat,
            'golongan_darah' => $pasien->golongan_darah,
            'riwayat_kunjungan' => $riwayat,
            'permintaan_perubahan' => $perubahan,
        ]]);
    }

    /** "Tambah data pasien". */
    public function store(Request $request)
    {
        $d = $request->merge($this->normalisasi($request->only('nomor_telepon')))->validate($this->aturan());

        $pasien = $this->nomor->serial(fn () => DB::transaction(fn () => $this->service->buat($d)));

        return response()->json(['message' => 'Data pasien ditambahkan.', 'data' => $this->show($pasien)->getData(true)['data']], 201);
    }

    /** "Ubah data": kolom NIK/BPJS yang dikosongkan berarti tidak diubah. */
    public function update(Request $request, Patient $pasien)
    {
        $d = $request->merge($this->normalisasi($request->only('nomor_telepon')))->validate($this->aturan($pasien));
        $d = array_filter($d, fn ($v) => $v !== null && $v !== '');

        $pasien = $this->service->ubah($pasien, $d);

        return response()->json(['message' => 'Data pasien diperbarui.', 'data' => $this->show($pasien)->getData(true)['data']]);
    }

    /** Tandai pengajuan perubahan data dari pasien sudah ditindaklanjuti. */
    public function selesaikanPermintaan(Request $request, Task $permintaan)
    {
        abort_unless($permintaan->nama_tugas === Task::PERUBAHAN_DATA, 404);
        if ($permintaan->status === 'completed') {
            throw new BisnisException('Pengajuan ini sudah ditandai selesai.', 409, 'SUDAH_SELESAI');
        }

        $permintaan->update([
            'status' => 'completed',
            'id_practitioner' => $request->user()->id_practitioner,
            'tanggal_selesai' => now(),
        ]);

        return response()->json(['message' => 'Pengajuan ditandai selesai.']);
    }

    private function aturan(?Patient $p = null): array
    {
        $baru = $p === null;

        return [
            'nama_lengkap' => [$baru ? 'required' : 'sometimes', 'string', 'max:200'],
            'jenis_kelamin' => [$baru ? 'required' : 'sometimes', Rule::in(['laki-laki', 'perempuan'])],
            'tanggal_lahir' => [$baru ? 'required' : 'sometimes', 'date_format:Y-m-d', 'before:today'],
            'nomor_telepon' => [$baru ? 'required' : 'sometimes', 'regex:/^08[0-9]{8,12}$/'],
            'email' => ['nullable', 'email', 'max:100'],
            'alamat' => ['nullable', 'string', 'max:500'],
            'nik' => ['nullable', 'digits:16', Rule::unique('patient', 'nik')->ignore($p?->id_pasien, 'id_pasien')],
            'nomor_bpjs' => ['nullable', 'digits:13'],
        ];
    }

    private function normalisasi(array $d): array
    {
        if (isset($d['nomor_telepon']) && is_string($d['nomor_telepon'])) {
            $telp = preg_replace('/[\s\-\.\(\)]/', '', $d['nomor_telepon']);
            $d['nomor_telepon'] = preg_replace('/^(\+62|62)/', '0', $telp);
        }

        return $d;
    }

    private function ringkas(Patient $p): array
    {
        return [
            'id_pasien' => $p->id_pasien,
            'nomor_rekam_medis' => $p->nomor_rekam_medis,
            'nama_lengkap' => $p->nama_lengkap,
            'jenis_kelamin' => $p->jenis_kelamin,
            'tanggal_lahir' => $p->tanggal_lahir,
            'usia' => $p->usia,
            'nomor_telepon' => $p->nomor_telepon,
            'nik_samar' => $p->nik_samar,
            'bpjs_samar' => $p->bpjs_samar,
            'punya_bpjs' => (bool) $p->nomor_bpjs,
            'status' => $p->status === 'active' ? 'aktif' : 'nonaktif',
        ];
    }
}
