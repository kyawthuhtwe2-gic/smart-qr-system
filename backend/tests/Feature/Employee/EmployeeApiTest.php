<?php

namespace Tests\Feature\Employee;

use App\Models\Employee;
use App\Models\Item;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EmployeeApiTest extends TestCase
{
    use RefreshDatabase;

    private Shop $shop;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Shop::factory()->create(['package_key' => Shop::PACKAGE_DOUBLE_GOLD]);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_gold_package_is_denied_employee_routes(): void
    {
        $this->shop->update(['package_key' => Shop::PACKAGE_GOLD]);

        $this->getJson('/api/v1/employees')->assertForbidden();
        $this->postJson('/api/v1/employees', ['name' => 'Aye'])->assertForbidden();
    }

    public function test_employee_crud_and_delete_guard(): void
    {
        $id = $this->postJson('/api/v1/employees', ['name' => 'Aye', 'permissions' => ['sales', 'sales_history'], 'phone' => '0911', 'email' => 'aye@example.com', 'password' => 'secret-pass-1'])
            ->assertCreated()
            ->assertJsonPath('data.is_active', true)
            ->json('data.id');

        $this->postJson('/api/v1/employees', ['name' => 'Aye', 'permissions' => ['sales', 'sales_history'], 'email' => 'other@example.com', 'password' => 'secret-pass-1'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');

        $this->putJson("/api/v1/employees/{$id}", ['name' => 'Aye Aye', 'is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->getJson('/api/v1/employees?search=Aye')->assertOk()->assertJsonCount(1, 'data');

        $this->deleteJson("/api/v1/employees/{$id}")->assertOk();
        $this->assertSoftDeleted('employees', ['id' => $id]);
    }

    public function test_sale_records_employee_and_history_can_filter_by_employee(): void
    {
        $employee = Employee::factory()->create(['name' => 'Moe']);
        $item = Item::factory()->create(['price' => '5.00', 'stock_quantity' => 10]);

        $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'sale-with-employee-1',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
            'employee_id' => $employee->id,
        ])->assertSuccessful()
            ->assertJsonPath('data.employee_name', 'Moe');

        $this->getJson("/api/v1/sales?employee_id={$employee->id}")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/sales?search=Moe')->assertOk()->assertJsonCount(1, 'data');

        $this->deleteJson("/api/v1/employees/{$employee->id}")->assertUnprocessable();
    }

    public function test_inactive_employee_cannot_be_assigned_to_a_sale(): void
    {
        $employee = Employee::factory()->create(['is_active' => false]);
        $item = Item::factory()->create(['price' => '5.00', 'stock_quantity' => 10]);

        $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'sale-with-inactive-employee',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
            'employee_id' => $employee->id,
        ])->assertUnprocessable()->assertJsonValidationErrors('employee_id');
    }
}
