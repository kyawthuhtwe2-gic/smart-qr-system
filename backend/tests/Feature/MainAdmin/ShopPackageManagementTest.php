<?php

namespace Tests\Feature\MainAdmin;

use App\Models\Shop;
use App\Models\ShopPackageHistory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ShopPackageManagementTest extends TestCase
{
    use RefreshDatabase;

    private function as(?string $token): static
    {
        $this->flushHeaders();
        app('auth')->forgetGuards();

        return $token ? $this->withToken($token) : $this;
    }

    private ?string $mainToken = null;

    private function asMainAdmin(): static
    {
        if ($this->mainToken) {
            return $this->as($this->mainToken);
        }

        $this->as(null);
        $user = User::factory()->create(['password' => 'main-secret-1']);
        $user->forceFill(['role' => User::ROLE_MAIN_ADMIN])->save();
        $this->mainToken = $this->postJson('/api/v1/main-admin/auth/login', ['email' => $user->email, 'password' => 'main-secret-1'])->json('data.token');

        return $this->as($this->mainToken);
    }

    /** @return array{shop: int, admin: User} */
    private function newShop(string $email = 'owner@example.com'): array
    {
        $data = $this->asMainAdmin()->postJson('/api/v1/main-admin/shop-admins', ['email' => $email, 'password' => 'secret-pass-1'])
            ->assertCreated()->json('data');

        return ['shop' => $data['shop']['id'], 'admin' => User::find($data['id'])];
    }

    private function shopAdminToken(string $email = 'owner@example.com'): string
    {
        $this->as(null);

        return $this->postJson('/api/v1/auth/login', ['email' => $email, 'password' => 'secret-pass-1'])->assertOk()->json('data.token');
    }

    public function test_lists_each_shop_with_package(): void
    {
        $this->newShop('a@example.com');
        $this->newShop('b@example.com');

        $res = $this->asMainAdmin()->getJson('/api/v1/main-admin/packages')->assertOk();
        $res->assertJsonCount(2, 'data.shops')
            ->assertJsonPath('data.shops.0.package_key', 'gold')
            ->assertJsonPath('data.shops.0.package_status', 'active')
            ->assertJsonPath('data.shops.0.admin_email', 'a@example.com');
        $this->assertContains('sales', $res->json('data.packages.double_gold'));
        $this->assertNotContains('sales', $res->json('data.packages.gold'));

        $this->asMainAdmin()->getJson('/api/v1/main-admin/packages?search=B@EX')->assertJsonCount(1, 'data.shops');
    }

    public function test_upgrade_and_downgrade_are_recorded_in_history(): void
    {
        $s = $this->newShop();
        $url = "/api/v1/main-admin/shops/{$s['shop']}/package";

        $this->asMainAdmin()->putJson($url, ['package_key' => 'double_gold'])->assertOk()->assertJsonPath('data.effective_package', 'double_gold');
        $this->assertSame('double_gold', Shop::find($s['shop'])->package_key);

        $this->asMainAdmin()->putJson($url, ['package_key' => 'gold'])->assertOk()->assertJsonPath('data.package_key', 'gold');

        $this->asMainAdmin()->putJson($url, ['package_key' => 'platinum'])->assertStatus(422);

        $history = $this->asMainAdmin()->getJson("/api/v1/main-admin/shops/{$s['shop']}/package-history")->assertOk()->json('data');
        $this->assertSame(['downgraded', 'upgraded'], array_column($history, 'action'));
        $this->assertSame('double_gold', $history[0]['from_package']);
        $this->assertSame('gold', $history[0]['to_package']);
        $this->assertNotNull($history[0]['performed_by']);
    }

    public function test_expiry_update_and_renewal(): void
    {
        $s = $this->newShop();
        $base = "/api/v1/main-admin/shops/{$s['shop']}/package";
        $past = now()->subDay()->toISOString();
        $future = now()->addMonth()->toISOString();

        $this->asMainAdmin()->putJson("$base/expiry", ['expires_at' => $past])->assertOk()->assertJsonPath('data.is_expired', true);
        $this->asMainAdmin()->postJson("$base/renew", ['expires_at' => $past])->assertStatus(422);
        $this->asMainAdmin()->postJson("$base/renew", ['expires_at' => $future])->assertOk()
            ->assertJsonPath('data.is_expired', false)->assertJsonPath('data.package_status', 'active');
        $this->asMainAdmin()->putJson("$base/expiry", ['expires_at' => null])->assertOk()->assertJsonPath('data.package_expires_at', null);
        $this->asMainAdmin()->putJson("$base/expiry", [])->assertStatus(422);
        $this->asMainAdmin()->putJson("$base/expiry", ['expires_at' => 'garbage'])->assertStatus(422);

        $actions = ShopPackageHistory::where('shop_id', $s['shop'])->orderBy('id')->pluck('action')->all();
        $this->assertSame(['expiry_updated', 'renewed', 'expiry_updated'], $actions);
    }

    public function test_suspend_and_activate(): void
    {
        $s = $this->newShop();
        $url = "/api/v1/main-admin/shops/{$s['shop']}/package/status";

        $this->asMainAdmin()->patchJson($url, ['status' => 'suspended'])->assertOk()->assertJsonPath('data.package_status', 'suspended');
        $this->asMainAdmin()->patchJson($url, ['status' => 'active'])->assertOk()->assertJsonPath('data.package_status', 'active');
        $this->asMainAdmin()->patchJson($url, ['status' => 'banana'])->assertStatus(422);

        $this->assertSame(['suspended', 'activated'], ShopPackageHistory::where('shop_id', $s['shop'])->orderBy('id')->pluck('action')->all());
    }

    public function test_gold_shop_cannot_use_double_gold_apis_and_upgrade_unlocks_them(): void
    {
        $s = $this->newShop();
        $token = $this->shopAdminToken();

        $this->as($token)->getJson('/api/v1/sales')->assertStatus(403);
        $this->as($token)->getJson('/api/v1/reports/dashboard')->assertStatus(403);
        $this->as($token)->getJson('/api/v1/invoices')->assertStatus(403);
        $this->as($token)->getJson('/api/v1/categories')->assertOk();

        $this->asMainAdmin()->putJson("/api/v1/main-admin/shops/{$s['shop']}/package", ['package_key' => 'double_gold'])->assertOk();

        $this->as($token)->getJson('/api/v1/sales')->assertOk();
        $this->as($token)->getJson('/api/v1/invoices')->assertOk();
    }

    public function test_suspended_or_expired_double_gold_falls_back_to_gold(): void
    {
        $s = $this->newShop();
        $base = "/api/v1/main-admin/shops/{$s['shop']}";
        $this->asMainAdmin()->putJson("$base/package", ['package_key' => 'double_gold'])->assertOk();
        $token = $this->shopAdminToken();
        $this->as($token)->getJson('/api/v1/sales')->assertOk();

        $this->asMainAdmin()->patchJson("$base/package/status", ['status' => 'suspended'])->assertOk()->assertJsonPath('data.effective_package', 'gold');
        $this->as($token)->getJson('/api/v1/sales')->assertStatus(403);
        $this->as($token)->getJson('/api/v1/items')->assertOk();

        $this->asMainAdmin()->patchJson("$base/package/status", ['status' => 'active'])->assertOk();
        $this->as($token)->getJson('/api/v1/sales')->assertOk();

        $this->asMainAdmin()->putJson("$base/package/expiry", ['expires_at' => now()->subMinute()->toISOString()])->assertOk();
        $this->as($token)->getJson('/api/v1/sales')->assertStatus(403);

        $this->asMainAdmin()->postJson("$base/package/renew", ['expires_at' => now()->addMonth()->toISOString()])->assertOk();
        $this->as($token)->getJson('/api/v1/sales')->assertOk();
    }

    public function test_shop_admin_only_sees_own_shop_package(): void
    {
        $a = $this->newShop('a@example.com');
        $this->newShop('b@example.com');
        $this->asMainAdmin()->putJson("/api/v1/main-admin/shops/{$a['shop']}/package", ['package_key' => 'double_gold'])->assertOk();

        $this->as($this->shopAdminToken('a@example.com'))->getJson('/api/v1/settings/package')->assertJsonPath('data.package', 'double_gold');
        $this->as($this->shopAdminToken('b@example.com'))->getJson('/api/v1/settings/package')->assertJsonPath('data.package', 'gold');
    }

    public function test_endpoints_are_main_admin_only_and_unknown_shop_is_404(): void
    {
        $s = $this->newShop();
        $this->as(null)->getJson('/api/v1/main-admin/packages')->assertStatus(401);

        $token = $this->shopAdminToken();
        $this->as($token)->getJson('/api/v1/main-admin/packages')->assertStatus(403);
        $this->as($token)->putJson("/api/v1/main-admin/shops/{$s['shop']}/package", ['package_key' => 'double_gold'])->assertStatus(403);
        $this->as($token)->getJson("/api/v1/main-admin/shops/{$s['shop']}/package-history")->assertStatus(403);

        $this->asMainAdmin()->putJson('/api/v1/main-admin/shops/9999/package', ['package_key' => 'gold'])->assertStatus(404);
    }
}
