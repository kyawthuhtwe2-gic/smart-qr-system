<?php

namespace Database\Seeders;

use App\Models\Shop;
use Illuminate\Database\Seeder;

class ShopSeeder extends Seeder
{
    public function run(): void
    {
        if (Shop::query()->exists()) {
            return;
        }

        Shop::create([
            'name' => 'Smart QR Shop',
            'description' => 'Fresh food, served your way. Scan, browse and enjoy.',
            'address' => '123 Main Street',
            'phone' => '+959 XXX XXX XXX',
            'currency' => 'MMK',
            'is_active' => true,
        ]);
    }
}
