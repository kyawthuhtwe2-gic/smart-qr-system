<?php

namespace Tests\Feature\Sales;

use App\Models\Employee;
use App\Models\Item;
use App\Models\Payment;
use App\Models\Sale;
use App\Models\Shop;
use App\Models\User;
use App\Support\PackageFeatures;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SalesApiTest extends TestCase
{
    use RefreshDatabase;

    private Shop $shop;

    protected function setUp(): void
    {
        parent::setUp();

        config(['services.image_driver' => 'local']);
        Storage::fake('public');
        Storage::fake('local');
        config(['shop.tax_rate' => '8']);
        $this->shop = Shop::factory()->create([
            'name' => 'Original Shop',
            'address' => '10 Original Street',
            'phone' => '555-0100',
            'currency' => 'USD',
            'package_key' => Shop::PACKAGE_DOUBLE_GOLD,
        ]);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_gold_is_denied_double_gold_routes_but_retains_gold_access(): void
    {
        $this->shop->update(['package_key' => Shop::PACKAGE_GOLD]);

        $this->getJson('/api/v1/sales')->assertForbidden()
            ->assertJsonPath('success', false);
        $this->getJson('/api/v1/sales/config')->assertForbidden();
        $this->getJson('/api/v1/invoices')->assertForbidden();
        $this->postJson('/api/v1/sales/1/invoice')->assertForbidden();
        $this->postJson('/api/v1/sales/1/refunds', [])->assertForbidden();
        $this->getJson('/api/v1/categories')->assertOk();
        $this->assertFalse(PackageFeatures::allows(Shop::PACKAGE_GOLD, 'reports'));
        $this->assertTrue(PackageFeatures::allows(Shop::PACKAGE_DOUBLE_GOLD, 'reports'));
    }

    public function test_double_gold_can_access_sales_and_invoice_modules(): void
    {
        $this->getJson('/api/v1/sales/config')->assertOk()->assertJsonPath('data.tax_rate', '8');
        $this->getJson('/api/v1/sales')->assertOk();
        $this->getJson('/api/v1/invoices')->assertOk();

        $item = Item::factory()->create(['price' => '10.00']);
        $sale = $this->createSale($item);
        $this->postJson("/api/v1/sales/{$sale->id}/invoice")->assertCreated();
    }

    public function test_additive_schema_contains_idempotency_support(): void
    {
        $this->assertTrue(Schema::hasColumns('sale_items', ['idempotency_key']));
        $this->assertTrue(Schema::hasColumns('sales', ['request_hash']));
    }

    public function test_sales_use_server_prices_calculate_totals_and_preserve_snapshots(): void
    {
        $item = Item::factory()->create(['name' => 'Original Product', 'price' => '10.00']);
        $payload = [
            'idempotency_key' => 'sale-total-1',
            'items' => [['item_id' => $item->id, 'quantity' => 2]],
            'discount_type' => 'fixed',
            'discount_value' => '2.00',
            'customer_name' => 'Alex Customer',
        ];

        $response = $this->postJson('/api/v1/sales', $payload)->assertCreated()
            ->assertJsonPath('data.subtotal', '20.00')
            ->assertJsonPath('data.discount_amount', '2.00')
            ->assertJsonPath('data.tax_amount', '1.44')
            ->assertJsonPath('data.grand_total', '19.44')
            ->assertJsonPath('data.items.0.product_name', 'Original Product')
            ->assertJsonPath('data.items.0.unit_price', '10.00');
        $this->postJson('/api/v1/sales', array_merge($payload, ['tax_rate' => '8']))->assertOk();

        $sale = Sale::findOrFail($response->json('data.id'));
        $item->update(['name' => 'New Product Name', 'price' => '99.00']);

        $this->assertSame('Original Product', $sale->saleItems()->firstOrFail()->product_name_snapshot);
        $this->assertSame('10.00', $sale->saleItems()->firstOrFail()->unit_price_snapshot);
        $this->assertSame('19.44', $sale->fresh()->grand_total);
    }

    public function test_sales_can_use_a_custom_tax_rate_and_include_it_in_idempotency(): void
    {
        $item = Item::factory()->create(['price' => '10.00']);
        $payload = [
            'idempotency_key' => 'sale-custom-tax-1',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
            'tax_rate' => '10',
        ];

        $this->postJson('/api/v1/sales', $payload)->assertCreated()
            ->assertJsonPath('data.tax_rate', 10)
            ->assertJsonPath('data.tax_amount', '1.00')
            ->assertJsonPath('data.grand_total', '11.00');
        $this->postJson('/api/v1/sales', $payload)->assertOk();
        $this->postJson('/api/v1/sales', array_merge($payload, ['tax_rate' => '5']))->assertStatus(409);
    }

    public function test_sales_reject_fractional_tax_rates(): void
    {
        $item = Item::factory()->create();

        $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'sale-fractional-tax-rate',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
            'tax_rate' => '5.5',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('tax_rate');
    }

    public function test_sales_config_rejects_fractional_default_tax_rate(): void
    {
        config(['shop.tax_rate' => '5.5']);

        $this->getJson('/api/v1/sales/config')->assertUnprocessable()
            ->assertJsonValidationErrors('tax_rate');
    }

    public function test_sales_are_idempotent_and_reject_key_reuse_for_a_different_request(): void
    {
        $item = Item::factory()->create(['price' => '5.00']);
        $payload = [
            'idempotency_key' => 'sale-idem-1',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
        ];

        $this->postJson('/api/v1/sales', $payload)->assertCreated();
        $this->postJson('/api/v1/sales', $payload)->assertOk();
        $this->assertDatabaseCount('sales', 1);

        $this->postJson('/api/v1/sales', array_merge($payload, [
            'items' => [['item_id' => $item->id, 'quantity' => 2]],
        ]))->assertStatus(409);
        $this->assertDatabaseCount('sales', 1);
    }

    public function test_unavailable_products_are_rejected_without_partial_sales(): void
    {
        $available = Item::factory()->create();
        $unavailable = Item::factory()->unavailable()->create();

        $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'sale-unavailable-1',
            'items' => [
                ['item_id' => $available->id, 'quantity' => 1],
                ['item_id' => $unavailable->id, 'quantity' => 1],
            ],
        ])->assertStatus(422)->assertJsonValidationErrors(['item_id'], 'errors');

        $this->assertDatabaseCount('sales', 0);
        $this->assertDatabaseCount('sale_items', 0);
    }

    public function test_sale_items_can_be_added_once_before_payment_and_recalculate_totals(): void
    {
        $firstItem = Item::factory()->create(['name' => 'First', 'price' => '10.00']);
        $secondItem = Item::factory()->create(['name' => 'Second', 'price' => '5.00']);
        $sale = $this->createSale($firstItem);
        $payload = [
            'idempotency_key' => 'sale-item-add-1',
            'item_id' => $secondItem->id,
            'quantity' => 2,
            'price' => '0.01',
        ];

        $this->postJson("/api/v1/sales/{$sale->id}/items", $payload)->assertCreated()
            ->assertJsonPath('data.subtotal', '20.00')
            ->assertJsonPath('data.tax_amount', '1.50')
            ->assertJsonPath('data.grand_total', '21.50')
            ->assertJsonPath('data.items.1.unit_price', '5.00');
        $this->postJson("/api/v1/sales/{$sale->id}/items", $payload)->assertOk();
        $this->assertCount(2, $sale->saleItems()->get());

        $this->postJson("/api/v1/sales/{$sale->id}/payments", [
            'idempotency_key' => 'sale-item-add-paid',
            'payment_method' => Payment::METHOD_CARD,
            'amount' => '21.50',
        ])->assertCreated();
        $this->postJson("/api/v1/sales/{$sale->id}/items", array_merge($payload, [
            'idempotency_key' => 'sale-item-add-after-payment',
        ]))->assertStatus(409);
    }

    public function test_sales_and_invoices_are_scoped_to_the_current_shop(): void
    {
        $otherShopId = DB::table('shops')->insertGetId([
            'name' => 'Other Shop',
            'currency' => 'USD',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $otherSale = Sale::factory()->create(['shop_id' => $otherShopId]);

        $this->getJson("/api/v1/sales/{$otherSale->id}")->assertNotFound();
        $this->postJson("/api/v1/sales/{$otherSale->id}/invoice")->assertNotFound();
    }

    public function test_cash_change_partial_payment_and_overpayment_are_handled_server_side(): void
    {
        $item = Item::factory()->create(['price' => '10.00']);
        $sale = $this->createSale($item);

        $cash = $this->postJson("/api/v1/sales/{$sale->id}/payments", [
            'idempotency_key' => 'payment-cash-1',
            'payment_method' => Payment::METHOD_CASH,
            'tendered_amount' => '12.50',
        ])->assertCreated()
            ->assertJsonPath('data.amount_applied', '10.75')
            ->assertJsonPath('data.change_amount', '1.75');

        $this->assertSame(Sale::PAYMENT_STATUS_PAID, $sale->fresh()->payment_status);
        $this->assertDatabaseHas('payments', ['id' => $cash->json('data.id'), 'sale_id' => $sale->id]);

        $secondSale = $this->createSale($item);
        $this->postJson("/api/v1/sales/{$secondSale->id}/payments", [
            'idempotency_key' => 'payment-over-1',
            'payment_method' => Payment::METHOD_CARD,
            'amount' => '11.00',
        ])->assertStatus(422)->assertJsonValidationErrors(['amount'], 'errors');

        $this->postJson("/api/v1/sales/{$secondSale->id}/payments", [
            'idempotency_key' => 'payment-part-1',
            'payment_method' => Payment::METHOD_MOBILE,
            'amount' => '4.00',
        ])->assertCreated();
        $this->assertSame(Sale::PAYMENT_STATUS_PARTIALLY_PAID, $secondSale->fresh()->payment_status);

        $this->postJson("/api/v1/sales/{$secondSale->id}/payments", [
            'idempotency_key' => 'payment-part-2',
            'payment_method' => Payment::METHOD_CARD,
            'amount' => '6.75',
        ])->assertCreated();
        $this->assertSame(Sale::PAYMENT_STATUS_PAID, $secondSale->fresh()->payment_status);
        $this->assertCount(2, $secondSale->payments()->get());
    }

    public function test_duplicate_payment_and_refund_submissions_do_not_duplicate_records(): void
    {
        $item = Item::factory()->create(['price' => '10.00']);
        $sale = $this->createSale($item);
        $paymentPayload = [
            'idempotency_key' => 'payment-repeat-1',
            'payment_method' => Payment::METHOD_CARD,
            'amount' => '10.75',
        ];

        $payment = $this->postJson("/api/v1/sales/{$sale->id}/payments", $paymentPayload)->assertCreated();
        $this->postJson("/api/v1/sales/{$sale->id}/payments", $paymentPayload)->assertOk();
        $this->assertDatabaseCount('payments', 1);

        $refundPayload = [
            'idempotency_key' => 'refund-repeat-1',
            'payment_id' => $payment->json('data.id'),
            'amount' => '3.00',
            'reason' => 'Customer return',
        ];
        $this->postJson("/api/v1/sales/{$sale->id}/refunds", $refundPayload)->assertCreated();
        $this->postJson("/api/v1/sales/{$sale->id}/refunds", $refundPayload)->assertOk();
        $this->assertDatabaseCount('refunds', 1);

        $this->postJson("/api/v1/sales/{$sale->id}/refunds", array_merge($refundPayload, [
            'idempotency_key' => 'refund-too-large-1',
            'amount' => '8.00',
        ]))->assertStatus(422)->assertJsonValidationErrors(['amount'], 'errors');
    }

    public function test_employee_with_refund_permission_can_refund_their_sale(): void
    {
        $item = Item::factory()->create(['price' => '10.00']);
        $sale = $this->createSale($item);
        $payment = $this->postJson("/api/v1/sales/{$sale->id}/payments", [
            'idempotency_key' => 'refund-employee-payment-1',
            'payment_method' => Payment::METHOD_CARD,
            'amount' => '10.75',
        ])->assertCreated();
        $employee = Employee::factory()->withLogin()->withPermissions(['refunds_insert'])->create();
        $sale->update(['employee_id' => $employee->id]);
        Sanctum::actingAs($employee->user);

        $this->postJson("/api/v1/sales/{$sale->id}/refunds", [
            'idempotency_key' => 'refund-employee-1',
            'payment_id' => $payment->json('data.id'),
            'amount' => '2.00',
            'reason' => 'Customer return',
        ])->assertCreated();

        $this->assertDatabaseHas('refunds', [
            'sale_id' => $sale->id,
            'processed_by' => $employee->user->id,
            'amount' => '2.00',
        ]);
    }

    public function test_refunds_require_permission_and_cannot_use_another_sales_payment(): void
    {
        $item = Item::factory()->create(['price' => '10.00']);
        $sale = $this->createSale($item);
        $payment = $this->postJson("/api/v1/sales/{$sale->id}/payments", [
            'idempotency_key' => 'payment-refund-auth-1',
            'payment_method' => Payment::METHOD_CARD,
            'amount' => '10.75',
        ])->assertCreated();

        $otherSale = $this->createSale($item);
        $admin = User::factory()->create();
        $admin->forceFill(['role' => 'guest'])->save();
        Sanctum::actingAs($admin);

        $payload = [
            'idempotency_key' => 'refund-guest-1',
            'payment_id' => $payment->json('data.id'),
            'amount' => '1.00',
            'reason' => 'Unauthorized test',
        ];
        $this->postJson("/api/v1/sales/{$sale->id}/refunds", $payload)->assertForbidden();

        Sanctum::actingAs(User::where('role', User::ROLE_ADMIN)->firstOrFail());
        $payload['idempotency_key'] = 'refund-other-sale-1';
        $this->postJson("/api/v1/sales/{$otherSale->id}/refunds", $payload)->assertNotFound();
    }

    public function test_invoice_snapshots_shop_customer_and_sale_details_and_is_unique(): void
    {
        $item = Item::factory()->create(['name' => 'Baked Rice', 'price' => '10.00']);
        Storage::disk('public')->put('shop/logo.png', 'original-logo');
        $this->shop->forceFill(['logo' => 'shop/logo.png'])->save();
        $sale = $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'sale-invoice-1',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
            'customer_name' => 'Invoice Customer',
        ])->assertCreated()->json('data');

        $response = $this->postJson("/api/v1/sales/{$sale['id']}/invoice")->assertCreated()
            ->assertJsonPath('data.shop_name', 'Original Shop')
            ->assertJsonPath('data.shop_address', '10 Original Street')
            ->assertJsonPath('data.customer_name', 'Invoice Customer')
            ->assertJsonPath('data.sale.items.0.product_name', 'Baked Rice');
        $logoSnapshotPath = $response->json('data.logo_snapshot_path');
        $this->assertNotEmpty($logoSnapshotPath);
        $this->assertSame('original-logo', Storage::disk('local')->get($logoSnapshotPath));

        $this->shop->update(['name' => 'Updated Shop', 'address' => 'Updated Address']);
        $item->update(['name' => 'Updated Product', 'price' => '99.00']);
        Storage::disk('public')->put('shop/logo.png', 'updated-logo');

        $this->postJson("/api/v1/sales/{$sale['id']}/invoice")->assertOk()
            ->assertJsonPath('data.invoice_number', $response->json('data.invoice_number'))
            ->assertJsonPath('data.shop_name', 'Original Shop')
            ->assertJsonPath('data.sale.items.0.product_name', 'Baked Rice')
            ->assertJsonPath('data.sale.items.0.unit_price', '10.00');
        $this->assertSame('original-logo', Storage::disk('local')->get($logoSnapshotPath));

        $this->assertDatabaseCount('invoices', 1);
        $this->getJson('/api/v1/invoices?payment_status=unpaid')->assertOk()
            ->assertJsonPath('meta.total', 1);
        $this->getJson('/api/v1/sales')->assertOk()->assertJsonPath('meta.total', 1);
    }

    private function createSale(Item $item): Sale
    {
        $key = 'sale-helper-'.bin2hex(random_bytes(6));
        $response = $this->postJson('/api/v1/sales', [
            'idempotency_key' => $key,
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
        ])->assertCreated();

        return Sale::findOrFail($response->json('data.id'));
    }
}
