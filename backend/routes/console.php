<?php

use App\Models\Item;
use App\Support\PackageFeatures;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('stock:sync-availability', function () {
    if (! PackageFeatures::allows((string) config('shop.default_package'), 'warehouse')) {
        $this->error('Warehouse is only available on the double_gold package.');

        return 1;
    }

    $hidden = Item::query()->where('stock_quantity', '<=', 0)->where('is_available', true)->update(['is_available' => false]);
    $shown = Item::query()->where('stock_quantity', '>', 0)->where('is_available', false)->count();

    $this->info("Hid {$hidden} item(s) with no stock.");
    if ($shown > 0) {
        $this->line("{$shown} hidden item(s) have stock; left unchanged (admin may have hidden them).");
    }
})->purpose('Hide menu items that have no stock (double_gold only)');
