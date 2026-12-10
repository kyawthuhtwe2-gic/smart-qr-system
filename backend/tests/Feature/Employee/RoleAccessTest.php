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

    public function test_assistance_role_cannot_use_admin_operational_modules(): void
    {
        Sanctum::actingAs(Employee::factory()->assistance()->create()->user);

        $this->getJson('/api/v1/dashboard')->assertOk();
        $this->getJson('/api/v1/sales')->assertForbidden();
        $this->getJson('/api/v1/invoices')->assertForbidden();
        $this->getJson('/api/v1/warehouse/stock')->assertForbidden();
        $this->getJson('/api/v1/warehouse/purchases')->assertForbidden();
        $this->getJson('/api/v1/warehouse/expenses')->assertForbidden();
        $this->getJson('/api/v1/suppliers')->assertForbidden();
        $this->getJson('/api/v1/employees')->assertForbidden();
        $this->getJson('/api/v1/reports/sales')->assertForbidden();
        $this->getJson('/api/v1/settings/package')->assertForbidden();
    }

    public function test_staff_cannot_use_admin_operational_modules(): void
    {
        Sanctum::actingAs(Employee::factory()->withLogin()->create()->user);

        $this->getJson('/api/v1/sales')->assertForbidden();
        $this->getJson('/api/v1/invoices')->assertForbidden();
        $this->getJson('/api/v1/dashboard')->assertForbidden();
        $this->getJson('/api/v1/warehouse/stock')->assertForbidden();
        $this->getJson('/api/v1/warehouse/expenses')->assertForbidden();
        $this->getJson('/api/v1/suppliers')->assertForbidden();
        $this->getJson('/api/v1/employees')->assertForbidden();
    }
}
