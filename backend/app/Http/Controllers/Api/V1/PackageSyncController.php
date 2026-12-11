<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ActivatePackageRequest;
use App\Models\Item;
use App\Models\Purchase;
use App\Models\Shop;
use App\Models\Supplier;
use App\Services\StockService;
use App\Support\ApiResponse;
use App\Support\CurrentShop;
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
        $package = CurrentShop::packageKey();

        return ApiResponse::success($this->packageData($package), 'Package retrieved successfully');
    }

    /**
     * Activate Double Gold using the product key configured on the server.
     */
    public function activate(ActivatePackageRequest $request): JsonResponse
    {
        $shop = CurrentShop::require();
        $expectedKey = trim((string) config('shop.product_key'));

        if ($expectedKey === '') {
            return ApiResponse::error('Package activation is not configured on this server.', 503);
        }

        if (! hash_equals($expectedKey, (string) $request->validated('product_key'))) {
            return ApiResponse::error('The product key is invalid.', 422, [
                'product_key' => ['The product key is invalid.'],
            ]);
        }

        $shop->forceFill([
            'package_key' => Shop::PACKAGE_DOUBLE_GOLD,
            'activated_key_hash' => Shop::hashProductKey($expectedKey),
        ])->save();

        return ApiResponse::success(
            $this->packageData((string) $shop->package_key),
            'Double Gold package activated successfully',
        );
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

    /**
     * @return array{package: string, features: list<string>, packages: array<string, list<string>>, pricing: array<string, array{amount: float|null, currency: string, period: string}>}
     */
    private function packageData(string $package): array
    {
        return [
            'package' => $package,
            'features' => PackageFeatures::forPackage($package),
            'packages' => [
                Shop::PACKAGE_GOLD => PackageFeatures::forPackage(Shop::PACKAGE_GOLD),
                Shop::PACKAGE_DOUBLE_GOLD => PackageFeatures::forPackage(Shop::PACKAGE_DOUBLE_GOLD),
            ],
            'pricing' => [
                Shop::PACKAGE_GOLD => $this->pricing(Shop::PACKAGE_GOLD),
                Shop::PACKAGE_DOUBLE_GOLD => $this->pricing(Shop::PACKAGE_DOUBLE_GOLD),
            ],
        ];
    }

    /**
     * Configured price for a package. `amount` is null when no price is set.
     *
     * @return array{amount: float|null, currency: string, period: string}
     */
    private function pricing(string $package): array
    {
        $config = (array) config("shop.pricing.{$package}", []);
        $amount = $config['amount'] ?? null;

        return [
            'amount' => is_numeric($amount) ? (float) $amount : null,
            'currency' => strtoupper((string) ($config['currency'] ?? 'USD')),
            'period' => (string) ($config['period'] ?? ''),
        ];
    }
}
