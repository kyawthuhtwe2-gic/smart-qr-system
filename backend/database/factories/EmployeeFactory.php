<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\Employee;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Employee>
 */
class EmployeeFactory extends Factory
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

    /** A employee that can sign in. */
    public function withLogin(): static
    {
        return $this->state(fn (): array => [
            'user_id' => User::factory()->state(['role' => User::ROLE_EMPLOYEE]),
        ]);
    }
}
