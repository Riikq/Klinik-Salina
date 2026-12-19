<?php

use Illuminate\Support\Facades\Route;

// Frontend statis berada di folder public/ (pendaftaran/, pasien/, resepsionis/ ...).
// Halaman utama langsung membuka langkah pertama pendaftaran pasien.
Route::redirect('/', '/pendaftaran/pilihPoli.html');
