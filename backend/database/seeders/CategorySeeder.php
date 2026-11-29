<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Existing categories (including soft-deleted ones) are never recreated or overwritten.
     */
    public function run(): void
    {
        $categories = [
            ['name' => 'Rice'],
            ['name' => 'Noodles'],
            ['name' => 'Chicken'],
            ['name' => 'Drinks'],
            ['name' => 'Desserts'],
        ];

        foreach ($categories as $index => $category) {
            Category::withTrashed()->firstOrCreate(
                ['name' => $category['name']],
                ['is_active' => true, 'sort_order' => $index + 1],
            );
        }
    }
}
