<?php

namespace Database\Factories;

use App\Models\Employee;
use App\Models\User;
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
            'type' => User::ROLE_STAFF,
            'phone' => fake()->phoneNumber(),
            'notes' => null,
            'is_active' => true,
        ];
    }

    /** An employee that can sign in. Their login takes the employee's type as its role. */
    public function withLogin(string $type = User::ROLE_STAFF): static
    {
        return $this->state(fn (): array => [
            'type' => $type,
            'user_id' => User::factory()->state(['role' => $type]),
        ]);
    }

    public function assistance(): static
    {
        return $this->withLogin(User::ROLE_ASSISTANCE);
    }
}
