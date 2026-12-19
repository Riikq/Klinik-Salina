<?php

namespace App\Support;

/** Nilai enum = persis kolom pendaftaran.status_pendaftaran: menunggu, terdaftar, dibatalkan, selesai. */
enum StatusPendaftaran: string
{
    /** Baru mendaftar, belum divalidasi petugas di klinik. */
    case BelumValidasi = 'menunggu';
    /** Sudah divalidasi petugas (check-in). */
    case Tervalidasi = 'terdaftar';
    case Selesai = 'selesai';
    case Dibatalkan = 'dibatalkan';

    public function label(): string
    {
        return match ($this) {
            self::BelumValidasi => 'Terdaftar',
            self::Tervalidasi => 'Tervalidasi',
            self::Selesai => 'Selesai',
            self::Dibatalkan => 'Dibatalkan',
        };
    }

    /** Istilah API/tampilan. */
    public function api(): string
    {
        return match ($this) {
            self::BelumValidasi => 'terdaftar',
            self::Tervalidasi => 'tervalidasi',
            default => $this->value,
        };
    }

    public function toArray(): array
    {
        return ['nilai' => $this->api(), 'label' => $this->label()];
    }
}
