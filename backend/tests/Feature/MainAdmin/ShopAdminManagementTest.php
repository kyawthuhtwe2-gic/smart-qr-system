<?php

namespace Tests\Feature\MainAdmin;

use App\Models\Sale;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use LogicException;
use Tests\TestCase;

class ShopAdminManagementTest extends TestCase
{
    use RefreshDatabase;

    private const BASE = '/api/v1/main-admin/shop-admins';

    private function asMainAdmin(): static
    {
        $user = User::factory()->create(['password' => 'main-secret-1']);
        $user->forceFill(['role' => User::ROLE_MAIN_ADMIN])->save();
        $token = $this->postJson('/api/v1/main-admin/auth/login', ['email' => $user->email, 'password' => 'main-secret-1'])->json('data.token');

        return $this->withToken($token);
    }

    private function create(string $email = 'owner@example.com', string $password = 'secret-pass-1'): array
    {
        return $this->asMainAdmin()->postJson(self::BASE, ['email' => $email, 'password' => $password])
            ->assertCreated()->json('data');
    }

    public function test_create_makes_admin_with_own_silver_shop(): void
    {
        $data = $this->create();

        $this->assertSame('owner@example.com', $data['email']);
        $this->assertSame(Shop::PACKAGE_SILVER, $data['shop']['package_key']);
        $user = User::where('email', 'owner@example.com')->first();
        $this->assertSame(User::ROLE_ADMIN, $user->role);
        $this->assertSame($data['shop']['id'], $user->shop_id);
        $this->assertTrue($user->is_active);
        $shop = Shop::find($user->shop_id);
        $this->assertTrue($shop->is_active);
        $this->assertSame(5, $shop->tax_rate);
        $this->assertSame(5, $shop->low_stock_threshold);
    }

    public function test_multiple_shop_admins_each_get_their_own_shop(): void
    {
        $a = $this->create('a@example.com');
        $b = $this->create('b@example.com');

        $this->assertNotSame($a['shop']['id'], $b['shop']['id']);
        $this->assertSame(2, Shop::count());
    }

    public function test_shop_admins_only_see_their_own_menu_and_qr_data(): void
    {
        $this->create('a@example.com');
        $this->create('b@example.com');

        $tokenA = $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'secret-pass-1'])
            ->assertOk()
            ->assertJsonPath('data.user.email', 'a@example.com')
            ->json('data.token');
        $categoryA = $this->withToken($tokenA)->postJson('/api/v1/categories', ['name' => 'Food'])
            ->assertCreated()
            ->json('data.id');
        $this->withToken($tokenA)->postJson('/api/v1/items', ['category_id' => $categoryA, 'name' => 'A Dish', 'price' => '5.00'])
            ->assertCreated();
        $tableA = basename(parse_url(
            $this->withToken($tokenA)->postJson('/api/v1/tables', ['table_number' => 'T1'])->assertCreated()->json('data.menu_url'),
            PHP_URL_PATH,
        ));

        $tokenB = $this->postJson('/api/v1/auth/login', ['email' => 'b@example.com', 'password' => 'secret-pass-1'])
            ->assertOk()
            ->assertJsonPath('data.user.email', 'b@example.com')
            ->json('data.token');
        $this->withToken($tokenB)->getJson('/api/v1/categories')->assertOk()->assertJsonCount(0, 'data');
        $this->withToken($tokenB)->postJson('/api/v1/items', ['category_id' => $categoryA, 'name' => 'Foreign Dish', 'price' => '5.00'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['category_id'], 'errors');
        $categoryB = $this->withToken($tokenB)->postJson('/api/v1/categories', ['name' => 'Food'])
            ->assertCreated()
            ->json('data.id');
        $this->withToken($tokenB)->postJson('/api/v1/items', ['category_id' => $categoryB, 'name' => 'B Dish', 'price' => '6.00'])
            ->assertCreated();
        $tableB = basename(parse_url(
            $this->withToken($tokenB)->postJson('/api/v1/tables', ['table_number' => 'T1'])->assertCreated()->json('data.menu_url'),
            PHP_URL_PATH,
        ));

        $this->assertNotSame($tableA, $tableB);
        $this->getJson('/api/v1/public/menu/'.$tableA)
            ->assertOk()
            ->assertJsonPath('data.categories.0.items.0.name', 'A Dish');
        $this->getJson('/api/v1/public/menu/'.$tableB)
            ->assertOk()
            ->assertJsonPath('data.categories.0.items.0.name', 'B Dish');
    }

    public function test_single_shop_guard_still_applies_elsewhere(): void
    {
        Shop::factory()->create();

        $this->expectException(LogicException::class);
        Shop::factory()->create();
    }

    public function test_create_validates_input_and_ignores_extra_fields(): void
    {
        $this->create('dup@example.com');

        $this->asMainAdmin()->postJson(self::BASE, ['email' => 'dup@example.com', 'password' => 'secret-pass-1'])
            ->assertStatus(422)->assertJsonValidationErrors(['email'], 'errors');
        $this->asMainAdmin()->postJson(self::BASE, ['email' => 'x@example.com', 'password' => 'short'])
            ->assertStatus(422)->assertJsonValidationErrors(['password'], 'errors');

        $this->asMainAdmin()->postJson(self::BASE, ['email' => 'e@example.com', 'password' => 'secret-pass-1', 'role' => 'main_admin'])->assertCreated();
        $this->assertSame(User::ROLE_ADMIN, User::where('email', 'e@example.com')->value('role'));
    }

    public function test_list_and_search(): void
    {
        $this->create('alpha@example.com');
        $this->create('beta@example.com');

        $this->asMainAdmin()->getJson(self::BASE)->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonMissingPath('data.0.password');
        $this->asMainAdmin()->getJson(self::BASE)
            ->assertJsonPath('data.0.shop.package_status', 'active')
            ->assertJsonPath('data.0.shop.package_expires_at', null)
            ->assertJsonPath('data.0.shop.is_expired', false);
        $this->asMainAdmin()->getJson(self::BASE.'?search=ALPH')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'alpha@example.com');
        $this->asMainAdmin()->getJson(self::BASE.'?search=%25')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_main_admin_and_employee_accounts_are_not_listed_or_manageable(): void
    {
        $main = User::factory()->create();
        $main->forceFill(['role' => User::ROLE_MAIN_ADMIN])->save();

        $this->asMainAdmin()->getJson(self::BASE)->assertJsonCount(0, 'data');
        $this->asMainAdmin()->deleteJson(self::BASE.'/'.$main->id)->assertStatus(404);
        $this->assertNotNull(User::find($main->id));
    }

    public function test_email_updates_are_not_available(): void
    {
        $a = $this->create('a@example.com');

        $this->asMainAdmin()->putJson(self::BASE.'/'.$a['id'], ['email' => 'new@example.com'])->assertNotFound();
        $this->assertSame('a@example.com', User::find($a['id'])->email);
    }

    public function test_account_name_can_be_updated(): void
    {
        $a = $this->create('a@example.com');

        $this->asMainAdmin()->patchJson(self::BASE.'/'.$a['id'].'/name', ['name' => '  Aye Aye  '])
            ->assertOk()->assertJsonPath('data.name', 'Aye Aye');
        $this->assertSame('Aye Aye', User::find($a['id'])->name);
        $this->asMainAdmin()->patchJson(self::BASE.'/'.$a['id'].'/name', ['name' => ''])->assertUnprocessable();
    }

    public function test_reset_password_revokes_tokens_and_new_password_works(): void
    {
        $a = $this->create('a@example.com', 'old-secret-1');
        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'old-secret-1'])->assertOk();
        $this->assertSame(1, User::find($a['id'])->tokens()->count());

        $this->asMainAdmin()->postJson(self::BASE.'/'.$a['id'].'/reset-password', ['password' => 'brand-new-pass'])->assertOk();

        $this->assertSame(0, User::find($a['id'])->tokens()->count());
        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'old-secret-1'])->assertStatus(401);
        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'brand-new-pass'])->assertOk();
        $this->asMainAdmin()->postJson(self::BASE.'/'.$a['id'].'/reset-password', ['password' => 'x'])->assertStatus(422);
    }

    public function test_deactivate_blocks_login_and_revokes_tokens_and_reactivate_restores(): void
    {
        $a = $this->create('a@example.com', 'old-secret-1');
        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'old-secret-1'])->assertOk();

        $this->asMainAdmin()->patchJson(self::BASE.'/'.$a['id'].'/status', ['is_active' => false])
            ->assertOk()->assertJsonPath('data.is_active', false)->assertJsonPath('data.shop.is_active', false);
        $this->assertSame(0, User::find($a['id'])->tokens()->count());
        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'old-secret-1'])->assertStatus(401);

        $this->asMainAdmin()->patchJson(self::BASE.'/'.$a['id'].'/status', ['is_active' => true])->assertOk();
        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'old-secret-1'])->assertOk();
        $this->asMainAdmin()->patchJson(self::BASE.'/'.$a['id'].'/status', [])->assertStatus(422);
    }

    public function test_delete_removes_account_and_its_shop(): void
    {
        $a = $this->create('a@example.com');

        $this->asMainAdmin()->deleteJson(self::BASE.'/'.$a['id'])->assertOk();

        $this->assertNull(User::find($a['id']));
        $this->assertNull(Shop::find($a['shop']['id']));
    }

    public function test_delete_is_refused_when_shop_has_sales(): void
    {
        $a = $this->create('a@example.com');
        Sale::factory()->create(['shop_id' => $a['shop']['id']]);

        $this->asMainAdmin()->deleteJson(self::BASE.'/'.$a['id'])->assertStatus(409);
        $this->assertNotNull(User::find($a['id']));
        $this->assertNotNull(Shop::find($a['shop']['id']));
    }

    public function test_endpoints_are_main_admin_only(): void
    {
        $this->getJson(self::BASE)->assertStatus(401);

        $shopAdmin = User::factory()->create(['password' => 'x-secret-123']);
        $token = $this->postJson('/api/v1/auth/login', ['email' => $shopAdmin->email, 'password' => 'x-secret-123'])->json('data.token');

        $this->withToken($token)->getJson(self::BASE)->assertStatus(403);
        $this->withToken($token)->postJson(self::BASE, ['email' => 'z@example.com', 'password' => 'secret-pass-1'])->assertStatus(403);
        $this->withToken($token)->deleteJson(self::BASE.'/'.$shopAdmin->id)->assertStatus(403);
    }
}
