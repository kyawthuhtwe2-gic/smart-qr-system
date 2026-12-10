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

    public function test_assistance_role_can_use_sales_warehouse_and_expenses_but_not_admin_areas(): void
    {
        Sanctum::actingAs(Employee::factory()->assistance()->create()->user);

        $this->getJson('/api/v1/dashboard')->assertOk();
        $this->getJson('/api/v1/sales')->assertOk();
        $this->getJson('/api/v1/invoices')->assertOk();
        $this->getJson('/api/v1/warehouse/stock')->assertOk();
        $this->getJson('/api/v1/warehouse/purchases')->assertOk();
        $this->getJson('/api/v1/warehouse/expenses')->assertOk();
        $this->getJson('/api/v1/suppliers')->assertOk();
        $this->getJson('/api/v1/employees')->assertForbidden();
        $this->getJson('/api/v1/reports/sales')->assertForbidden();
        $this->getJson('/api/v1/settings/package')->assertForbidden();
    }

    public function test_staff_only_uses_sales_and_history(): void
    {
        Sanctum::actingAs(Employee::factory()->withLogin()->create()->user);

        $this->getJson('/api/v1/sales')->assertOk();
        $this->getJson('/api/v1/invoices')->assertOk();
        $this->getJson('/api/v1/dashboard')->assertForbidden();
        $this->getJson('/api/v1/warehouse/stock')->assertForbidden();
        $this->getJson('/api/v1/warehouse/expenses')->assertForbidden();
        $this->getJson('/api/v1/suppliers')->assertForbidden();
        $this->getJson('/api/v1/employees')->assertForbidden();
    }
}
