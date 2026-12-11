<?php

namespace Tests\Feature\Settings;

use App\Models\Shop;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PackageActivationApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['shop.product_key' => 'DG-TEST-KEY']);
        Shop::factory()->create(['package_key' => Shop::PACKAGE_GOLD]);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_invalid_product_key_does_not_change_package(): void
    {
        $this->postJson('/api/v1/settings/package/activate', ['product_key' => 'wrong-key'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['product_key']);

        $this->assertSame(Shop::PACKAGE_GOLD, Shop::current()->package_key);
    }

    public function test_valid_product_key_activates_double_gold(): void
    {
        $this->postJson('/api/v1/settings/package/activate', ['product_key' => 'DG-TEST-KEY'])
            ->assertOk()
            ->assertJsonPath('data.package', Shop::PACKAGE_DOUBLE_GOLD)
            ->assertJsonFragment(['warehouse']);

        $this->assertSame(Shop::PACKAGE_DOUBLE_GOLD, Shop::current()->package_key);
        $this->getJson('/api/v1/settings/package')->assertJsonPath('data.package', Shop::PACKAGE_DOUBLE_GOLD);
        $this->postJson('/api/v1/settings/sync/availability')->assertOk();
    }

    public function test_package_endpoint_returns_configured_pricing(): void
    {
        config([
            'shop.pricing.gold' => ['amount' => null, 'currency' => 'usd', 'period' => 'month'],
            'shop.pricing.double_gold' => ['amount' => '49.5', 'currency' => 'thb', 'period' => 'year'],
        ]);

        $this->getJson('/api/v1/settings/package')
            ->assertOk()
            ->assertJsonPath('data.pricing.gold.amount', null)
            ->assertJsonPath('data.pricing.gold.currency', 'USD')
            ->assertJsonPath('data.pricing.double_gold.amount', 49.5)
            ->assertJsonPath('data.pricing.double_gold.currency', 'THB')
            ->assertJsonPath('data.pricing.double_gold.period', 'year');
    }

    public function test_changing_env_product_key_downgrades_to_gold(): void
    {
        $this->postJson('/api/v1/settings/package/activate', ['product_key' => 'DG-TEST-KEY'])->assertOk();
        $this->assertSame(Shop::PACKAGE_DOUBLE_GOLD, Shop::current()->package_key);

        config(['shop.product_key' => 'DG-NEW-KEY']);

        $this->assertSame(Shop::PACKAGE_GOLD, Shop::current()->package_key);
        $this->getJson('/api/v1/settings/package')->assertJsonPath('data.package', Shop::PACKAGE_GOLD);

        config(['shop.product_key' => 'DG-TEST-KEY']);

        $this->assertSame(Shop::PACKAGE_DOUBLE_GOLD, Shop::current()->package_key);

        config(['shop.product_key' => 'DG-NEW-KEY']);
        $this->postJson('/api/v1/settings/package/activate', ['product_key' => 'DG-NEW-KEY'])->assertOk();
        $this->assertSame(Shop::PACKAGE_DOUBLE_GOLD, Shop::current()->package_key);
    }

    public function test_activation_fails_when_server_product_key_is_not_configured(): void
    {
        config(['shop.product_key' => '']);

        $this->postJson('/api/v1/settings/package/activate', ['product_key' => 'DG-TEST-KEY'])
            ->assertStatus(503)
            ->assertJsonPath('success', false);

        $this->assertSame(Shop::PACKAGE_GOLD, Shop::current()->package_key);
    }
}
