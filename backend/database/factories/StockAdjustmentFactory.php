<?php

namespace Database\Factories;

use App\Models\StockAdjustment;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<StockAdjustment>
 */
class StockAdjustmentFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'adjusted_at' => now()->toDateString(),
            'reason' => fake()->sentence(3),
            'net_change' => 0,
            'idempotency_key' => fake()->unique()->uuid(),
        ];
    }
}
