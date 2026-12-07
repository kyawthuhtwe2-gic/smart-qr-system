<?php

namespace Database\Factories;

use App\Models\Payment;
use App\Models\Sale;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Payment>
 */
class PaymentFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'sale_id' => Sale::factory(),
            'payment_method' => Payment::METHOD_CASH,
            'amount_applied' => '10.00',
            'tendered_amount' => '10.00',
            'change_amount' => '0.00',
            'idempotency_key' => (string) Str::uuid(),
            'paid_at' => now(),
        ];
    }
}
