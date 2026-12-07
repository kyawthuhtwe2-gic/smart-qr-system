<?php

namespace Database\Factories;

use App\Models\Sale;
use App\Models\Shop;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Sale>
 */
class SaleFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'shop_id' => fn (array $attributes): int => (int) (Shop::query()->value('id') ?? Shop::factory()->create()->id),
            'idempotency_key' => (string) Str::uuid(),
            'status' => Sale::STATUS_COMPLETED,
            'payment_status' => Sale::PAYMENT_STATUS_UNPAID,
            'subtotal' => '10.00',
            'discount_type' => 'none',
            'discount_value' => '0.0000',
            'discount_amount' => '0.00',
            'tax_rate' => '0.0000',
            'tax_amount' => '0.00',
            'grand_total' => '10.00',
            'customer_name_snapshot' => null,
            'customer_phone_snapshot' => null,
            'customer_email_snapshot' => null,
            'completed_at' => now(),
            'cancelled_at' => null,
        ];
    }
}
