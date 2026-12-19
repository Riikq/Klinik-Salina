<?php

namespace App\Providers;

use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Di Railway TLS diakhiri oleh proxy; pastikan tautan yang dibuat Laravel memakai https.
        if ($this->app->environment('production')) {
            URL::forceScheme('https');
        }
    }
}
