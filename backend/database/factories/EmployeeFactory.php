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
            'permissions' => ['sales', 'sales_edit', 'sales_history', 'sales_history_edit'],
            'phone' => fake()->phoneNumber(),
            'notes' => null,
            'is_active' => true,
        ];
    }

    /** An employee that can sign in. */
    public function withLogin(): static
    {
        return $this->state(fn (): array => [
            'user_id' => User::factory()->state(['role' => User::ROLE_EMPLOYEE]),
        ]);
    }

    /**
     * @param  list<string>  $permissions
     */
    public function withPermissions(array $permissions): static
    {
        return $this->state(fn (): array => ['permissions' => $permissions]);
    }
}
