<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const AREAS = ['sales', 'sales_history', 'warehouse', 'expenses', 'employees', 'reports'];

    /** Employees keep what they could already do: every area they hold also gets its edit permission. */
    public function up(): void
    {
        DB::table('employees')->whereNotNull('permissions')->orderBy('id')->each(function ($employee): void {
            $held = json_decode($employee->permissions, true) ?: [];
            foreach (self::AREAS as $area) {
                if (in_array($area, $held, true)) {
                    $held[] = $area.'_edit';
                }
            }
            DB::table('employees')->where('id', $employee->id)->update(['permissions' => json_encode(array_values(array_unique($held)))]);
        });
    }

    public function down(): void
    {
        $edits = array_map(fn (string $area): string => $area.'_edit', self::AREAS);
        DB::table('employees')->whereNotNull('permissions')->orderBy('id')->each(function ($employee) use ($edits): void {
            $held = array_values(array_diff(json_decode($employee->permissions, true) ?: [], $edits));
            DB::table('employees')->where('id', $employee->id)->update(['permissions' => json_encode($held)]);
        });
    }
};
