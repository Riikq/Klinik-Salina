<?php

namespace Tests\Feature;

use Tests\TestCase;

class ExampleTest extends TestCase
{
    public function test_health_endpoint_dapat_diakses_tanpa_login(): void
    {
        $this->getJson('/api/health')->assertOk()->assertJsonPath('status', 'success');
    }

    public function test_root_mengarah_ke_konsol(): void
    {
        $this->get('/')->assertRedirect('/konsol/index.html');
    }
}
