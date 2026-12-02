<?php

namespace Tests\Feature\Security;

use App\Models\User;
use Illuminate\Cache\RateLimiter as CacheRateLimiter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class RateLimitingTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_is_limited_per_ip_and_email_with_json_429(): void
    {
        $limit = config('rate_limits.login');

        for ($i = 0; $i < $limit; $i++) {
            $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'x'])->assertStatus(401);
        }

        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'x'])
            ->assertStatus(429)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Too many requests')
            ->assertHeader('Retry-After');
    }

    public function test_login_limit_is_not_bypassed_by_email_case(): void
    {
        $limit = config('rate_limits.login');

        for ($i = 0; $i < $limit; $i++) {
            $this->postJson('/api/v1/auth/login', ['email' => 'Case@Example.com', 'password' => 'x']);
        }

        $this->postJson('/api/v1/auth/login', ['email' => 'case@example.com', 'password' => 'x'])->assertStatus(429);
    }

    public function test_login_per_ip_cap_stops_email_spraying(): void
    {
        $cap = config('rate_limits.login_per_ip');

        for ($i = 0; $i < $cap; $i++) {
            $this->postJson('/api/v1/auth/login', ['email' => "user{$i}@example.com", 'password' => 'x'])->assertStatus(401);
        }

        $this->postJson('/api/v1/auth/login', ['email' => 'another@example.com', 'password' => 'x'])->assertStatus(429);
    }

    public function test_legitimate_login_works_within_limit(): void
    {
        $user = User::factory()->create(['password' => 'secret-pass-1']);

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'wrong'])->assertStatus(401);
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'secret-pass-1'])->assertOk();
    }

    public function test_password_reset_endpoints_are_limited(): void
    {
        $limit = config('rate_limits.password_reset');

        for ($i = 0; $i < $limit; $i++) {
            $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.com']);
        }

        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.com'])
            ->assertStatus(429)->assertJsonPath('success', false);
    }

    public function test_authenticated_api_limit_returns_429_and_allows_requests_below_it(): void
    {
        config(['rate_limits.api' => 5]);
        $this->actingAs(User::factory()->create(), 'sanctum');

        for ($i = 0; $i < 5; $i++) {
            $this->getJson('/api/v1/auth/me')->assertOk();
        }

        $this->getJson('/api/v1/auth/me')->assertStatus(429)->assertJsonPath('success', false);
    }

    public function test_authenticated_limits_are_keyed_per_user(): void
    {
        config(['rate_limits.api' => 3]);
        $a = User::factory()->create();
        $b = User::factory()->create();

        $this->actingAs($a, 'sanctum');
        for ($i = 0; $i < 3; $i++) {
            $this->getJson('/api/v1/auth/me')->assertOk();
        }
        $this->getJson('/api/v1/auth/me')->assertStatus(429);

        $this->actingAs($b, 'sanctum');
        $this->getJson('/api/v1/auth/me')->assertOk();
    }

    public function test_unauthenticated_admin_request_still_returns_401(): void
    {
        $this->getJson('/api/v1/items')->assertStatus(401);
    }

    public function test_upload_endpoints_are_limited(): void
    {
        config(['rate_limits.uploads' => 2]);
        $this->actingAs(User::factory()->create(), 'sanctum');

        for ($i = 0; $i < 2; $i++) {
            $this->postJson('/api/v1/items', [])->assertStatus(422);
        }

        $this->postJson('/api/v1/items', [])->assertStatus(429);
    }

    public function test_heavy_endpoints_are_limited(): void
    {
        config(['rate_limits.heavy' => 2]);
        $this->actingAs(User::factory()->create(), 'sanctum');

        $this->getJson('/api/v1/dashboard')->assertOk();
        $this->getJson('/api/v1/dashboard')->assertOk();
        $this->getJson('/api/v1/dashboard')->assertStatus(429);
    }

    public function test_global_limit_applies_to_anonymous_traffic(): void
    {
        config(['rate_limits.global' => 3]);

        for ($i = 0; $i < 3; $i++) {
            $this->getJson('/api/v1/public/branding');
        }

        $this->getJson('/api/v1/public/branding')->assertStatus(429);
    }

    public function test_list_endpoints_reject_oversized_pages_and_deep_offsets(): void
    {
        $this->actingAs(User::factory()->create(), 'sanctum');

        $this->getJson('/api/v1/items?per_page=101')->assertStatus(422);
        $this->getJson('/api/v1/items?page=10001')->assertStatus(422);
        $this->getJson('/api/v1/tables?per_page=1000000')->assertStatus(422);
        $this->getJson('/api/v1/categories?search='.str_repeat('a', 101))->assertStatus(422);
    }

    public function test_oversized_and_non_image_uploads_are_rejected(): void
    {
        $this->actingAs(User::factory()->create(), 'sanctum');

        $this->postJson('/api/v1/items', [
            'name' => 'x', 'price' => 1, 'category_id' => 1,
            'image' => UploadedFile::fake()->create('big.jpg', 5000, 'image/jpeg'),
        ])->assertStatus(422)->assertJsonValidationErrors('image');

        $this->postJson('/api/v1/items', [
            'name' => 'x', 'price' => 1, 'category_id' => 1,
            'image' => UploadedFile::fake()->create('evil.php', 10, 'application/x-php'),
        ])->assertStatus(422)->assertJsonValidationErrors('image');
    }

    public function test_redis_backed_limiter_is_shared_across_instances(): void
    {
        if (! extension_loaded('redis') || ! env('RUN_REDIS_TESTS')) {
            $this->markTestSkipped('Set RUN_REDIS_TESTS=1 with a reachable Redis (and phpredis) to run.');
        }

        config(['cache.limiter' => 'redis']);
        $this->app->forgetInstance(CacheRateLimiter::class);
        $key = 'redis-shared-'.uniqid();
        RateLimiter::hit($key, 60);

        // Fresh limiter instance = another app instance on the same Redis.
        $this->app->forgetInstance(CacheRateLimiter::class);
        RateLimiter::clearResolvedInstances();
        $this->assertSame(1, $this->app->make(CacheRateLimiter::class)->attempts($key));
        RateLimiter::clear($key);
    }
}
