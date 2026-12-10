<?php

namespace Tests\Feature\Warehouse;

use App\Models\Expense;
use App\Models\Purchase;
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
            'title' => 'Rent',
            'category' => 'Premises',
            'amount' => '250.5',
            'expense_date' => now()->toDateString(),
        ])->assertCreated()->assertJsonPath('data.amount', '250.50')->json('data.id');

        $this->postJson('/api/v1/warehouse/expenses', ['type' => 'debit', 'title' => 'Bad', 'amount' => '0', 'expense_date' => now()->toDateString()])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('amount');

        $this->putJson("/api/v1/warehouse/expenses/{$id}", [
            'type' => 'credit',
            'title' => 'Rent May',
            'amount' => '300',
            'expense_date' => now()->toDateString(),
        ])->assertOk()->assertJsonPath('data.type', 'credit');

        $this->getJson('/api/v1/warehouse/expenses?search=Rent')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/warehouse/expenses/categories')->assertOk();

        $this->deleteJson("/api/v1/warehouse/expenses/{$id}")->assertOk();
        $this->assertDatabaseMissing('expenses', ['id' => $id]);
    }

    public function test_profit_report_subtracts_purchases_and_expenses_and_exports(): void
    {
        Purchase::factory()->create(['total_cost' => '40.00']);
        Expense::factory()->create(['amount' => '15.00']);
        Expense::factory()->create(['amount' => '5.00', 'type' => Expense::TYPE_CREDIT]);

        $this->getJson('/api/v1/reports/profit?period=today')
            ->assertOk()
            ->assertJsonPath('summary.revenue', '0.00')
            ->assertJsonPath('summary.purchases', '40.00')
            ->assertJsonPath('summary.expenses', '15.00')
            ->assertJsonPath('summary.credits', '5.00')
            ->assertJsonPath('summary.profit', '-50.00');

        $this->getJson('/api/v1/reports/expenses?period=today')
            ->assertOk()
            ->assertJsonPath('summary.total_debit', '15.00')
            ->assertJsonPath('summary.sales_revenue', '0.00')
            ->assertJsonPath('summary.total_credit', '5.00');

        foreach (['profit', 'expenses'] as $report) {
            foreach (['xlsx', 'pdf'] as $format) {
                $this->get("/api/v1/reports/export?report={$report}&format={$format}&period=today")->assertOk();
            }
        }
    }
}
