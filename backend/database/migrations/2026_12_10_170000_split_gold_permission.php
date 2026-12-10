<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const VIEW = ['dashboard', 'categories', 'items', 'qr_codes', 'settings'];

    private const EDIT = ['dashboard', 'categories_edit', 'items_edit', 'qr_codes_edit', 'settings_edit'];

    /** The Gold package permissions become one permission per feature. */
    public function up(): void
    {
        DB::table('employees')->whereNotNull('permissions')->orderBy('id')->each(function ($employee): void {
            $held = json_decode($employee->permissions, true) ?: [];
            $expanded = array_values(array_unique(array_merge(
                array_diff($held, ['gold', 'gold_edit']),
                in_array('gold_edit', $held, true) ? self::EDIT : (in_array('gold', $held, true) ? self::VIEW : []),
            )));
            DB::table('employees')->where('id', $employee->id)->update(['permissions' => json_encode($expanded)]);
        });
    }

    public function down(): void
    {
        DB::table('employees')->whereNotNull('permissions')->orderBy('id')->each(function ($employee): void {
            $held = json_decode($employee->permissions, true) ?: [];
            $gold = in_array('settings_edit', $held, true) ? ['gold_edit'] : (in_array('dashboard', $held, true) ? ['gold'] : []);
            $rest = array_diff($held, self::VIEW, self::EDIT);
            DB::table('employees')->where('id', $employee->id)->update(['permissions' => json_encode(array_values(array_merge($rest, $gold)))]);
        });
    }
};
