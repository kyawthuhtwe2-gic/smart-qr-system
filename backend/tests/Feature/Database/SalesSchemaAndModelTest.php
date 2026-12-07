<?php

namespace Tests\Feature\Database;

use App\Models\Category;
use App\Models\Invoice;
use App\Models\Item;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SalesSchemaAndModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_shop_defaults_to_gold_and_zero_tax_without_changing_existing_gold_data(): void
    {
        $shop = Shop::factory()->create(['name' => 'Existing Shop']);
        $category = Category::factory()->create(['name' => 'Existing Category']);
        $item = Item::factory()->create(['category_id' => $category->id, 'name' => 'Existing Item']);

        $shop->refresh();

        $this->assertSame('gold', $shop->package_key);
        $this->assertSame('0.0000', $shop->tax_rate);
        $this->assertSame('Existing Shop', Shop::current()->name);
        $this->assertSame('Existing Category', Category::findOrFail($category->id)->name);
        $this->assertSame('Existing Item', Item::findOrFail($item->id)->name);
        $this->assertTrue(Schema::hasColumns('shops', ['package_key', 'tax_rate']));
    }

    public function test_package_is_not_mass_assignable_but_can_be_set_by_trusted_command(): void
    {
        $shop = Shop::factory()->create();
        $shop->fill(['package_key' => 'double_gold']);
        $this->assertSame('gold', $shop->fresh()->package_key);

        $this->artisan('shop:package double_gold')->assertExitCode(0);
        $this->assertSame('double_gold', $shop->fresh()->package_key);
    }

    public function test_shop_settings_api_cannot_upgrade_the_package(): void
    {
        $shop = Shop::factory()->create();
        Sanctum::actingAs(User::factory()->create());

        $this->putJson('/api/v1/settings/shop', [
            'name' => 'Updated Shop',
            'currency' => 'USD',
            'package_key' => 'double_gold',
        ])->assertOk();

        $this->assertSame('gold', $shop->fresh()->package_key);
        $this->assertSame('Updated Shop', $shop->fresh()->name);
    }

    public function test_sales_and_related_models_preserve_decimal_values_and_relationships(): void
    {
        $shop = Shop::factory()->create(['package_key' => 'double_gold', 'tax_rate' => '7.2500']);
        $sale = Sale::factory()->create([
            'shop_id' => $shop->id,
            'subtotal' => '123456789.99',
            'tax_rate' => '7.2500',
            'grand_total' => '132407407.26',
        ]);
        $category = Category::factory()->create();
        $item = Item::factory()->create(['category_id' => $category->id]);
        $saleItem = SaleItem::factory()->create([
            'sale_id' => $sale->id,
            'item_id' => $item->id,
            'category_id' => $category->id,
            'product_name_snapshot' => 'Snapshot Product',
            'category_name_snapshot' => 'Snapshot Category',
            'unit_price_snapshot' => '123456789.99',
            'quantity' => 1,
            'line_total' => '123456789.99',
        ]);
        $firstPayment = Payment::factory()->create([
            'sale_id' => $sale->id,
            'amount_applied' => '25.10',
        ]);
        $secondPayment = Payment::factory()->create([
            'sale_id' => $sale->id,
            'payment_method' => Payment::METHOD_CARD,
            'amount_applied' => '74.90',
        ]);

        $this->assertSame('123456789.99', $sale->fresh()->subtotal);
        $this->assertSame('7.2500', $sale->fresh()->tax_rate);
        $this->assertTrue($shop->sales()->whereKey($sale->id)->exists());
        $this->assertTrue($sale->saleItems()->whereKey($saleItem->id)->exists());
        $this->assertSame('Snapshot Product', $saleItem->fresh()->product_name_snapshot);
        $this->assertTrue($saleItem->fresh()->item->is($item));
        $this->assertTrue($saleItem->fresh()->category->is($category));
        $this->assertCount(2, $sale->payments);
        $this->assertTrue($firstPayment->sale->is($sale));
        $this->assertTrue($secondPayment->sale->is($sale));
        $this->assertInstanceOf(Carbon::class, $firstPayment->paid_at);
    }

    public function test_sale_payment_and_refund_idempotency_keys_are_unique(): void
    {
        $sale = Sale::factory()->create(['idempotency_key' => 'sale-key-1']);
        $payment = Payment::factory()->create([
            'sale_id' => $sale->id,
            'idempotency_key' => 'payment-key-1',
        ]);
        $refund = Refund::factory()->create([
            'sale_id' => $sale->id,
            'payment_id' => $payment->id,
            'idempotency_key' => 'refund-key-1',
        ]);

        foreach ([
            fn () => Sale::factory()->create(['idempotency_key' => 'sale-key-1']),
            fn () => Payment::factory()->create(['idempotency_key' => 'payment-key-1']),
            fn () => Refund::factory()->create(['idempotency_key' => 'refund-key-1']),
        ] as $duplicate) {
            try {
                $duplicate();
                $this->fail('A duplicate idempotency key was accepted.');
            } catch (QueryException) {
                $this->assertTrue(true);
            }
        }

        $this->assertDatabaseHas('refunds', ['id' => $refund->id, 'payment_id' => $payment->id]);
    }

    public function test_one_invoice_per_sale_and_unique_invoice_numbers_are_enforced(): void
    {
        $sale = Sale::factory()->create();
        $invoice = Invoice::factory()->create([
            'sale_id' => $sale->id,
            'invoice_number' => 'INV-UNIQUE-001',
        ]);

        $this->assertTrue($sale->fresh()->invoice->is($invoice));

        try {
            Invoice::factory()->create([
                'sale_id' => $sale->id,
                'invoice_number' => 'INV-UNIQUE-002',
            ]);
            $this->fail('A second invoice for one sale was accepted.');
        } catch (QueryException) {
            $this->assertSame(1, Invoice::where('sale_id', $sale->id)->count());
        }

        $anotherSale = Sale::factory()->create();
        try {
            Invoice::factory()->create([
                'sale_id' => $anotherSale->id,
                'invoice_number' => 'INV-UNIQUE-001',
            ]);
            $this->fail('A duplicate invoice number was accepted.');
        } catch (QueryException) {
            $this->assertSame(1, Invoice::where('invoice_number', 'INV-UNIQUE-001')->count());
        }
    }

    public function test_refund_relationships_and_financial_delete_restrictions(): void
    {
        $sale = Sale::factory()->create();
        $payment = Payment::factory()->create(['sale_id' => $sale->id]);
        $admin = User::factory()->create();
        $refund = Refund::factory()->create([
            'sale_id' => $sale->id,
            'payment_id' => $payment->id,
            'processed_by' => $admin->id,
            'amount' => '3.25',
        ]);
        Invoice::factory()->create(['sale_id' => $sale->id]);

        $this->assertSame('3.25', $refund->fresh()->amount);
        $this->assertTrue($refund->sale->is($sale));
        $this->assertTrue($refund->payment->is($payment));
        $this->assertTrue($refund->processedBy->is($admin));
        $this->assertTrue($admin->processedRefunds()->whereKey($refund->id)->exists());

        try {
            $sale->delete();
            $this->fail('A sale with financial records was deleted.');
        } catch (QueryException) {
            $this->assertDatabaseHas('sales', ['id' => $sale->id]);
        }

        try {
            $sale->shop->delete();
            $this->fail('A shop with financial records was deleted.');
        } catch (QueryException) {
            $this->assertDatabaseHas('shops', ['id' => $sale->shop_id]);
        }

        try {
            $payment->delete();
            $this->fail('A payment referenced by a refund was deleted.');
        } catch (QueryException) {
            $this->assertDatabaseHas('payments', ['id' => $payment->id]);
        }
    }

    public function test_refund_cannot_reference_a_payment_from_another_sale(): void
    {
        $sale = Sale::factory()->create();
        $otherSale = Sale::factory()->create();
        $payment = Payment::factory()->create(['sale_id' => $otherSale->id]);

        $this->expectException(QueryException::class);
        Refund::query()->create([
            'sale_id' => $sale->id,
            'payment_id' => $payment->id,
            'amount' => '1.00',
            'reason' => 'Wrong sale reference',
            'idempotency_key' => 'refund-wrong-sale',
            'processed_by' => User::factory()->create()->id,
            'refunded_at' => now(),
        ]);
    }

    public function test_product_and_category_deletion_preserves_sale_item_snapshots(): void
    {
        $category = Category::factory()->create();
        $item = Item::factory()->create([
            'category_id' => $category->id,
            'name' => 'Original Product',
        ]);
        $saleItem = SaleItem::factory()->create([
            'item_id' => $item->id,
            'category_id' => $category->id,
            'product_name_snapshot' => 'Original Product',
            'category_name_snapshot' => 'Original Category',
        ]);

        $item->forceDelete();
        $category->forceDelete();

        $saleItem->refresh();
        $this->assertNull($saleItem->item_id);
        $this->assertNull($saleItem->category_id);
        $this->assertSame('Original Product', $saleItem->product_name_snapshot);
        $this->assertSame('Original Category', $saleItem->category_name_snapshot);
    }
}
