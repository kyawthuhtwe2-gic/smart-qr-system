<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            MainAdminSeeder::class,
            ShopSeeder::class,
            CategorySeeder::class,
            ItemSeeder::class,
            ShopTableSeeder::class,
        ]);
    }
}
