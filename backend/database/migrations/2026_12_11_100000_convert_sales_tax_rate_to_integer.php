<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('sales')->update(['tax_rate' => DB::raw('ROUND(tax_rate)')]);

        Schema::table('sales', function (Blueprint $table) {
            $table->unsignedTinyInteger('tax_rate')->default(0)->change();
        });
    }

    public function down(): void
    {
        Schema::table('sales', function (Blueprint $table) {
            $table->decimal('tax_rate', 7, 4)->default('0.0000')->change();
        });
    }
};
