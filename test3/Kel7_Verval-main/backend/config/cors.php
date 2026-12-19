<?php

return [
    'paths' => ['api/*'],
    'allowed_methods' => ['*'],
    // Atur CORS_ORIGINS di .env (pisahkan koma) sesuai alamat frontend, mis. http://localhost:8080
    'allowed_origins' => array_values(array_filter(array_map('trim', explode(',', env('CORS_ORIGINS', 'http://localhost:8080,http://127.0.0.1:8080,http://localhost:5173,http://localhost:3000'))))),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => false,
];
