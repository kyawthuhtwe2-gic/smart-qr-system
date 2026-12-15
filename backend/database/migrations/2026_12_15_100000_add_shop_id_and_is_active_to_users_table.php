<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('shop_id')->nullable()->after('role')->constrained('shops')->restrictOnDelete();
            $table->boolean('is_active')->default(true)->after('shop_id');
        });

        // Existing single-shop installs: the original admin owns the existing shop.
        $shopId = DB::table('shops')->orderBy('id')->value('id');
        $adminId = DB::table('users')->where('role', 'admin')->orderBy('id')->value('id');
        if ($shopId && $adminId) {
            DB::table('users')->where('id', $adminId)->update(['shop_id' => $shopId]);
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('shop_id');
            $table->dropColumn('is_active');
        });
    }
};
