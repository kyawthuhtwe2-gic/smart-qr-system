<?php

/*
|--------------------------------------------------------------------------
| Main Admin (used by MainAdminSeeder only)
|--------------------------------------------------------------------------
| No default password exists. Set MAIN_ADMIN_PASSWORD in .env before seeding.
*/
return [
    'name' => env('MAIN_ADMIN_NAME', 'Main Administrator'),
    'email' => env('MAIN_ADMIN_EMAIL'),
    'password' => env('MAIN_ADMIN_PASSWORD'),
];
