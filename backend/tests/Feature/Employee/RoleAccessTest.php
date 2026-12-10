<?php

namespace Tests\Feature\Employee;

use App\Models\Employee;
use App\Models\Shop;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoleAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Shop::factory()->create(['package_key' => Shop::PACKAGE_DOUBLE_GOLD]);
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

    public function test_gold_permission_gives_view_only_settings_and_qr_codes(): void
    {
        $this->actAsEmployee(['gold']);

        $this->getJson('/api/v1/dashboard')->assertOk();
        $this->getJson('/api/v1/settings/shop')->assertOk();
        $this->getJson('/api/v1/tables')->assertOk();
        $this->putJson('/api/v1/settings/shop', ['name' => 'Changed'])->assertForbidden();
        $this->postJson('/api/v1/tables', ['name' => 'T1'])->assertForbidden();
        $this->putJson('/api/v1/settings/menu-theme', [])->assertForbidden();
    }

    public function test_gold_edit_permission_allows_changing_settings_and_qr_codes(): void
    {
        $this->actAsEmployee(['gold_edit']);

        $this->getJson('/api/v1/dashboard')->assertOk();
        $this->getJson('/api/v1/tables')->assertOk();
        $this->postJson('/api/v1/tables', ['table_number' => 'T1'])->assertCreated();
        $this->postJson('/api/v1/categories', ['name' => 'Drinks'])->assertCreated();
    }
}
