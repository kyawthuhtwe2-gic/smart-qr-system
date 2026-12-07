<?php

namespace Database\Factories;

use App\Models\Payment;
use App\Models\Refund;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Refund>
 */
class RefundFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'sale_id' => null,
            'payment_id' => Payment::factory(),
            'amount' => '1.00',
            'reason' => fake()->sentence(),
            'idempotency_key' => (string) Str::uuid(),
            'processed_by' => User::factory(),
            'refunded_at' => now(),
        ];
    }

    public function configure(): static
    {
        return $this->afterMaking(function (Refund $refund): void {
            $refund->sale_id = Payment::query()->findOrFail($refund->payment_id)->sale_id;
        });
    }
}
