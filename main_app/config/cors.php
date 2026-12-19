<?php

/*
 | CORS hanya dipakai bila frontend dilayani dari alamat berbeda dari API
 | (mis. Live Server di http://127.0.0.1:5500 saat pengembangan). Pada deployment Railway
 | frontend dan API satu alamat, sehingga CORS tidak terpakai.
 | Autentikasi memakai header Authorization (bukan cookie), jadi supports_credentials = false.
 | Batasi asal dengan CORS_ALLOWED_ORIGINS="https://salina.up.railway.app,https://domain-anda.com"
 */
return [
    'paths' => ['api/*'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_filter(array_map('trim', explode(',', env('CORS_ALLOWED_ORIGINS', '*')))),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => false,
];
