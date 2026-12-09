<?php

namespace Tests\Feature\Dashboard;

use App\Models\Category;
use App\Models\Item;
use App\Models\Shop;
use App\Models\ShopTable;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_is_rejected(): void
    {
        $this->getJson('/api/v1/dashboard')->assertStatus(401);
    }

    public function test_non_admin_is_forbidden(): void
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => 'guest'])->save();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/dashboard')->assertStatus(403);
    }

    public function test_empty_database_returns_zero_counts(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/v1/dashboard')->assertOk()
            ->assertJsonPath('data.stats.total_categories', 0)
            ->assertJsonPath('data.stats.total_items', 0)
            ->assertJsonPath('data.stats.total_tables', 0)
            ->assertJsonPath('data.stats.inactive_qr_codes', 0)
            ->assertJsonCount(0, 'data.recent_menu_updates');
    }

    public function test_stats_are_accurate_and_ignore_soft_deleted_rows(): void
    {
        Sanctum::actingAs(User::factory()->create());
        Shop::factory()->create(['name' => 'Golden Spoon', 'currency' => 'EUR']);
        $category = Category::factory()->create();
        Category::factory()->create()->delete();
        Item::factory()->count(3)->create(['category_id' => $category->id]);
        Item::factory()->count(2)->unavailable()->create(['category_id' => $category->id]);
        Item::factory()->count(2)->featured()->create(['category_id' => $category->id]);
        Item::factory()->create(['category_id' => $category->id])->delete();
        ShopTable::factory()->count(2)->create();
        ShopTable::factory()->inactive()->create();

        $this->getJson('/api/v1/dashboard')->assertOk()
            ->assertJsonPath('data.stats', [
                'total_categories' => 1,
                'total_items' => 7,
                'available_items' => 5,
                'unavailable_items' => 2,
                'featured_items' => 2,
                'not_featured_items' => 5,
                'total_tables' => 3,
                'active_qr_codes' => 2,
                'inactive_qr_codes' => 1,
            ])
            ->assertJsonPath('data.shop.name', 'Golden Spoon')
            ->assertJsonPath('data.shop.currency', 'EUR');
    }

    public function test_recent_updates_are_newest_first_and_capped(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $category = Category::factory()->create();
        $old = Item::factory()->create(['category_id' => $category->id, 'name' => 'Old']);
        Item::factory()->count(9)->create(['category_id' => $category->id]);
        $old->forceFill(['updated_at' => now()->addMinute()])->save();

        $response = $this->getJson('/api/v1/dashboard')->assertOk()->assertJsonCount(8, 'data.recent_menu_updates');

        $this->assertSame('Old', $response->json('data.recent_menu_updates.0.name'));
    }
}
