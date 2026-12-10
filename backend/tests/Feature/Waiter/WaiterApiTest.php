<?php

namespace Tests\Feature\Waiter;

use App\Models\Item;
use App\Models\Shop;
use App\Models\User;
use App\Models\Waiter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WaiterApiTest extends TestCase
{
    use RefreshDatabase;

    private Shop $shop;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Shop::factory()->create(['package_key' => Shop::PACKAGE_DOUBLE_GOLD]);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_gold_package_is_denied_waiter_routes(): void
    {
        $this->shop->update(['package_key' => Shop::PACKAGE_GOLD]);

        $this->getJson('/api/v1/waiters')->assertForbidden();
        $this->postJson('/api/v1/waiters', ['name' => 'Aye'])->assertForbidden();
    }

    public function test_waiter_crud_and_delete_guard(): void
    {
        $id = $this->postJson('/api/v1/waiters', ['name' => 'Aye', 'phone' => '0911', 'email' => 'aye@example.com', 'password' => 'secret-pass-1'])
            ->assertCreated()
            ->assertJsonPath('data.is_active', true)
            ->json('data.id');

        $this->postJson('/api/v1/waiters', ['name' => 'Aye', 'email' => 'other@example.com', 'password' => 'secret-pass-1'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');

        $this->putJson("/api/v1/waiters/{$id}", ['name' => 'Aye Aye', 'is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->getJson('/api/v1/waiters?search=Aye')->assertOk()->assertJsonCount(1, 'data');

        $this->deleteJson("/api/v1/waiters/{$id}")->assertOk();
        $this->assertSoftDeleted('waiters', ['id' => $id]);
    }

    public function test_sale_records_waiter_and_history_can_filter_by_waiter(): void
    {
        $waiter = Waiter::factory()->create(['name' => 'Moe']);
        $item = Item::factory()->create(['price' => '5.00', 'stock_quantity' => 10]);

        $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'sale-with-waiter-1',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
            'waiter_id' => $waiter->id,
        ])->assertSuccessful()
            ->assertJsonPath('data.waiter_name', 'Moe');

        $this->getJson("/api/v1/sales?waiter_id={$waiter->id}")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/sales?search=Moe')->assertOk()->assertJsonCount(1, 'data');

        $this->deleteJson("/api/v1/waiters/{$waiter->id}")->assertUnprocessable();
    }

    public function test_inactive_waiter_cannot_be_assigned_to_a_sale(): void
    {
        $waiter = Waiter::factory()->create(['is_active' => false]);
        $item = Item::factory()->create(['price' => '5.00', 'stock_quantity' => 10]);

        $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'sale-with-inactive-waiter',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
            'waiter_id' => $waiter->id,
        ])->assertUnprocessable()->assertJsonValidationErrors('waiter_id');
    }
}
