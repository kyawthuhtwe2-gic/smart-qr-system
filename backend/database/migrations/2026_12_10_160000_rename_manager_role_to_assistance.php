<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('employees')->where('type', 'manager')->update(['type' => 'assistance']);
        DB::table('users')->where('role', 'manager')->update(['role' => 'assistance']);
    }

    public function down(): void
    {
        DB::table('users')->where('role', 'assistance')->update(['role' => 'manager']);
        DB::table('employees')->where('type', 'assistance')->update(['type' => 'manager']);
    }
};
