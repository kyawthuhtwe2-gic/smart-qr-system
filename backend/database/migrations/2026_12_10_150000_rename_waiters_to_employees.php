<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::rename('waiters', 'employees');

        Schema::table('sales', function (Blueprint $table) {
            $table->renameColumn('waiter_id', 'employee_id');
            $table->renameColumn('waiter_name_snapshot', 'employee_name_snapshot');
        });

        Schema::table('employees', function (Blueprint $table) {
            $table->string('type', 10)->default('staff')->index();
        });

        // Existing waiter logins become staff accounts.
        DB::table('users')->where('role', 'waiter')->update(['role' => 'staff']);
    }

    public function down(): void
    {
        DB::table('users')->where('role', 'staff')->update(['role' => 'waiter']);

        Schema::table('employees', function (Blueprint $table) {
            $table->dropColumn('type');
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->renameColumn('employee_id', 'waiter_id');
            $table->renameColumn('employee_name_snapshot', 'waiter_name_snapshot');
        });

        Schema::rename('employees', 'waiters');
    }
};
