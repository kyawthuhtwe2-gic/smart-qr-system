<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('shops', function (Blueprint $table) {
            $table->string('package_key', 32)->default('gold')->index();
            $table->decimal('tax_rate', 7, 4)->default('0.0000');
        });
    }

    public function down(): void
    {
        Schema::table('shops', function (Blueprint $table) {
            $table->dropIndex(['package_key']);
            $table->dropColumn(['package_key', 'tax_rate']);
        });
    }
};
