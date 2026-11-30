<?php

namespace Database\Seeders;

use App\Models\Management;
use Illuminate\Database\Seeder;

class ManagementSeeder extends Seeder
{
    public function run(): void
    {
        if (Management::query()->exists()) {
            return;
        }

        Management::create([
            'name' => 'Smart QR Management',
            'description' => 'Fresh food, served your way. Scan, browse and enjoy.',
            'address' => '123 Main Street',
            'phone' => '+959 XXX XXX XXX',
            'currency' => 'MMK',
            'is_active' => true,
        ]);
    }
}
