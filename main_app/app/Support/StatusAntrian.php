<?php

namespace App\Support;

/** Nilai enum = persis kolom antrian.status_antrian / riwayat_antrian.status di database. */
enum StatusAntrian: string
{
    case Menunggu = 'menunggu';
    case Dipanggil = 'dipanggil';
    case Dilayani = 'dilayani';
    case Selesai = 'selesai';
    case Dilewati = 'dilewati';
    case Dibatalkan = 'dibatalkan';

    public function label(): string
    {
        return match ($this) {
            self::Menunggu, self::Dilewati => 'Menunggu',
            self::Dipanggil => 'Dipanggil',
            self::Dilayani => 'Sedang Diperiksa',
            self::Selesai => 'Selesai',
            self::Dibatalkan => 'Dibatalkan',
        };
    }

    /** Istilah yang dipakai API/tampilan: dilayani = sedang_diperiksa, dilewati = tetap menunggu (ditandai terpisah). */
    public function api(): string
    {
        return match ($this) {
            self::Dilayani => 'sedang_diperiksa',
            self::Dilewati => 'menunggu',
            default => $this->value,
        };
    }

    public static function dariApi(string $nilai): self
    {
        return $nilai === 'sedang_diperiksa' ? self::Dilayani : self::from($nilai);
    }

    /** Nilai database untuk filter dari API. */
    public static function dbDariApi(string $nilai): array
    {
        return match ($nilai) {
            'menunggu' => [self::Menunggu->value, self::Dilewati->value],
            'sedang_diperiksa' => [self::Dilayani->value],
            default => [$nilai],
        };
    }

    public static function nilaiApi(): array
    {
        return ['menunggu', 'dipanggil', 'sedang_diperiksa', 'selesai', 'dibatalkan'];
    }

    /** Status yang masih berjalan (belum selesai/batal). */
    public static function berjalan(): array
    {
        return [self::Menunggu->value, self::Dipanggil->value, self::Dilayani->value, self::Dilewati->value];
    }

    public function bolehKe(): array
    {
        return match ($this) {
            self::Menunggu => [self::Dipanggil, self::Dilewati, self::Dibatalkan],
            self::Dipanggil => [self::Menunggu, self::Dilayani, self::Dilewati, self::Dibatalkan],
            self::Dilewati => [self::Menunggu, self::Dipanggil, self::Dibatalkan],
            self::Dilayani => [self::Selesai, self::Dibatalkan],
            self::Selesai, self::Dibatalkan => [],
        };
    }

    public function final(): bool
    {
        return $this === self::Selesai || $this === self::Dibatalkan;
    }

    public function toArray(): array
    {
        return ['nilai' => $this->api(), 'label' => $this->label()];
    }
}
