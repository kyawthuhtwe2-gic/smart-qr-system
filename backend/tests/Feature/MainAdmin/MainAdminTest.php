<?php

namespace Tests\Feature\MainAdmin;

use App\Models\Shop;
use App\Models\User;
use Database\Seeders\MainAdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MainAdminTest extends TestCase
{
    use RefreshDatabase;

    private function mainAdmin(): User
    {
        $user = User::factory()->create(['password' => 'main-secret-1']);
        $user->forceFill(['role' => User::ROLE_MAIN_ADMIN])->save();

        return $user;
    }

    private function token(User $user): string
    {
        return $this->postJson('/api/v1/main-admin/auth/login', ['email' => $user->email, 'password' => 'main-secret-1'])
            ->assertOk()
            ->json('data.token');
    }

    public function test_seeder_creates_main_admin_from_env_config(): void
    {
        config(['main_admin.email' => 'owner@example.com', 'main_admin.password' => 'seed-pass-1']);

        $this->seed(MainAdminSeeder::class);
        $this->seed(MainAdminSeeder::class);

        $this->assertSame(1, User::where('email', 'owner@example.com')->count());
        $user = User::where('email', 'owner@example.com')->first();
        $this->assertSame(User::ROLE_MAIN_ADMIN, $user->role);
        $this->assertNotSame('seed-pass-1', $user->password);
    }

    public function test_seeder_skips_without_password(): void
    {
        config(['main_admin.email' => 'owner@example.com', 'main_admin.password' => null]);

        $this->seed(MainAdminSeeder::class);

        $this->assertSame(0, User::where('email', 'owner@example.com')->count());
    }

    public function test_login_success_and_failure(): void
    {
        $user = $this->mainAdmin();

        $this->postJson('/api/v1/main-admin/auth/login', ['email' => $user->email, 'password' => 'main-secret-1'])
            ->assertOk()
            ->assertJsonPath('data.user.role', 'main_admin')
            ->assertJsonStructure(['data' => ['token', 'token_type']]);

        $this->postJson('/api/v1/main-admin/auth/login', ['email' => $user->email, 'password' => 'bad'])->assertStatus(401);
        $this->postJson('/api/v1/main-admin/auth/login', [])->assertStatus(422);
    }

    public function test_shop_admin_cannot_login_to_main_admin(): void
    {
        $shopAdmin = User::factory()->create(['password' => 'main-secret-1']);

        $this->postJson('/api/v1/main-admin/auth/login', ['email' => $shopAdmin->email, 'password' => 'main-secret-1'])
            ->assertStatus(401);
    }

    public function test_main_admin_cannot_login_through_shop_login(): void
    {
        $user = $this->mainAdmin();

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'main-secret-1'])
            ->assertStatus(401);
    }

    public function test_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/v1/main-admin/dashboard')->assertStatus(401);
    }

    public function test_shop_admin_token_cannot_reach_main_admin_dashboard(): void
    {
        $shopAdmin = User::factory()->create(['password' => 'x-secret-123']);
        $token = $this->postJson('/api/v1/auth/login', ['email' => $shopAdmin->email, 'password' => 'x-secret-123'])->json('data.token');

        $this->withToken($token)->getJson('/api/v1/main-admin/dashboard')->assertStatus(403);
    }

    public function test_main_admin_token_cannot_reach_shop_api(): void
    {
        $token = $this->token($this->mainAdmin());

        $this->withToken($token)->getJson('/api/v1/dashboard')->assertStatus(403);
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertStatus(403);
    }

    public function test_dashboard_counts_shops(): void
    {
        Shop::factory()->create(['is_active' => true, 'package_key' => Shop::PACKAGE_GOLD]);
        $token = $this->token($this->mainAdmin());

        $this->withToken($token)->getJson('/api/v1/main-admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.total_shops', 1)
            ->assertJsonPath('data.active_shops', 1)
            ->assertJsonPath('data.gold_shops', 1)
            ->assertJsonPath('data.double_gold_shops', 0)
            ->assertJsonCount(6, 'data.monthly')
            ->assertJsonPath('data.monthly.5.new_shops', 1)
            ->assertJsonPath('data.monthly.5.total_shops', 1)
            ->assertJsonPath('data.monthly.0.total_shops', 0);
    }

    public function test_me_and_logout_revoke_token(): void
    {
        $token = $this->token($this->mainAdmin());

        $this->withToken($token)->getJson('/api/v1/main-admin/auth/me')->assertOk()->assertJsonPath('data.user.role', 'main_admin');
        $this->withToken($token)->postJson('/api/v1/main-admin/auth/logout')->assertOk();

        $this->assertSame(0, \Laravel\Sanctum\PersonalAccessToken::count());
    }
}
