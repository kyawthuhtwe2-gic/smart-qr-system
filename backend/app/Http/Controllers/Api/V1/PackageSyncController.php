<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Item;
use App\Models\Purchase;
use App\Models\Shop;
use App\Models\Supplier;
use App\Services\StockService;
use App\Support\ApiResponse;
use App\Support\PackageFeatures;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Artisan;

class PackageSyncController extends Controller
{
    public function __construct(private readonly StockService $stock) {}

    /**
     * The current package and the features it includes.
     */
    public function package(): JsonResponse
    {
        $package = (string) config('shop.default_package');

        return ApiResponse::success([
            'package' => $package,
            'features' => PackageFeatures::forPackage($package),
            'packages' => [
                'gold' => PackageFeatures::forPackage(Shop::PACKAGE_GOLD),
                'double_gold' => PackageFeatures::forPackage(Shop::PACKAGE_DOUBLE_GOLD),
            ],
        ], 'Package retrieved successfully');
    }

    /**
     * Step 1: bring the database schema up to date.
     */
    public function migrate(): JsonResponse
    {
        Artisan::call('migrate', ['--force' => true]);

        return ApiResponse::success(['output' => trim(Artisan::output())], 'Database schema is up to date');
    }

    /**
     * Step 2: make menu availability match stock.
     */
    public function availability(): JsonResponse
    {
        return ApiResponse::success($this->stock->syncAvailability(), 'Item availability synced');
    }

    /**
     * Step 3: report what is in the database now.
     */
    public function summary(): JsonResponse
    {
        return ApiResponse::success([
            'items' => Item::query()->count(),
            'out_of_stock' => Item::query()->where('stock_quantity', '<=', 0)->count(),
            'suppliers' => Supplier::query()->count(),
            'purchases' => Purchase::query()->count(),
        ], 'Database summary retrieved');
    }
}
