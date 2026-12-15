<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('shops', function (Blueprint $table) {
            $table->string('package_status', 20)->default('active');
            $table->timestamp('package_expires_at')->nullable();
        });

        Schema::create('shop_package_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shop_id')->constrained()->cascadeOnDelete();
            $table->string('action', 30);
            $table->string('from_package', 20)->nullable();
            $table->string('to_package', 20)->nullable();
            $table->string('from_status', 20)->nullable();
            $table->string('to_status', 20)->nullable();
            $table->timestamp('from_expires_at')->nullable();
            $table->timestamp('to_expires_at')->nullable();
            $table->foreignId('performed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['shop_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shop_package_histories');
        Schema::table('shops', function (Blueprint $table) {
            $table->dropColumn(['package_status', 'package_expires_at']);
        });
    }
};
