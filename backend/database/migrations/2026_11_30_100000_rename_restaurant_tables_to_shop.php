<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::rename('restaurants', 'shops');
        Schema::rename('restaurant_tables', 'shop_tables');
    }

    public function down(): void
    {
        Schema::rename('shops', 'restaurants');
        Schema::rename('shop_tables', 'restaurant_tables');
    }
};
