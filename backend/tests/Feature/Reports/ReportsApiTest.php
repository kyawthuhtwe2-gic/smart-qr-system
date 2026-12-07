<?php

namespace Tests\Feature\Reports;

use App\Models\Item;
use App\Models\Payment;
use App\Models\Sale;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReportsApiTest extends TestCase
{
    use RefreshDatabase;

    private Shop $shop;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Shop::factory()->create([
            'package_key' => Shop::PACKAGE_DOUBLE_GOLD,
            'tax_rate' => '0.0000',
            'currency' => 'USD',
        ]);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_gold_package_is_denied_reports_without_affecting_gold_features(): void
    {
        $this->shop->forceFill(['package_key' => Shop::PACKAGE_GOLD])->save();

        $this->getJson('/api/v1/reports/dashboard')->assertForbidden()
            ->assertJsonPath('success', false);
        $this->getJson('/api/v1/reports/invoices')->assertForbidden();
        $this->getJson('/api/v1/reports/refunds')->assertForbidden();
        $this->getJson('/api/v1/categories')->assertOk();
    }

    public function test_reports_calculate_financials_invoice_status_and_snapshot_products(): void
    {
        $item = Item::factory()->create(['name' => 'Historical Noodles', 'price' => '10.00']);
        $saleOne = $this->paidSale($item, Payment::METHOD_CASH, 'report-sale-cash');
        $saleTwo = $this->paidSale($item, Payment::METHOD_CARD, 'report-sale-card');

        $cashPayment = $saleOne->payments()->firstOrFail();
        $cardPayment = $saleTwo->payments()->firstOrFail();

        $this->postJson("/api/v1/sales/{$saleOne->id}/invoice")->assertCreated();
        $this->postJson("/api/v1/sales/{$saleTwo->id}/invoice")->assertCreated();
        $this->postJson("/api/v1/sales/{$saleOne->id}/refunds", [
            'idempotency_key' => 'report-refund-cash',
            'payment_id' => $cashPayment->id,
            'amount' => '2.00',
            'reason' => 'Cash return',
        ])->assertCreated();
        $this->postJson("/api/v1/sales/{$saleTwo->id}/refunds", [
            'idempotency_key' => 'report-refund-card',
            'payment_id' => $cardPayment->id,
            'amount' => '1.00',
            'reason' => 'Card return',
        ])->assertCreated();

        $item->update(['name' => 'Current Noodles', 'price' => '99.00']);

        $this->getJson('/api/v1/reports/dashboard?period=today')->assertOk()
            ->assertJsonPath('data.summary.completed_sales', 2)
            ->assertJsonPath('data.summary.gross_sales', '20.00')
            ->assertJsonPath('data.summary.refunds', '3.00')
            ->assertJsonPath('data.summary.net_revenue', '17.00')
            ->assertJsonPath('data.summary.cash_applied', '10.00')
            ->assertJsonPath('data.summary.cash_refunds', '2.00')
            ->assertJsonPath('data.summary.net_cash_retained', '8.00')
            ->assertJsonPath('data.summary.total_invoices', 2)
            ->assertJsonPath('data.summary.paid_invoices', 2);

        $this->getJson('/api/v1/reports/products?period=today')->assertOk()
            ->assertJsonPath('data.0.product_name', 'Historical Noodles')
            ->assertJsonPath('data.0.gross_item_sales', '20.00')
            ->assertJsonPath('data.0.quantity_sold', 2);

        $this->getJson('/api/v1/reports/invoices?period=today&payment_status=paid')->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('summary.total_invoices', '2');

        $this->getJson('/api/v1/reports/weekly?period=today')->assertOk()
            ->assertJsonPath('data.best_selling_products.0.product_name', 'Historical Noodles')
            ->assertJsonPath('data.data.0.completed_sales', 2);
        $this->getJson('/api/v1/reports/monthly?period=this_month')->assertOk()
            ->assertJsonPath('data.comparison.current_completed_sales', 2)
            ->assertJsonPath('data.refund_summary.refund_amount', '3.00')
            ->assertJsonPath('data.best_selling_products.0.product_name', 'Historical Noodles');

        $this->getJson('/api/v1/sales/'.$saleOne->id)->assertOk()
            ->assertJsonPath('data.cash_applied', '10.00')
            ->assertJsonPath('data.cash_tendered', '10.00')
            ->assertJsonPath('data.refund_amount', '2.00');

        $this->getJson('/api/v1/reports/refunds?period=today')->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.status', 'processed')
            ->assertJsonPath('data.0.payment_amount', '10.00')
            ->assertJsonPath('data.0.processed_by_name', User::first()->name);

        $this->getJson('/api/v1/reports/sales?period=custom&start_date=2020-01-01&end_date=2020-01-02')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);
    }

    public function test_unpaid_sales_are_excluded_from_revenue_and_product_analytics(): void
    {
        $item = Item::factory()->create(['price' => '25.00']);
        $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'report-unpaid-sale',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
        ])->assertCreated();

        $this->getJson('/api/v1/reports/dashboard?period=today')->assertOk()
            ->assertJsonPath('data.summary.completed_sales', 0)
            ->assertJsonPath('data.summary.gross_sales', '0.00');
        $this->getJson('/api/v1/reports/products?period=today')->assertOk()
            ->assertJsonPath('meta.total', 0)
            ->assertJsonPath('summary.gross_item_sales', '0.00');
    }

    public function test_reports_are_shop_scoped_and_exports_are_available(): void
    {
        $item = Item::factory()->create(['price' => '5.00']);
        $this->paidSale($item, Payment::METHOD_CASH, 'report-scope-local');

        $otherShopId = DB::table('shops')->insertGetId([
            'name' => 'Other Shop',
            'currency' => 'USD',
            'package_key' => Shop::PACKAGE_DOUBLE_GOLD,
            'tax_rate' => '0.0000',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        Sale::factory()->create([
            'shop_id' => $otherShopId,
            'payment_status' => Sale::PAYMENT_STATUS_PAID,
        ]);

        $this->getJson('/api/v1/reports/sales?period=today')->assertOk()
            ->assertJsonPath('meta.total', 1);
        $this->get('/api/v1/reports/export?report=sales&format=pdf&period=today')
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->get('/api/v1/reports/export?report=sales&format=xlsx&period=today')
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }

    private function paidSale(Item $item, string $method, string $key): Sale
    {
        $saleResponse = $this->postJson('/api/v1/sales', [
            'idempotency_key' => $key,
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
        ])->assertCreated();
        $saleId = $saleResponse->json('data.id');
        $paymentPayload = [
            'idempotency_key' => $key.'-payment',
            'payment_method' => $method,
        ];

        if ($method === Payment::METHOD_CASH) {
            $paymentPayload['tendered_amount'] = '10.00';
        } else {
            $paymentPayload['amount'] = '10.00';
        }

        $this->postJson("/api/v1/sales/{$saleId}/payments", $paymentPayload)->assertCreated();

        return Sale::findOrFail($saleId);
    }
}
