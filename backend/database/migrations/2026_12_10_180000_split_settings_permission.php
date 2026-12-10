<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const VIEW = ['shop_settings', 'business_card', 'customize'];

    private const EDIT = ['shop_settings_edit', 'business_card_edit', 'customize_edit'];

    /** The single Settings permission becomes Shop setting, Business card and Customize. */
    public function up(): void
    {
        DB::table('employees')->whereNotNull('permissions')->orderBy('id')->each(function ($employee): void {
            $held = json_decode($employee->permissions, true) ?: [];
            $expanded = array_diff($held, ['settings', 'settings_edit']);
            if (in_array('settings', $held, true)) {
                $expanded = array_merge($expanded, self::VIEW);
            }
            if (in_array('settings_edit', $held, true)) {
                $expanded = array_merge($expanded, self::VIEW, self::EDIT);
            }
            DB::table('employees')->where('id', $employee->id)->update(['permissions' => json_encode(array_values(array_unique($expanded)))]);
        });
    }

    public function down(): void
    {
        DB::table('employees')->whereNotNull('permissions')->orderBy('id')->each(function ($employee): void {
            $held = json_decode($employee->permissions, true) ?: [];
            $rest = array_diff($held, self::VIEW, self::EDIT);
            if (array_intersect($held, self::EDIT)) {
                $rest[] = 'settings_edit';
            } elseif (array_intersect($held, self::VIEW)) {
                $rest[] = 'settings';
            }
            DB::table('employees')->where('id', $employee->id)->update(['permissions' => json_encode(array_values($rest))]);
        });
    }
};
