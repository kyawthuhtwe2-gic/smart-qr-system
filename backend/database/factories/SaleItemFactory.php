<?php

namespace Database\Factories;

use App\Models\Item;
use App\Models\Sale;
use App\Models\SaleItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SaleItem>
 */
class SaleItemFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'sale_id' => Sale::factory(),
            'item_id' => Item::factory(),
            'category_id' => fn (array $attributes): int => (int) Item::query()->findOrFail($attributes['item_id'])->category_id,
            'idempotency_key' => null,
            'product_name_snapshot' => fake()->words(3, true),
            'category_name_snapshot' => fake()->word(),
            'unit_price_snapshot' => '10.00',
            'quantity' => 1,
            'line_total' => '10.00',
        ];
    }
}
