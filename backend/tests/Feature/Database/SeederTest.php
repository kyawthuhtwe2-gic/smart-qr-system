<?php

namespace Tests\Feature\Database;

use App\Models\Category;
use App\Models\Item;
use App\Models\Shop;
use App\Models\ShopTable;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_seeder_creates_expected_data(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(0, User::count());
        $this->assertSame(1, Shop::count());
        $this->assertEqualsCanonicalizing(
            ['Rice', 'Noodles', 'Chicken', 'Drinks', 'Desserts'],
            Category::pluck('name')->all(),
        );
        $this->assertGreaterThan(0, Item::count());
        $this->assertEqualsCanonicalizing(
            ['Table 01', 'Table 02', 'Table 03', 'Table 04', 'Table 05'],
            ShopTable::pluck('table_number')->all(),
        );
        $this->assertSame(5, ShopTable::distinct('qr_token')->count('qr_token'));
    }

    public function test_seeding_twice_creates_no_duplicates_and_keeps_tokens(): void
    {
        $this->seed(DatabaseSeeder::class);
        $counts = [Shop::count(), Category::count(), Item::count(), ShopTable::count()];
        $tokens = ShopTable::orderBy('id')->pluck('qr_token')->all();

        $this->seed(DatabaseSeeder::class);

        $this->assertSame($counts, [Shop::count(), Category::count(), Item::count(), ShopTable::count()]);
        $this->assertSame($tokens, ShopTable::orderBy('id')->pluck('qr_token')->all());
    }

    public function test_reseeding_refreshes_item_prices_but_keeps_other_edits(): void
    {
        $this->seed(DatabaseSeeder::class);

        Item::where('name', 'Pad Thai')->update(['price' => '99.00']);
        Shop::first()->update(['name' => 'Renamed']);

        $this->seed(DatabaseSeeder::class);

        $this->assertSame('6000.00', Item::where('name', 'Pad Thai')->first()->price);
        $this->assertSame('Renamed', Shop::first()->name);
    }

    public function test_soft_deleted_seed_category_is_not_recreated(): void
    {
        $this->seed(DatabaseSeeder::class);

        Category::where('name', 'Rice')->first()->items()->delete();
        Category::where('name', 'Rice')->first()->delete();
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(1, Category::withTrashed()->where('name', 'Rice')->count());
        $this->assertNull(Category::where('name', 'Rice')->first());
    }
}
