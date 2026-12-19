<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DaftarRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** Normalisasi nomor WhatsApp: hapus spasi/strip, ubah +62/62 menjadi 0. */
    protected function prepareForValidation(): void
    {
        $pasien = $this->input('pasien');
        if (is_array($pasien) && isset($pasien['nomor_telepon']) && is_string($pasien['nomor_telepon'])) {
            $telp = preg_replace('/[\s\-\.\(\)]/', '', $pasien['nomor_telepon']);
            $telp = preg_replace('/^(\+62|62)/', '0', $telp);
            $pasien['nomor_telepon'] = $telp;
            $this->merge(['pasien' => $pasien]);
        }
    }

    public function rules(): array
    {
        return [
            'id_slot' => ['required', 'integer'],
            'jenis_pendaftaran' => ['required', Rule::in(['pasien_baru', 'pasien_lama'])],
            'persetujuan' => ['accepted'],
            'keluhan' => ['nullable', 'string', 'max:500'],
            'pasien' => ['required', 'array'],
            'pasien.tanggal_lahir' => ['required', 'date_format:Y-m-d', 'before:today'],
            'pasien.nomor_rekam_medis' => ['required_if:jenis_pendaftaran,pasien_lama', 'nullable', 'string', 'max:50'],
            'pasien.nama_lengkap' => ['required_if:jenis_pendaftaran,pasien_baru', 'nullable', 'string', 'max:200'],
            'pasien.jenis_kelamin' => ['required_if:jenis_pendaftaran,pasien_baru', 'nullable', Rule::in(['laki-laki', 'perempuan'])],
            'pasien.nomor_telepon' => ['required_if:jenis_pendaftaran,pasien_baru', 'nullable', 'regex:/^08[0-9]{8,12}$/'],
            'pasien.email' => ['nullable', 'email', 'max:100'],
            'pasien.alamat' => ['required_if:jenis_pendaftaran,pasien_baru', 'nullable', 'string', 'max:500'],
            'pasien.nik' => ['nullable', 'digits:16'],
            'pasien.nomor_bpjs' => ['nullable', 'digits:13'],
        ];
    }

    public function messages(): array
    {
        return [
            'persetujuan.accepted' => 'Anda harus menyatakan data yang diisi benar dan menyetujui penggunaan data.',
            'pasien.nomor_telepon.regex' => 'Format nomor WhatsApp tidak sesuai (contoh: 0812 3456 7890).',
            'pasien.tanggal_lahir.before' => 'Tanggal lahir harus sebelum hari ini.',
        ];
    }
}
