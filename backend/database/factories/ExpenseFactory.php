<?php

namespace Database\Factories;

use App\Models\Expense;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Expense>
 */
class ExpenseFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'type' => Expense::TYPE_DEBIT,
            'title' => fake()->words(2, true),
            'category' => 'Utilities',
            'amount' => '10.00',
            'expense_date' => now()->toDateString(),
            'notes' => null,
        ];
    }
}
