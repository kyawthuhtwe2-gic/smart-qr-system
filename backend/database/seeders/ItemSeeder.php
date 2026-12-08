<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Item;
use Illuminate\Database\Seeder;

class ItemSeeder extends Seeder
{
    /**
     * Prices are decimal strings in MMK (Myanmar kyat). Existing items keep their other fields; only the price is refreshed.
     */
    public function run(): void
    {
        $items = [
            'Rice' => [
                ['Chicken Fried Rice', 'Wok-fried rice with chicken, egg and vegetables.', '6500.00', true],
                ['Seafood Fried Rice', 'Fried rice with prawns and squid.', '9000.00', false],
                ['Steamed Rice', 'Plain jasmine rice.', '1000.00', false],
            ],
            'Noodles' => [
                ['Pad Thai', 'Rice noodles, tamarind sauce, peanuts and lime.', '6000.00', true],
                ['Beef Noodle Soup', 'Slow-simmered broth with sliced beef.', '7000.00', false],
                ['Vegetable Chow Mein', 'Stir-fried egg noodles with vegetables.', '5500.00', false],
            ],
            'Chicken' => [
                ['Grilled Chicken', 'Herb-marinated grilled chicken thigh.', '8500.00', true],
                ['Crispy Fried Chicken', 'Four pieces, house spice mix.', '8000.00', false],
                ['Chicken Curry', 'Coconut curry with potatoes.', '7500.00', false],
            ],
            'Drinks' => [
                ['Iced Lemon Tea', 'Fresh brewed tea with lemon.', '2000.00', false],
                ['Fresh Orange Juice', 'Squeezed to order.', '3000.00', false],
                ['Coffee', 'Hot americano.', '2500.00', false],
            ],
            'Desserts' => [
                ['Mango Sticky Rice', 'Sweet coconut sticky rice with ripe mango.', '4500.00', true],
                ['Chocolate Cake', 'Rich dark chocolate slice.', '4000.00', false],
                ['Ice Cream Scoop', 'Vanilla, chocolate or strawberry.', '2000.00', false],
            ],
        ];

        foreach ($items as $categoryName => $rows) {
            $category = Category::withTrashed()->where('name', $categoryName)->first();

            if (! $category) {
                continue;
            }

            foreach ($rows as $index => [$name, $description, $price, $featured]) {
                $item = Item::withTrashed()->firstOrCreate(
                    ['category_id' => $category->id, 'name' => $name],
                    [
                        'description' => $description,
                        'price' => $price,
                        'is_available' => true,
                        'is_featured' => $featured,
                        'sort_order' => $index + 1,
                    ],
                );

                if (! $item->wasRecentlyCreated && $item->price !== $price) {
                    $item->update(['price' => $price]);
                }
            }
        }
    }
}
