<?php

namespace Tests\Feature\Api;

use Tests\TestCase;

class HealthCheckTest extends TestCase
{
    public function test_api_health_endpoint_is_public_and_returns_healthy_status(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message', 'Service is healthy')
            ->assertJsonPath('data.status', 'ok')
            ->assertJsonPath('data.database', 'connected');
    }
}
