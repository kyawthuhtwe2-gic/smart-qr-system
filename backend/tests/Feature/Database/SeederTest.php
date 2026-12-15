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

    public function test_database_seeder_creates_only_the_main_admin(): void
    {
        config(['main_admin.email' => 'main@example.com', 'main_admin.password' => 'secret-pass-123']);

        $this->seed(DatabaseSeeder::class);

        $this->assertSame(1, User::count());
        $this->assertTrue(User::where('email', 'main@example.com')->firstOrFail()->isMainAdmin());
        $this->assertSame(0, Shop::count());
        $this->assertSame(0, Category::count());
        $this->assertSame(0, Item::count());
        $this->assertSame(0, ShopTable::count());
    }

    public function test_seeding_twice_creates_no_duplicates(): void
    {
        config(['main_admin.email' => 'main@example.com', 'main_admin.password' => 'secret-pass-123']);

        $this->seed(DatabaseSeeder::class);
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(1, User::count());
    }

    public function test_without_credentials_nothing_is_seeded(): void
    {
        config(['main_admin.email' => null, 'main_admin.password' => null]);

        $this->seed(DatabaseSeeder::class);

        $this->assertSame(0, User::count());
    }
}
