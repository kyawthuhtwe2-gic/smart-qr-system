<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->json('permissions')->nullable();
        });

        // Carry the old fixed types over as permission lists.
        $presets = [
            'staff' => ['sales', 'sales_history'],
            'assistance' => ['gold', 'sales', 'sales_history', 'warehouse', 'expenses'],
            'manager' => ['gold', 'sales', 'sales_history', 'warehouse', 'expenses'],
        ];
        foreach ($presets as $type => $permissions) {
            DB::table('employees')->where('type', $type)->update(['permissions' => json_encode($permissions)]);
        }

        DB::table('users')->whereIn('role', ['staff', 'assistance', 'manager', 'waiter'])->update(['role' => 'employee']);

        Schema::table('employees', function (Blueprint $table) {
            $table->dropIndex(['type']);
            $table->dropColumn('type');
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->string('type', 10)->default('staff')->index();
        });

        DB::table('employees')->whereRaw("permissions::text like '%warehouse%'")->update(['type' => 'assistance']);
        DB::table('users')->where('role', 'employee')->update(['role' => 'staff']);

        Schema::table('employees', function (Blueprint $table) {
            $table->dropColumn('permissions');
        });
    }
};
