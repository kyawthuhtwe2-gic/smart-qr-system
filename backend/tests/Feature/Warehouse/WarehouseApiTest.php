<?php

namespace Tests\Feature\Warehouse;

use App\Models\Category;
use App\Models\Item;
use App\Models\Purchase;
use App\Models\Shop;
use App\Models\StockAdjustment;
use App\Models\StockMovement;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WarehouseApiTest extends TestCase
{
    use RefreshDatabase;

    private Shop $shop;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Shop::factory()->create(['package_key' => Shop::PACKAGE_GOLD]);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_silver_package_is_denied_supplier_and_warehouse_routes(): void
    {
        $this->shop->update(['package_key' => Shop::PACKAGE_SILVER]);

        $this->getJson('/api/v1/suppliers')->assertForbidden();
        $this->getJson('/api/v1/warehouse/stock')->assertForbidden();
        $this->postJson('/api/v1/warehouse/purchases', [])->assertForbidden();
    }

    public function test_supplier_crud_and_delete_guard(): void
    {
        $created = $this->postJson('/api/v1/suppliers', ['name' => 'Fresh Foods', 'phone' => '09123'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Fresh Foods')
            ->assertJsonPath('data.is_active', true);
        $id = $created->json('data.id');

        $this->postJson('/api/v1/suppliers', ['name' => 'Fresh Foods'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');

        $this->putJson("/api/v1/suppliers/{$id}", ['name' => 'Fresh Foods Ltd', 'is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->getJson('/api/v1/suppliers?search=Ltd')->assertOk()->assertJsonCount(1, 'data');

        Purchase::factory()->create(['supplier_id' => $id]);
        $this->deleteJson("/api/v1/suppliers/{$id}")->assertUnprocessable();

        $other = Supplier::factory()->create();
        $this->deleteJson("/api/v1/suppliers/{$other->id}")->assertOk();
        $this->assertSoftDeleted('suppliers', ['id' => $other->id]);
    }

    public function test_stock_and_purchase_reports(): void
    {
        Item::factory()->create(['stock_quantity' => 0]);
        Item::factory()->create(['stock_quantity' => 7]);
        Item::factory()->create(['stock_quantity' => 5]);
        Item::factory()->create(['stock_quantity' => 6]);
        $supplier = Supplier::factory()->create(['name' => 'Fresh Foods']);
        $item = Item::factory()->create(['stock_quantity' => 0]);
        $this->postJson('/api/v1/warehouse/purchases', [
            'idempotency_key' => 'report-1',
            'supplier_id' => $supplier->id,
            'purchased_at' => now()->toDateString(),
            'items' => [['item_id' => $item->id, 'quantity' => 4, 'unit_cost' => '2.50']],
        ])->assertCreated();

        $this->getJson('/api/v1/reports/stock')->assertOk()
            ->assertJsonPath('summary.total_items', 5)
            ->assertJsonPath('summary.units_in_stock', 22)
            ->assertJsonPath('summary.out_of_stock_items', 1)
            ->assertJsonPath('summary.low_stock_items', 2)
            ->assertJsonFragment(['stock_quantity' => 0, 'status' => 'out_of_stock'])
            ->assertJsonFragment(['stock_quantity' => 4, 'status' => 'low_stock'])
            ->assertJsonFragment(['stock_quantity' => 5, 'status' => 'low_stock'])
            ->assertJsonFragment(['stock_quantity' => 6, 'status' => 'in_stock']);

        $this->getJson('/api/v1/reports/purchases?period=today')->assertOk()
            ->assertJsonPath('summary.purchase_count', 1)
            ->assertJsonPath('summary.units_purchased', 4)
            ->assertJsonPath('summary.total_cost', '10.00')
            ->assertJsonPath('data.0.supplier_name', 'Fresh Foods');

        $this->shop->update(['package_key' => Shop::PACKAGE_SILVER]);
        $this->getJson('/api/v1/reports/stock')->assertForbidden();
    }

    public function test_stock_reports_use_the_shop_low_stock_threshold(): void
    {
        $this->shop->update(['low_stock_threshold' => 2]);
        Item::factory()->create(['stock_quantity' => 2]);
        Item::factory()->create(['stock_quantity' => 3]);

        $this->getJson('/api/v1/reports/stock')->assertOk()
            ->assertJsonPath('summary.low_stock_items', 1)
            ->assertJsonFragment(['stock_quantity' => 2, 'status' => 'low_stock'])
            ->assertJsonFragment(['stock_quantity' => 3, 'status' => 'in_stock']);

        $this->getJson('/api/v1/reports/stock?stock_status=low_stock')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.stock_quantity', 2);
    }

    public function test_menu_availability_follows_stock_on_gold(): void
    {
        $item = Item::factory()->create(['stock_quantity' => 3, 'is_available' => true]);

        $this->adjustStock($item, -3, 'sold out')->assertCreated();
        $this->assertFalse($item->fresh()->is_available);

        $this->adjustStock($item, 5, 'restock')->assertCreated();
        $this->assertTrue($item->fresh()->is_available);

        $hidden = Item::factory()->create(['stock_quantity' => 5, 'is_available' => false]);
        $this->adjustStock($hidden, 1, 'x')->assertCreated();
        $this->assertFalse($hidden->fresh()->is_available);
    }

    private function adjustStock(Item $item, int $change, string $reason): TestResponse
    {
        return $this->postJson('/api/v1/warehouse/adjustments', [
            'idempotency_key' => 'adj-'.uniqid(),
            'adjusted_at' => now()->toDateString(),
            'reason' => $reason,
            'items' => [['item_id' => $item->id, 'quantity_change' => $change]],
        ]);
    }

    public function test_zero_stock_items_cannot_be_available_and_sync_command_hides_them(): void
    {
        $category = Category::factory()->create();

        $this->postJson('/api/v1/items', ['category_id' => $category->id, 'name' => 'New dish', 'price' => '5.00', 'is_available' => true])
            ->assertCreated()
            ->assertJsonPath('data.is_available', false);

        $stocked = Item::factory()->create(['stock_quantity' => 4, 'is_available' => true]);
        $this->patchJson("/api/v1/items/{$stocked->id}/availability", ['is_available' => true])->assertOk()->assertJsonPath('data.is_available', true);

        $empty = Item::factory()->create(['stock_quantity' => 0, 'is_available' => true]);
        $this->artisan('stock:sync-availability')->assertSuccessful();
        $this->assertFalse($empty->fresh()->is_available);
        $this->assertTrue($stocked->fresh()->is_available);
    }

    public function test_package_and_sync_endpoints(): void
    {
        $this->getJson('/api/v1/settings/package')->assertOk()
            ->assertJsonPath('data.package', 'gold')
            ->assertJsonCount(7, 'data.packages.silver')
            ->assertJsonFragment(['warehouse']);

        $empty = Item::factory()->create(['stock_quantity' => 0, 'is_available' => true]);
        $this->postJson('/api/v1/settings/sync/availability')->assertOk()->assertJsonPath('data.hidden', 1);
        $this->assertFalse($empty->fresh()->is_available);
        $this->getJson('/api/v1/settings/sync/summary')->assertOk()->assertJsonPath('data.out_of_stock', 1);

        $this->shop->update(['package_key' => Shop::PACKAGE_SILVER]);
        $this->assertNotContains('warehouse', $this->getJson('/api/v1/settings/package')->assertOk()->json('data.features'));
        $this->postJson('/api/v1/settings/sync/availability')->assertForbidden();
    }

    public function test_stock_and_purchase_reports_export_to_excel_and_pdf(): void
    {
        $supplier = Supplier::factory()->create();
        $item = Item::factory()->create(['stock_quantity' => 2]);
        $this->postJson('/api/v1/warehouse/purchases', [
            'idempotency_key' => 'export-1',
            'supplier_id' => $supplier->id,
            'purchased_at' => now()->toDateString(),
            'items' => [['item_id' => $item->id, 'quantity' => 3, 'unit_cost' => '2.00']],
        ])->assertCreated();

        foreach (['stock', 'purchases'] as $report) {
            $this->get("/api/v1/reports/export?report={$report}&format=xlsx&period=today")->assertOk();
            $pdf = $this->get("/api/v1/reports/export?report={$report}&format=pdf&period=today")->assertOk();
            $this->assertSame('application/pdf', $pdf->headers->get('Content-Type'));
        }
    }

    public function test_search_ignores_letter_case(): void
    {
        Supplier::factory()->create(['name' => 'Fresh Foods']);
        Item::factory()->create(['name' => 'Iced Coffee']);

        $this->getJson('/api/v1/suppliers?search=FRESH')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/suppliers?search=fresh')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/warehouse/stock?search=iced COFFEE')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_sales_purge_command_deletes_sales_data_and_can_restore_stock(): void
    {
        $item = Item::factory()->create(['price' => '5.00', 'stock_quantity' => 10]);
        $sale = $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'purge-1',
            'items' => [['item_id' => $item->id, 'quantity' => 4]],
        ])->assertCreated();
        $this->assertSame(6, $item->fresh()->stock_quantity);
        $this->assertDatabaseCount('sales', 1);

        $this->artisan('sales:purge')->expectsConfirmation('Permanently delete all of the above?', 'no')->assertFailed();
        $this->assertDatabaseCount('sales', 1);

        $this->artisan('sales:purge', ['--force' => true, '--restore-stock' => true])->assertSuccessful();
        $this->assertDatabaseCount('sales', 0);
        $this->assertDatabaseCount('sale_items', 0);
        $this->assertDatabaseMissing('stock_movements', ['type' => StockMovement::TYPE_SALE]);
        $this->assertSame(10, $item->fresh()->stock_quantity);
    }

    public function test_purchase_adds_stock_and_records_movements(): void
    {
        $supplier = Supplier::factory()->create();
        $item = Item::factory()->create(['stock_quantity' => 5]);

        $response = $this->postJson('/api/v1/warehouse/purchases', [
            'idempotency_key' => 'purchase-1',
            'supplier_id' => $supplier->id,
            'purchased_at' => now()->toDateString(),
            'reference' => 'PO-1',
            'items' => [['item_id' => $item->id, 'quantity' => 10, 'unit_cost' => '1500.50']],
        ])->assertCreated();

        $response->assertJsonPath('data.total_cost', '15005.00');
        $this->getJson('/api/v1/warehouse/stock')->assertOk()
            ->assertJsonFragment(['id' => $item->id, 'name' => $item->name, 'last_unit_cost' => '1500.50']);
        $this->assertSame(15, $item->fresh()->stock_quantity);
        $this->assertDatabaseHas('stock_movements', [
            'item_id' => $item->id,
            'type' => StockMovement::TYPE_PURCHASE,
            'quantity_change' => 10,
            'quantity_after' => 15,
        ]);
    }

    public function test_purchase_is_idempotent(): void
    {
        $supplier = Supplier::factory()->create();
        $item = Item::factory()->create(['stock_quantity' => 0]);
        $payload = [
            'idempotency_key' => 'purchase-same',
            'supplier_id' => $supplier->id,
            'purchased_at' => now()->toDateString(),
            'items' => [['item_id' => $item->id, 'quantity' => 4, 'unit_cost' => '100']],
        ];

        $this->postJson('/api/v1/warehouse/purchases', $payload)->assertCreated();
        $this->postJson('/api/v1/warehouse/purchases', $payload)->assertOk();

        $this->assertSame(4, $item->fresh()->stock_quantity);
        $this->assertDatabaseCount('purchases', 1);
    }

    public function test_purchase_rejects_inactive_supplier_and_future_date(): void
    {
        $inactive = Supplier::factory()->create(['is_active' => false]);
        $item = Item::factory()->create();

        $this->postJson('/api/v1/warehouse/purchases', [
            'idempotency_key' => 'purchase-inactive',
            'supplier_id' => $inactive->id,
            'purchased_at' => now()->toDateString(),
            'items' => [['item_id' => $item->id, 'quantity' => 1, 'unit_cost' => '10']],
        ])->assertUnprocessable()->assertJsonValidationErrors('supplier_id');

        $active = Supplier::factory()->create();
        $this->postJson('/api/v1/warehouse/purchases', [
            'idempotency_key' => 'purchase-future',
            'supplier_id' => $active->id,
            'purchased_at' => now()->addDay()->toDateString(),
            'items' => [['item_id' => $item->id, 'quantity' => 1, 'unit_cost' => '10']],
        ])->assertUnprocessable()->assertJsonValidationErrors('purchased_at');
    }

    public function test_stock_adjustment_cannot_go_below_zero(): void
    {
        $item = Item::factory()->create(['stock_quantity' => 3]);

        $this->adjustStock($item, -5, 'Damaged')->assertUnprocessable();
        $this->assertSame(3, $item->fresh()->stock_quantity);
        $this->assertSame(0, StockAdjustment::query()->count());

        $this->adjustStock($item, -2, 'Damaged')
            ->assertCreated()
            ->assertJsonPath('data.items.0.quantity_before', 3)
            ->assertJsonPath('data.items.0.quantity_after', 1);

        $this->getJson("/api/v1/warehouse/stock/{$item->id}/movements")->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_adjustment_with_several_lines_is_saved_together_and_rolls_back_on_failure(): void
    {
        $first = Item::factory()->create(['name' => 'Iced Coffee', 'stock_quantity' => 5]);
        $second = Item::factory()->create(['name' => 'Green Tea', 'stock_quantity' => 1]);

        $this->postJson('/api/v1/warehouse/adjustments', [
            'idempotency_key' => 'adj-bad',
            'adjusted_at' => now()->toDateString(),
            'reason' => 'Stock count',
            'items' => [
                ['item_id' => $first->id, 'quantity_change' => 2],
                ['item_id' => $second->id, 'quantity_change' => -4],
            ],
        ])->assertUnprocessable();
        $this->assertSame(5, $first->fresh()->stock_quantity);
        $this->assertSame(0, StockAdjustment::query()->count());

        $created = $this->postJson('/api/v1/warehouse/adjustments', [
            'idempotency_key' => 'adj-good',
            'adjusted_at' => now()->toDateString(),
            'reason' => 'Stock count',
            'items' => [
                ['item_id' => $first->id, 'quantity_change' => 2],
                ['item_id' => $second->id, 'quantity_change' => -1],
            ],
        ])->assertCreated()
            ->assertJsonPath('data.net_change', 1)
            ->assertJsonPath('data.items_count', 2)
            ->assertJsonCount(2, 'data.items');

        $this->assertSame(7, $first->fresh()->stock_quantity);
        $this->assertSame(0, $second->fresh()->stock_quantity);

        $this->postJson('/api/v1/warehouse/adjustments', [
            'idempotency_key' => 'adj-good',
            'adjusted_at' => now()->toDateString(),
            'reason' => 'Stock count',
            'items' => [
                ['item_id' => $first->id, 'quantity_change' => 2],
                ['item_id' => $second->id, 'quantity_change' => -1],
            ],
        ])->assertOk()->assertJsonPath('data.id', $created->json('data.id'));
        $this->assertSame(7, $first->fresh()->stock_quantity);

        $this->getJson('/api/v1/warehouse/adjustments/'.$created->json('data.id'))->assertOk()
            ->assertJsonPath('data.reason', 'Stock count');
    }

    public function test_adjustment_history_lists_and_filters_manual_adjustments(): void
    {
        $item = Item::factory()->create(['name' => 'Iced Coffee', 'stock_quantity' => 5]);

        $this->adjustStock($item, 3, 'Found in storeroom')->assertCreated();
        $this->adjustStock($item, -2, 'Damaged cups')->assertCreated();

        $this->getJson('/api/v1/warehouse/adjustments')->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.items.0.item_name', 'Iced Coffee');

        $this->getJson('/api/v1/warehouse/adjustments?direction=increase')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.net_change', 3);

        $this->getJson('/api/v1/warehouse/adjustments?direction=decrease&search=damaged')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.net_change', -2);
    }

    public function test_stock_list_filters_by_status(): void
    {
        Item::factory()->create(['name' => 'Has Stock', 'stock_quantity' => 4]);
        Item::factory()->create(['name' => 'No Stock', 'stock_quantity' => 0]);

        $this->getJson('/api/v1/warehouse/stock?stock_status=in_stock')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Has Stock');
        $this->getJson('/api/v1/warehouse/stock?stock_status=out_of_stock')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'No Stock');
    }

    public function test_sale_deducts_stock_and_blocks_when_insufficient(): void
    {
        $item = Item::factory()->create(['price' => '10.00', 'stock_quantity' => 3]);

        $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'sale-stock-1',
            'items' => [['item_id' => $item->id, 'quantity' => 2]],
        ])->assertCreated();
        $this->assertSame(1, $item->fresh()->stock_quantity);
        $this->assertDatabaseHas('stock_movements', ['item_id' => $item->id, 'type' => StockMovement::TYPE_SALE, 'quantity_change' => -2]);

        $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'sale-stock-2',
            'items' => [['item_id' => $item->id, 'quantity' => 2]],
        ])->assertUnprocessable()->assertJsonValidationErrors('items');
        $this->assertSame(1, $item->fresh()->stock_quantity);
        $this->assertDatabaseMissing('sales', ['idempotency_key' => 'sale-stock-2']);
    }

    public function test_sale_retry_with_same_key_does_not_deduct_twice(): void
    {
        $item = Item::factory()->create(['price' => '10.00', 'stock_quantity' => 5]);
        $payload = ['idempotency_key' => 'sale-retry', 'items' => [['item_id' => $item->id, 'quantity' => 2]]];

        $this->postJson('/api/v1/sales', $payload)->assertCreated();
        $this->postJson('/api/v1/sales', $payload)->assertOk();

        $this->assertSame(3, $item->fresh()->stock_quantity);
    }

    public function test_item_api_returns_stock_quantity(): void
    {
        $item = Item::factory()->create(['stock_quantity' => 7]);

        $this->getJson("/api/v1/items/{$item->id}")->assertOk()->assertJsonPath('data.stock_quantity', 7);
    }
}
