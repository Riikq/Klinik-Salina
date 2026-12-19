<?php

namespace App\Exceptions;

use RuntimeException;

/** Pelanggaran aturan bisnis; dirender sebagai JSON {message, kode, data}. */
class BisnisException extends RuntimeException
{
    public function __construct(
        string $message,
        public int $status = 422,
        public ?string $kode = null,
        public array $data = [],
    ) {
        parent::__construct($message);
    }

    public function render($request)
    {
        return response()->json(array_filter([
            'message' => $this->getMessage(),
            'kode' => $this->kode,
            'data' => $this->data ?: null,
        ], fn ($v) => $v !== null), $this->status);
    }
}
