<?php

namespace Tests\Feature\Waiter;

use App\Models\Item;
use App\Models\Sale;
use App\Models\Shop;
use App\Models\User;
use App\Models\Waiter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WaiterLoginTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Shop::factory()->create(['package_key' => Shop::PACKAGE_DOUBLE_GOLD]);
    }

    private function waiterWithLogin(string $name = 'Moe'): Waiter
    {
        return Waiter::factory()->withLogin()->create(['name' => $name]);
    }

    public function test_admin_creates_a_waiter_with_a_login_that_can_sign_in(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/v1/waiters', ['name' => 'Aye', 'email' => 'aye@example.com', 'password' => 'secret-pass-1'])
            ->assertCreated()
            ->assertJsonPath('data.email', 'aye@example.com');

        $this->assertDatabaseHas('users', ['email' => 'aye@example.com', 'role' => User::ROLE_WAITER]);

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/v1/auth/login', ['email' => 'aye@example.com', 'password' => 'secret-pass-1'])
            ->assertOk()
            ->assertJsonPath('data.user.role', 'waiter');
    }

    public function test_waiter_requires_email_and_password_on_create(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/v1/waiters', ['name' => 'No Login'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_inactive_waiter_cannot_sign_in(): void
    {
        $waiter = $this->waiterWithLogin();
        $waiter->update(['is_active' => false]);

        $this->postJson('/api/v1/auth/login', ['email' => $waiter->user->email, 'password' => 'password'])
            ->assertUnauthorized();
    }

    public function test_waiter_can_use_sales_but_not_admin_areas(): void
    {
        $waiter = $this->waiterWithLogin();
        Sanctum::actingAs($waiter->user);

        $this->getJson('/api/v1/sales')->assertOk();
        $this->getJson('/api/v1/items')->assertOk();
        $this->getJson('/api/v1/categories')->assertOk();

        $this->getJson('/api/v1/waiters')->assertForbidden();
        $this->getJson('/api/v1/suppliers')->assertForbidden();
        $this->getJson('/api/v1/warehouse/stock')->assertForbidden();
        $this->getJson('/api/v1/reports/sales')->assertForbidden();
        $this->getJson('/api/v1/dashboard')->assertForbidden();
        $this->getJson('/api/v1/settings/package')->assertForbidden();
        $this->postJson('/api/v1/categories', ['name' => 'Hacked'])->assertForbidden();
    }

    public function test_waiter_sales_are_recorded_as_theirs_and_visible_only_to_them(): void
    {
        $moe = $this->waiterWithLogin('Moe');
        $kyaw = $this->waiterWithLogin('Kyaw');
        $item = Item::factory()->create(['price' => '5.00', 'stock_quantity' => 10]);

        Sanctum::actingAs($moe->user);
        $saleId = $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'moe-sale-1',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
            // A waiter cannot sell on someone else's behalf.
            'waiter_id' => $kyaw->id,
        ])->assertSuccessful()->assertJsonPath('data.waiter_name', 'Moe')->json('data.id');

        $this->getJson('/api/v1/sales')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/sales/{$saleId}")->assertOk();

        Sanctum::actingAs($kyaw->user);
        $this->getJson('/api/v1/sales')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/v1/sales/{$saleId}")->assertNotFound();
        $this->postJson("/api/v1/sales/{$saleId}/payments", [
            'idempotency_key' => 'kyaw-pay-1',
            'payment_method' => 'cash',
            'amount' => '5.00',
            'tendered_amount' => '5.00',
        ])->assertNotFound();

        $this->assertSame(1, Sale::query()->where('waiter_id', $moe->id)->count());
    }

    public function test_waiter_cannot_refund(): void
    {
        $moe = $this->waiterWithLogin();
        Sanctum::actingAs($moe->user);

        $this->postJson('/api/v1/sales/1/refunds', [])->assertForbidden();
    }

    public function test_waiter_token_is_revoked_when_the_waiter_is_deactivated(): void
    {
        $waiter = $this->waiterWithLogin();
        $waiter->user->createToken('test');

        Sanctum::actingAs(User::factory()->create());
        $this->putJson("/api/v1/waiters/{$waiter->id}", ['name' => $waiter->name, 'is_active' => false])->assertOk();

        $this->assertSame(0, $waiter->user->tokens()->count());
    }

    public function test_gold_package_blocks_waiter_sales(): void
    {
        Shop::query()->update(['package_key' => Shop::PACKAGE_GOLD]);
        $waiter = $this->waiterWithLogin();
        Sanctum::actingAs($waiter->user);

        $this->getJson('/api/v1/sales')->assertForbidden();
    }
}
