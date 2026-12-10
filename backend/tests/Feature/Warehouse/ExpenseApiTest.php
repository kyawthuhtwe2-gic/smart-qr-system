<?php

namespace Tests\Feature\Warehouse;

use App\Models\Expense;
use App\Models\Item;
use App\Models\Purchase;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ExpenseApiTest extends TestCase
{
    use RefreshDatabase;

    private Shop $shop;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Shop::factory()->create(['package_key' => Shop::PACKAGE_DOUBLE_GOLD]);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_gold_package_is_denied_expense_routes(): void
    {
        $this->shop->update(['package_key' => Shop::PACKAGE_GOLD]);

        $this->getJson('/api/v1/warehouse/expenses')->assertForbidden();
        $this->getJson('/api/v1/reports/profit')->assertForbidden();
    }

    public function test_expense_crud(): void
    {
        $id = $this->postJson('/api/v1/warehouse/expenses', [
            'type' => 'debit',
            'category' => 'Rent',
            'amount' => '250.5',
            'expense_date' => now()->toDateString(),
        ])->assertCreated()->assertJsonPath('data.amount', '250.50')->json('data.id');

        $this->postJson('/api/v1/warehouse/expenses', ['type' => 'debit', 'category' => 'Bad', 'amount' => '0', 'expense_date' => now()->toDateString()])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('amount');

        $this->putJson("/api/v1/warehouse/expenses/{$id}", [
            'type' => 'credit',
            'category' => 'Loan',
            'amount' => '300',
            'expense_date' => now()->toDateString(),
        ])->assertOk()->assertJsonPath('data.type', 'credit');

        $this->getJson('/api/v1/warehouse/expenses?search=Rent')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/warehouse/expenses/categories')->assertOk();

        $this->deleteJson("/api/v1/warehouse/expenses/{$id}")->assertOk();
        $this->assertDatabaseMissing('expenses', ['id' => $id]);
    }

    public function test_profit_counts_cost_of_goods_sold_not_stock_bought(): void
    {
        $item = Item::factory()->create();

        // 10 units bought at 3.00 each = 30.00 of stock, only 2 of them sold.
        $purchase = Purchase::factory()->create(['total_cost' => '30.00']);
        $purchase->purchaseItems()->create(['item_id' => $item->id, 'quantity' => 10, 'unit_cost' => '3.00', 'line_total' => '30.00']);
        $laterPurchase = Purchase::factory()->create([
            'purchased_at' => now()->addDay()->toDateString(),
            'total_cost' => '90.00',
        ]);
        $laterPurchase->purchaseItems()->create(['item_id' => $item->id, 'quantity' => 10, 'unit_cost' => '9.00', 'line_total' => '90.00']);

        $sale = Sale::factory()->create(['payment_status' => Sale::PAYMENT_STATUS_PAID, 'subtotal' => '20.00', 'grand_total' => '20.00']);
        SaleItem::factory()->create(['sale_id' => $sale->id, 'item_id' => $item->id, 'quantity' => 2, 'unit_price_snapshot' => '10.00', 'line_total' => '20.00']);

        Expense::factory()->create(['amount' => '4.00']);
        Expense::factory()->create(['amount' => '5.00', 'type' => Expense::TYPE_CREDIT]);

        // 20.00 sales - 6.00 cost of 2 units + 5.00 credit - 4.00 debit = 15.00
        $this->getJson('/api/v1/reports/profit?period=today')
            ->assertOk()
            ->assertJsonPath('summary.revenue', '20.00')
            ->assertJsonPath('summary.cogs', '6.00')
            ->assertJsonPath('summary.credits', '5.00')
            ->assertJsonPath('summary.expenses', '4.00')
            ->assertJsonPath('summary.stock_bought', '30.00')
            ->assertJsonPath('summary.unpriced_items', 0)
            ->assertJsonPath('summary.profit', '15.00');
    }

    public function test_profit_flags_sold_items_that_have_no_purchase_cost(): void
    {
        $item = Item::factory()->create();
        $sale = Sale::factory()->create(['payment_status' => Sale::PAYMENT_STATUS_PAID, 'subtotal' => '10.00', 'grand_total' => '10.00']);
        SaleItem::factory()->create(['sale_id' => $sale->id, 'item_id' => $item->id, 'quantity' => 1, 'line_total' => '10.00']);

        $this->getJson('/api/v1/reports/profit?period=today')
            ->assertOk()
            ->assertJsonPath('summary.cogs', '0.00')
            ->assertJsonPath('summary.unpriced_items', 1)
            ->assertJsonPath('summary.profit', '10.00');
    }

    public function test_expense_report_and_exports(): void
    {
        Expense::factory()->create(['amount' => '15.00']);
        Expense::factory()->create(['amount' => '5.00', 'type' => Expense::TYPE_CREDIT]);

        $this->getJson('/api/v1/reports/expenses?period=today')
            ->assertOk()
            ->assertJsonPath('summary.total_debit', '15.00')
            ->assertJsonPath('summary.sales_revenue', '0.00')
            ->assertJsonPath('summary.other_credit', '5.00')
            ->assertJsonPath('summary.total_credit', '5.00');

        foreach (['profit', 'expenses'] as $report) {
            foreach (['xlsx', 'pdf'] as $format) {
                $this->get("/api/v1/reports/export?report={$report}&format={$format}&period=today")->assertOk();
            }
        }
    }
}
