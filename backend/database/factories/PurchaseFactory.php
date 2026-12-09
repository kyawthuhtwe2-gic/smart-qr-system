<?php

namespace Database\Factories;

use App\Models\Purchase;
use App\Models\Supplier;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Purchase>
 */
class PurchaseFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'supplier_id' => Supplier::factory(),
            'reference' => null,
            'purchased_at' => now()->toDateString(),
            'notes' => null,
            'total_cost' => '0.00',
            'idempotency_key' => fake()->unique()->uuid(),
        ];
    }
}
