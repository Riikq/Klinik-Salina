<?php

namespace App\Http\Controllers\Resepsionis;

use App\Exceptions\BisnisException;
use App\Http\Controllers\Controller;
use App\Http\Resources\AntrianResource;
use App\Models\Antrian;
use App\Models\HealthcareService;
use App\Services\AntrianService;
use App\Support\StatusAntrian;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AntrianController extends Controller
{
    public function __construct(private AntrianService $service)
    {
    }

    /** Tabel "Antrian hari ini" dengan pencarian & filter. */
    public function index(Request $request)
    {
        $d = $request->validate([
            'tanggal' => ['nullable', 'date_format:Y-m-d'],
            'id_layanan' => ['nullable', 'integer'],
            'status' => ['nullable', Rule::in(StatusAntrian::nilaiApi())],
            'q' => ['nullable', 'string', 'max:100'],
            'urut' => ['nullable', Rule::in(['nomor', 'prioritas'])],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $query = Antrian::with(Antrian::RELASI)
            ->where('antrian.tanggal_antrian', $d['tanggal'] ?? now()->toDateString())
            ->when($d['id_layanan'] ?? null, fn ($q, $v) => $q->whereHas('jadwal', fn ($j) => $j->where('id_healthcare_service', $v)))
            ->when($d['status'] ?? null, fn ($q, $v) => $q->whereIn('antrian.status_antrian', StatusAntrian::dbDariApi($v)))
            ->when($d['q'] ?? null, function ($q, $v) {
                $like = '%'.addcslashes($v, '%_\\').'%';
                $q->where(function ($cari) use ($v, $like) {
                    $cari->where('antrian.kode_antrian', $v)
                        ->orWhereHas('pendaftaran', function ($p) use ($v, $like) {
                            $p->where(function ($w) use ($v, $like) {
                                $w->where('kode_pendaftaran', 'like', $like)
                                    ->orWhereHas('pasien', fn ($s) => $s->where(function ($x) use ($v, $like) {
                                        $x->where('nama_lengkap', 'like', $like)
                                            ->orWhere('nomor_rekam_medis', $v)
                                            ->orWhere('nik', $v);
                                    }));
                            });
                        });
                });
            })
            ->join('schedule', 'schedule.id_jadwal', '=', 'antrian.id_jadwal')
            ->select('antrian.*');

        if (($d['urut'] ?? 'nomor') === 'prioritas') {
            $query->orderByRaw("case antrian.status_antrian when 'dilayani' then 1 when 'dipanggil' then 2 when 'menunggu' then 3 when 'dilewati' then 3 when 'selesai' then 4 else 5 end");
        }
        $query->orderBy('schedule.id_healthcare_service')->orderBy('antrian.nomor_urut');

        return AntrianResource::collection($query->paginate($d['per_page'] ?? 20)->withQueryString());
    }

    /** Panel "Kelola antrian terpilih". */
    public function show(Antrian $antrian)
    {
        return new AntrianResource($antrian->load(Antrian::RELASI));
    }

    public function panggil(Request $request, Antrian $antrian)
    {
        return (new AntrianResource($this->service->ubahStatus($antrian, StatusAntrian::Dipanggil, $request->user())))
            ->additional(['message' => "Antrian {$antrian->kode_antrian} dipanggil."]);
    }

    public function panggilUlang(Request $request, Antrian $antrian)
    {
        return (new AntrianResource($this->service->panggilUlang($antrian, $request->user())))
            ->additional(['message' => "Antrian {$antrian->kode_antrian} dipanggil ulang."]);
    }

    public function lewati(Request $request, Antrian $antrian)
    {
        return (new AntrianResource($this->service->lewati($antrian, $request->user())))
            ->additional(['message' => 'Giliran ditunda dan akan dipanggil setelah antrian lain.']);
    }

    public function ubahStatus(Request $request, Antrian $antrian)
    {
        $d = $request->validate([
            'status' => ['required', Rule::in(StatusAntrian::nilaiApi())],
            'konfirmasi' => ['nullable', 'boolean'],
            'alasan' => ['nullable', 'string', 'max:255'],
        ]);

        return new AntrianResource($this->service->ubahStatus(
            $antrian,
            StatusAntrian::dariApi($d['status']),
            $request->user(),
            (bool) ($d['konfirmasi'] ?? false),
            $d['alasan'] ?? null,
        ));
    }

    /** Panggil nomor berikutnya (sudah check-in) pada satu poli. */
    public function panggilBerikutnya(Request $request, HealthcareService $layanan)
    {
        $d = $request->validate(['tanggal' => ['nullable', 'date_format:Y-m-d']]);
        $antrian = $this->service->berikutnya($layanan->id_healthcare_service, $d['tanggal'] ?? now()->toDateString());

        if (! $antrian) {
            throw new BisnisException('Tidak ada antrian menunggu yang sudah check-in pada poli ini.', 404, 'ANTRIAN_KOSONG');
        }

        return new AntrianResource($this->service->ubahStatus($antrian, StatusAntrian::Dipanggil, $request->user()));
    }
}
