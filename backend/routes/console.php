<?php

use App\Models\Shop;
use App\Services\StockService;
use App\Support\PackageFeatures;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('stock:sync-availability', function () {
    if (! PackageFeatures::allows((string) (Shop::current()?->package_key ?? Shop::PACKAGE_GOLD), 'warehouse')) {
        $this->error('Warehouse is only available on the double_gold package.');

        return 1;
    }

    $result = app(StockService::class)->syncAvailability();
    $hidden = $result['hidden'];
    $shown = $result['hidden_with_stock'];

    $this->info("Hid {$hidden} item(s) with no stock.");
    if ($shown > 0) {
        $this->line("{$shown} hidden item(s) have stock; left unchanged (admin may have hidden them).");
    }
})->purpose('Hide menu items that have no stock (double_gold only)');
