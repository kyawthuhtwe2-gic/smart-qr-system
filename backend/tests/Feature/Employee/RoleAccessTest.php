<?php

namespace Tests\Feature\Employee;

use App\Models\Category;
use App\Models\Employee;
use App\Models\Invoice;
use App\Models\Sale;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoleAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Shop::factory()->create(['package_key' => Shop::PACKAGE_GOLD]);
    }

    /**
     * @param  list<string>  $permissions
     */
    private function actAsEmployee(array $permissions): void
    {
        Sanctum::actingAs(Employee::factory()->withLogin()->withPermissions($permissions)->create()->user);
    }

    public function test_sales_permissions_open_only_sales_and_history(): void
    {
        $this->actAsEmployee(['sales', 'sales_history']);

        $this->getJson('/api/v1/sales')->assertOk();
        $this->getJson('/api/v1/invoices')->assertOk();
        $this->getJson('/api/v1/dashboard')->assertForbidden();
        $this->getJson('/api/v1/warehouse/stock')->assertForbidden();
        $this->getJson('/api/v1/warehouse/expenses')->assertForbidden();
        $this->getJson('/api/v1/suppliers')->assertForbidden();
        $this->getJson('/api/v1/employees')->assertForbidden();
        $this->getJson('/api/v1/reports/sales')->assertForbidden();
    }

    public function test_all_sales_permission_allows_reading_other_employees_sales_and_invoices(): void
    {
        $shop = Shop::query()->firstOrFail();
        $owner = Employee::factory()->withLogin()->withPermissions(['sales', 'sales_history'])->create();
        $otherEmployee = Employee::factory()->create();
        $ownSale = Sale::factory()->create(['shop_id' => $shop->id, 'employee_id' => $owner->id]);
        $otherSale = Sale::factory()->create(['shop_id' => $shop->id, 'employee_id' => $otherEmployee->id]);
        Invoice::factory()->create(['sale_id' => $ownSale->id]);
        $otherInvoice = Invoice::factory()->create(['sale_id' => $otherSale->id]);

        Sanctum::actingAs($owner->user()->firstOrFail());
        $this->getJson('/api/v1/sales')->assertOk()->assertJsonPath('meta.total', 1);
        $this->getJson("/api/v1/sales/{$otherSale->id}")->assertNotFound();
        $this->getJson('/api/v1/invoices')->assertOk()->assertJsonPath('meta.total', 1);
        $this->getJson("/api/v1/invoices/{$otherInvoice->id}")->assertNotFound();

        $allSalesViewer = Employee::factory()->withLogin()->withPermissions(['sales_all', 'sales_history'])->create();
        Sanctum::actingAs($allSalesViewer->user()->firstOrFail());
        $this->getJson('/api/v1/sales')->assertOk()->assertJsonPath('meta.total', 2);
        $this->getJson("/api/v1/sales/{$otherSale->id}")->assertOk();
        $this->getJson('/api/v1/invoices')->assertOk()->assertJsonPath('meta.total', 2);
        $this->getJson("/api/v1/invoices/{$otherInvoice->id}")->assertOk();
        $this->postJson('/api/v1/sales', [])->assertForbidden();
    }

    public function test_each_permission_opens_its_own_area(): void
    {
        $this->actAsEmployee(['warehouse', 'expenses', 'reports', 'employees']);

        $this->getJson('/api/v1/warehouse/stock')->assertOk();
        $this->getJson('/api/v1/suppliers')->assertOk();
        $this->getJson('/api/v1/warehouse/expenses')->assertOk();
        $this->getJson('/api/v1/reports/sales')->assertOk();
        $this->getJson('/api/v1/employees')->assertOk();
        $this->getJson('/api/v1/sales')->assertForbidden();
        $this->getJson('/api/v1/dashboard')->assertForbidden();
        $this->getJson('/api/v1/settings/package')->assertForbidden();
    }

    public function test_package_is_admin_only(): void
    {
        $this->actAsEmployee(['package']);

        $this->getJson('/api/v1/settings/package')->assertForbidden();
    }

    public function test_view_permissions_are_read_only(): void
    {
        $this->actAsEmployee(['dashboard', 'categories', 'items', 'qr_codes', 'shop_settings', 'customize']);

        $this->getJson('/api/v1/dashboard')->assertOk();
        $this->getJson('/api/v1/categories')->assertOk();
        $this->getJson('/api/v1/tables')->assertOk();
        $this->getJson('/api/v1/settings/shop')->assertOk();
        $this->putJson('/api/v1/settings/shop', ['name' => 'Changed'])->assertForbidden();
        $this->postJson('/api/v1/tables', ['table_number' => 'T1'])->assertForbidden();
        $this->postJson('/api/v1/categories', ['name' => 'Drinks'])->assertForbidden();
        $this->putJson('/api/v1/settings/menu-theme', [])->assertForbidden();
    }

    public function test_crud_permissions_are_enforced_independently(): void
    {
        $category = Category::factory()->create(['name' => 'Original']);
        $insertOnly = Employee::factory()->withLogin()->withPermissions(['categories_insert'])->create();

        Sanctum::actingAs($insertOnly->user()->firstOrFail());
        $this->postJson('/api/v1/categories', ['name' => 'Inserted'])->assertCreated();
        $this->putJson("/api/v1/categories/{$category->id}", ['name' => 'Changed'])->assertForbidden();
        $this->deleteJson("/api/v1/categories/{$category->id}")->assertForbidden();

        $updateOnly = Employee::factory()->withLogin()->withPermissions(['categories_update'])->create();
        Sanctum::actingAs($updateOnly->user()->firstOrFail());
        $this->postJson('/api/v1/categories', ['name' => 'Denied'])->assertForbidden();
        $this->putJson("/api/v1/categories/{$category->id}", ['name' => 'Updated'])->assertOk();
        $this->deleteJson("/api/v1/categories/{$category->id}")->assertForbidden();

        $deleteOnly = Employee::factory()->withLogin()->withPermissions(['categories_delete'])->create();
        Sanctum::actingAs($deleteOnly->user()->firstOrFail());
        $this->postJson('/api/v1/categories', ['name' => 'Denied'])->assertForbidden();
        $this->putJson("/api/v1/categories/{$category->id}", ['name' => 'Denied'])->assertForbidden();
        $this->deleteJson("/api/v1/categories/{$category->id}")->assertOk();
    }

    public function test_resource_routes_require_the_matching_crud_action(): void
    {
        $employeeToEdit = Employee::factory()->create();
        $insertOnly = Employee::factory()->withLogin()->withPermissions(['employees_insert'])->create();

        Sanctum::actingAs($insertOnly->user()->firstOrFail());
        $this->postJson('/api/v1/employees', [])->assertUnprocessable();
        $this->putJson("/api/v1/employees/{$employeeToEdit->id}", [])->assertForbidden();
        $this->deleteJson("/api/v1/employees/{$employeeToEdit->id}")->assertForbidden();
    }

    public function test_edit_permissions_allow_changes_and_include_view(): void
    {
        $this->actAsEmployee(['categories_edit', 'qr_codes_edit']);

        $this->getJson('/api/v1/categories')->assertOk();
        $this->postJson('/api/v1/tables', ['table_number' => 'T1'])->assertCreated();
        $this->postJson('/api/v1/categories', ['name' => 'Drinks'])->assertCreated();
        $this->getJson('/api/v1/dashboard')->assertForbidden();
        $this->putJson('/api/v1/settings/shop', ['name' => 'Changed'])->assertForbidden();
    }

    public function test_view_only_sales_warehouse_expenses_and_reports_cannot_write(): void
    {
        $this->actAsEmployee(['sales', 'sales_history', 'warehouse', 'expenses', 'employees', 'reports']);

        $this->postJson('/api/v1/sales', [])->assertForbidden();
        $this->postJson('/api/v1/warehouse/purchases', [])->assertForbidden();
        $this->postJson('/api/v1/warehouse/expenses', [])->assertForbidden();
        $this->postJson('/api/v1/employees', [])->assertForbidden();
        $this->postJson('/api/v1/suppliers', [])->assertForbidden();
        $this->getJson('/api/v1/reports/export')->assertForbidden();
        $this->getJson('/api/v1/warehouse/stock')->assertOk();
        $this->getJson('/api/v1/warehouse/expenses')->assertOk();
    }

    public function test_expired_package_keeps_admin_and_employee_reads_but_blocks_writes(): void
    {
        $this->shop->update(['package_expires_at' => now()->subMinute()]);
        $category = Category::factory()->create(['name' => 'Existing']);

        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/v1/categories')->assertOk()->assertJsonPath('data.0.name', 'Existing');
        $this->getJson('/api/v1/sales')->assertOk();
        $this->postJson('/api/v1/categories', ['name' => 'Admin insert'])
            ->assertForbidden()
            ->assertJsonPath('errors.read_only.0', 'expired');

        $employee = Employee::factory()->withLogin()->withPermissions([
            'categories',
            'categories_insert',
            'categories_update',
            'categories_delete',
            'sales',
        ])->create();
        Sanctum::actingAs($employee->user()->firstOrFail());

        $this->getJson('/api/v1/categories')->assertOk()->assertJsonPath('data.0.name', 'Existing');
        $this->getJson('/api/v1/sales')->assertOk();
        $this->postJson('/api/v1/categories', ['name' => 'Employee insert'])
            ->assertForbidden()
            ->assertJsonPath('errors.read_only.0', 'expired');
        $this->putJson("/api/v1/categories/{$category->id}", ['name' => 'Changed'])
            ->assertForbidden()
            ->assertJsonPath('errors.read_only.0', 'expired');
        $this->deleteJson("/api/v1/categories/{$category->id}")
            ->assertForbidden()
            ->assertJsonPath('errors.read_only.0', 'expired');

        $this->assertDatabaseHas('categories', ['id' => $category->id, 'name' => 'Existing']);
    }

    public function test_suspended_package_still_blocks_data_reads(): void
    {
        $this->shop->update(['package_status' => Shop::PACKAGE_STATUS_SUSPENDED]);
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/v1/categories')
            ->assertForbidden()
            ->assertJsonPath('errors.package.0', 'suspended');
    }

    public function test_edit_permissions_open_write_routes(): void
    {
        $this->actAsEmployee(['expenses_edit', 'employees_edit', 'warehouse_edit']);

        $this->postJson('/api/v1/warehouse/expenses', [])->assertUnprocessable();
        $this->postJson('/api/v1/employees', [])->assertUnprocessable();
        $this->postJson('/api/v1/suppliers', [])->assertUnprocessable();
        $this->postJson('/api/v1/sales', [])->assertForbidden();
    }
}
