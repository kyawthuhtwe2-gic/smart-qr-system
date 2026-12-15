<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const TABLES = [
        'categories',
        'items',
        'shop_tables',
        'settings',
        'suppliers',
        'purchases',
        'purchase_items',
        'stock_movements',
        'expenses',
        'employees',
        'sale_items',
        'payments',
        'invoices',
        'refunds',
    ];

    public function up(): void
    {
        $this->dropSingleColumnUnique('shop_tables', ['table_number']);
        $this->dropSingleColumnUnique('settings', ['key']);

        foreach (self::TABLES as $tableName) {
            Schema::table($tableName, function (Blueprint $table): void {
                $table->foreignId('shop_id')->nullable()->after('id')->constrained()->cascadeOnDelete();
            });
        }

        $shopId = DB::table('shops')->orderBy('id')->value('id');

        if ($shopId !== null) {
            DB::table('users')->whereNull('shop_id')->where('role', '!=', 'main_admin')->update(['shop_id' => $shopId]);

            foreach (self::TABLES as $tableName) {
                DB::table($tableName)->whereNull('shop_id')->update(['shop_id' => $shopId]);
            }
        }

        foreach (['sale_items', 'payments', 'invoices', 'refunds'] as $tableName) {
            DB::table($tableName)->whereNotNull('sale_id')->update([
                'shop_id' => DB::raw("(SELECT shop_id FROM sales WHERE sales.id = {$tableName}.sale_id)"),
            ]);
        }
        DB::table('purchase_items')->whereNotNull('purchase_id')->update([
            'shop_id' => DB::raw('(SELECT shop_id FROM purchases WHERE purchases.id = purchase_items.purchase_id)'),
        ]);
        DB::table('employees')->whereNotNull('user_id')->update([
            'shop_id' => DB::raw('(SELECT shop_id FROM users WHERE users.id = employees.user_id)'),
        ]);
        DB::table('stock_movements')->whereNotNull('sale_id')->update([
            'shop_id' => DB::raw('(SELECT shop_id FROM sales WHERE sales.id = stock_movements.sale_id)'),
        ]);
        DB::table('stock_movements')->whereNotNull('purchase_id')->update([
            'shop_id' => DB::raw('(SELECT shop_id FROM purchases WHERE purchases.id = stock_movements.purchase_id)'),
        ]);

        Schema::table('shop_tables', function (Blueprint $table): void {
            $table->unique(['shop_id', 'table_number']);
        });

        Schema::table('settings', function (Blueprint $table): void {
            $table->unique(['shop_id', 'key']);
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table): void {
            $table->dropUnique(['shop_id', 'key']);
        });
        Schema::table('shop_tables', function (Blueprint $table): void {
            $table->dropUnique(['shop_id', 'table_number']);
        });

        $this->restoreSingleColumnUnique('settings', 'key');
        $this->restoreSingleColumnUnique('shop_tables', 'table_number');

        foreach (array_reverse(self::TABLES) as $tableName) {
            Schema::table($tableName, function (Blueprint $table): void {
                $table->dropConstrainedForeignId('shop_id');
            });
        }
    }

    private function dropSingleColumnUnique(string $tableName, array $columns): void
    {
        foreach (Schema::getIndexes($tableName) as $index) {
            if (($index['unique'] ?? false) && ($index['columns'] ?? []) === $columns) {
                Schema::table($tableName, function (Blueprint $table) use ($index): void {
                    $table->dropUnique($index['name']);
                });
            }
        }
    }

    private function restoreSingleColumnUnique(string $tableName, string $column): void
    {
        Schema::table($tableName, function (Blueprint $table) use ($column): void {
            $table->unique($column);
        });
    }
};
