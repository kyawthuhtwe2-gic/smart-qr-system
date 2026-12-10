<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\Waiter;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Waiter>
 */
class WaiterFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->name(),
            'phone' => fake()->phoneNumber(),
            'notes' => null,
            'is_active' => true,
        ];
    }

    /** A waiter that can sign in. */
    public function withLogin(): static
    {
        return $this->state(fn (): array => [
            'user_id' => User::factory()->state(['role' => User::ROLE_WAITER]),
        ]);
    }
}
