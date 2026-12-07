<?php

namespace Database\Factories;

use App\Models\Invoice;
use App\Models\Sale;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Invoice>
 */
class InvoiceFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'sale_id' => Sale::factory(),
            'invoice_number' => 'INV-'.strtoupper((string) Str::uuid()),
            'issued_at' => now()->toDateString(),
            'currency_snapshot' => 'USD',
            'shop_name_snapshot' => fake()->company(),
            'shop_address_snapshot' => fake()->address(),
            'shop_phone_snapshot' => fake()->phoneNumber(),
            'customer_name_snapshot' => null,
            'customer_phone_snapshot' => null,
            'customer_email_snapshot' => null,
            'logo_snapshot_path' => null,
            'payment_status' => 'unpaid',
        ];
    }
}
