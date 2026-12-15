<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class MainAdminSeeder extends Seeder
{
    /**
     * Creates the Main Admin once from MAIN_ADMIN_EMAIL / MAIN_ADMIN_PASSWORD. An existing account is never modified.
     */
    public function run(): void
    {
        $email = config('main_admin.email');
        $password = config('main_admin.password');

        if (blank($email) || blank($password)) {
            $this->command?->warn('MAIN_ADMIN_EMAIL / MAIN_ADMIN_PASSWORD not set in .env; Main Admin was NOT created.');

            return;
        }

        if (User::query()->where('email', $email)->exists()) {
            $this->command?->info("Main Admin [{$email}] already exists; left unchanged.");

            return;
        }

        $user = new User([
            'name' => config('main_admin.name'),
            'email' => $email,
            'password' => $password,
        ]);
        $user->role = User::ROLE_MAIN_ADMIN;
        $user->email_verified_at = now();
        $user->save();

        $this->command?->info("Main Admin [{$email}] created.");
    }
}
