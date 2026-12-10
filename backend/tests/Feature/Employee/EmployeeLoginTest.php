<?php

namespace Tests\Feature\Employee;

use App\Models\Employee;
use App\Models\Item;
use App\Models\Sale;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EmployeeLoginTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Shop::factory()->create(['package_key' => Shop::PACKAGE_DOUBLE_GOLD]);
    }

    private function employeeWithLogin(string $name = 'Moe'): Employee
    {
        return Employee::factory()->withLogin()->create(['name' => $name]);
    }

    public function test_admin_creates_a_employee_with_a_login_that_can_sign_in(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/v1/employees', ['name' => 'Aye', 'permissions' => ['sales', 'sales_history'], 'email' => 'aye@example.com', 'password' => 'secret-pass-1'])
            ->assertCreated()
            ->assertJsonPath('data.email', 'aye@example.com');

        $this->assertDatabaseHas('users', ['email' => 'aye@example.com', 'role' => User::ROLE_EMPLOYEE]);

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/v1/auth/login', ['email' => 'aye@example.com', 'password' => 'secret-pass-1'])
            ->assertOk()
            ->assertJsonPath('data.user.role', 'employee');
    }

    public function test_employee_requires_email_and_password_on_create(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/v1/employees', ['name' => 'No Login', 'permissions' => ['sales', 'sales_history']])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_inactive_employee_cannot_sign_in(): void
    {
        $employee = $this->employeeWithLogin();
        $employee->update(['is_active' => false]);

        $this->postJson('/api/v1/auth/login', ['email' => $employee->user->email, 'password' => 'password'])
            ->assertUnauthorized();
    }

    public function test_staff_can_use_sales_but_not_warehouse_or_expenses(): void
    {
        $employee = $this->employeeWithLogin();
        Sanctum::actingAs($employee->user);

        $this->getJson('/api/v1/sales')->assertOk();
        $this->getJson('/api/v1/invoices')->assertOk();
        $this->getJson('/api/v1/warehouse/expenses')->assertForbidden();
        $this->getJson('/api/v1/warehouse/stock')->assertForbidden();
        $this->getJson('/api/v1/warehouse/purchases')->assertForbidden();
        $this->getJson('/api/v1/items')->assertOk();
        $this->getJson('/api/v1/categories')->assertOk();

        $this->getJson('/api/v1/employees')->assertForbidden();
        $this->getJson('/api/v1/suppliers')->assertForbidden();
        $this->getJson('/api/v1/reports/sales')->assertForbidden();
        $this->getJson('/api/v1/dashboard')->assertForbidden();
        $this->getJson('/api/v1/settings/package')->assertForbidden();
        $this->postJson('/api/v1/categories', ['name' => 'Hacked'])->assertForbidden();
    }

    public function test_employee_sales_are_recorded_as_theirs_and_visible_only_to_them(): void
    {
        $moe = $this->employeeWithLogin('Moe');
        $kyaw = $this->employeeWithLogin('Kyaw');
        $item = Item::factory()->create(['price' => '5.00', 'stock_quantity' => 10]);

        Sanctum::actingAs($moe->user);
        $saleId = $this->postJson('/api/v1/sales', [
            'idempotency_key' => 'moe-sale-1',
            'items' => [['item_id' => $item->id, 'quantity' => 1]],
            'employee_id' => $kyaw->id,
        ])->assertSuccessful()->assertJsonPath('data.employee_name', 'Moe')->json('data.id');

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

        $this->assertSame(1, Sale::query()->where('employee_id', $moe->id)->count());
    }

    public function test_view_only_refund_permission_does_not_allow_recording_refunds(): void
    {
        $moe = Employee::factory()->withLogin()->withPermissions(['refunds'])->create();
        Sanctum::actingAs($moe->user);

        $this->postJson('/api/v1/sales/1/refunds', [])->assertForbidden();
    }

    public function test_employee_token_is_revoked_when_the_employee_is_deactivated(): void
    {
        $employee = $this->employeeWithLogin();
        $employee->user->createToken('test');

        Sanctum::actingAs(User::factory()->create());
        $this->putJson("/api/v1/employees/{$employee->id}", ['name' => $employee->name, 'is_active' => false])->assertOk();

        $this->assertSame(0, $employee->user->tokens()->count());
    }

    public function test_gold_package_blocks_employee_sales(): void
    {
        Shop::query()->update(['package_key' => Shop::PACKAGE_GOLD]);
        $employee = $this->employeeWithLogin();
        Sanctum::actingAs($employee->user);

        $this->getJson('/api/v1/sales')->assertForbidden();
    }
}
