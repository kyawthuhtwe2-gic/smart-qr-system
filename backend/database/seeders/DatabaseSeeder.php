<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Only the Main Admin account is seeded. Shops and their data are created by the Main Admin.
     */
    public function run(): void
    {
        $this->call([
            MainAdminSeeder::class,
        ]);
    }
}
