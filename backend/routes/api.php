<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\EmployeeController;
use App\Http\Controllers\Api\V1\ExpenseController;
use App\Http\Controllers\Api\V1\InvoicesController;
use App\Http\Controllers\Api\V1\ItemController;
use App\Http\Controllers\Api\V1\MainAdmin\AuthController as MainAdminAuthController;
use App\Http\Controllers\Api\V1\MainAdmin\DashboardController as MainAdminDashboardController;
use App\Http\Controllers\Api\V1\MainAdmin\ShopAdminController;
use App\Http\Controllers\Api\V1\MainAdmin\ShopPackageController;
use App\Http\Controllers\Api\V1\MenuThemeController;
use App\Http\Controllers\Api\V1\PackageSyncController;
use App\Http\Controllers\Api\V1\PaymentsController;
use App\Http\Controllers\Api\V1\PublicBrandingController;
use App\Http\Controllers\Api\V1\PublicMenuController;
use App\Http\Controllers\Api\V1\PurchaseController;
use App\Http\Controllers\Api\V1\RefundsController;
use App\Http\Controllers\Api\V1\ReportsController;
use App\Http\Controllers\Api\V1\SaleItemsController;
use App\Http\Controllers\Api\V1\SalesController;
use App\Http\Controllers\Api\V1\ShopSettingsController;
use App\Http\Controllers\Api\V1\ShopTableController;
use App\Http\Controllers\Api\V1\StockAdjustmentController;
use App\Http\Controllers\Api\V1\StockController;
use App\Http\Controllers\Api\V1\SupplierController;
use App\Http\Controllers\Api\V1\TableQrController;
use App\Support\ApiResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::get('health', function () {
    try {
        DB::connection()->select('SELECT 1');

        return ApiResponse::success([
            'status' => 'ok',
            'database' => 'connected',
        ], 'Service is healthy');
    } catch (Throwable $exception) {
        report($exception);

        return ApiResponse::error('Database unavailable', 503, [
            'database' => 'disconnected',
        ]);
    }
});

Route::prefix('v1')->middleware('throttle:global')->group(function () {
    // Auth (public)
    Route::prefix('auth')->group(function () {
        Route::post('login', [AuthController::class, 'login'])->middleware('throttle:login');
        Route::post('forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:password-reset');
        Route::post('reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:password-reset');
    });

    // Main Admin (separate from shop admin)
    Route::prefix('main-admin')->group(function () {
        Route::post('auth/login', [MainAdminAuthController::class, 'login'])->middleware('throttle:login');
        Route::middleware(['auth:sanctum', 'main.admin', 'throttle:api'])->group(function () {
            Route::post('auth/logout', [MainAdminAuthController::class, 'logout']);
            Route::get('auth/me', [MainAdminAuthController::class, 'me']);
            Route::get('dashboard', [MainAdminDashboardController::class, 'index']);
            Route::get('packages', [ShopPackageController::class, 'index']);
            Route::get('shops/{shop}/package-history', [ShopPackageController::class, 'history']);
            Route::put('shops/{shop}/package', [ShopPackageController::class, 'assign']);
            Route::put('shops/{shop}/package/expiry', [ShopPackageController::class, 'expiry']);
            Route::post('shops/{shop}/package/renew', [ShopPackageController::class, 'renew']);
            Route::patch('shops/{shop}/package/status', [ShopPackageController::class, 'status']);
            Route::post('shop-admins/{shopAdmin}/reset-password', [ShopAdminController::class, 'resetPassword']);
            Route::patch('shop-admins/{shopAdmin}/name', [ShopAdminController::class, 'updateName']);
            Route::patch('shop-admins/{shopAdmin}/status', [ShopAdminController::class, 'updateStatus']);
            Route::apiResource('shop-admins', ShopAdminController::class)->parameters(['shop-admins' => 'shopAdmin'])->except(['show', 'update']);
        });
    });

    // Shop name + logo for the login screen (no login, rate limited)
    Route::get('public/branding', [PublicBrandingController::class, 'show'])->middleware('throttle:public-menu');

    // Public customer menu (no login, rate limited)
    Route::prefix('public/menu/{token}')->middleware('throttle:public-menu')->group(function () {
        Route::get('/', [PublicMenuController::class, 'show']);
        Route::get('categories', [PublicMenuController::class, 'categories']);
        Route::get('items', [PublicMenuController::class, 'items']);
    });

    // Admin (protected)
    Route::middleware(['auth:sanctum', 'not.main.admin', 'shop.package', 'throttle:api'])->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('auth/me', [AuthController::class, 'me']);
        Route::get('dashboard', [DashboardController::class, 'index'])->middleware('throttle:heavy');

        Route::get('settings/shop', [ShopSettingsController::class, 'show']);
        Route::put('settings/shop', [ShopSettingsController::class, 'update'])->middleware('throttle:uploads');
        Route::get('settings/shop/logo', [ShopSettingsController::class, 'logo']);
        Route::get('settings/package', [PackageSyncController::class, 'package'])->middleware('can.edit:package');
        Route::prefix('settings/sync')->middleware(['admin', 'package.feature:sync', 'throttle:heavy'])->group(function () {
            Route::post('migrate', [PackageSyncController::class, 'migrate']);
            Route::post('availability', [PackageSyncController::class, 'availability']);
            Route::get('summary', [PackageSyncController::class, 'summary']);
        });
        Route::get('settings/menu-theme', [MenuThemeController::class, 'show']);
        Route::put('settings/menu-theme', [MenuThemeController::class, 'update']);

        Route::post('categories/reorder', [CategoryController::class, 'reorder']);
        Route::apiResource('categories', CategoryController::class);

        Route::patch('tables/{table}/status', [ShopTableController::class, 'updateStatus']);
        Route::get('tables/{table}/qr', [TableQrController::class, 'show'])->middleware('throttle:heavy');
        Route::get('tables/{table}/qr/print', [TableQrController::class, 'printData'])->middleware('throttle:heavy');
        Route::get('tables/{table}/qr/download', [TableQrController::class, 'download'])->middleware('throttle:heavy');
        Route::post('tables/{table}/qr/regenerate', [TableQrController::class, 'regenerate'])->middleware('throttle:30,1');
        Route::apiResource('tables', ShopTableController::class);

        Route::patch('items/{item}/availability', [ItemController::class, 'updateAvailability']);
        Route::post('items', [ItemController::class, 'store'])->middleware('throttle:uploads')->name('items.store');
        Route::match(['put', 'patch'], 'items/{item}', [ItemController::class, 'update'])->middleware('throttle:uploads')->name('items.update');
        Route::apiResource('items', ItemController::class)->except(['store', 'update'])->parameters(['items' => 'item']);

        Route::prefix('sales')->middleware(['package.feature:sales'])->group(function () {
            Route::get('config', [SalesController::class, 'config']);
            Route::get('/', [SalesController::class, 'index']);
            Route::post('/', [SalesController::class, 'store'])->middleware('can.edit:sales_insert');
            Route::get('{sale}', [SalesController::class, 'show']);
            Route::post('{sale}/items', [SaleItemsController::class, 'store'])->middleware('can.edit:sales_update');
            Route::post('{sale}/payments', [PaymentsController::class, 'store'])->middleware('can.edit:sales_history_insert');
            Route::post('{sale}/refunds', [RefundsController::class, 'store'])->middleware('can.edit:refunds_insert');
        });

        Route::middleware(['package.feature:invoices'])->group(function () {
            Route::post('sales/{sale}/invoice', [InvoicesController::class, 'issue'])->middleware(['package.feature:invoice_issue', 'can.edit:sales_history_insert']);
            Route::get('invoices', [InvoicesController::class, 'index']);
            Route::get('invoices/{invoice}', [InvoicesController::class, 'show']);
        });

        Route::middleware(['package.feature:suppliers'])->group(function () {
            Route::apiResource('suppliers', SupplierController::class)->only(['index', 'show']);
            Route::apiResource('suppliers', SupplierController::class)->except(['index', 'show'])->middleware('can.crud:warehouse');
        });

        Route::middleware(['package.feature:employees'])->group(function () {
            Route::apiResource('employees', EmployeeController::class)->only(['index', 'show']);
            Route::apiResource('employees', EmployeeController::class)->except(['index', 'show'])->middleware('can.crud:employees');
        });

        Route::prefix('warehouse')->middleware(['package.feature:expenses'])->group(function () {
            Route::get('expenses/categories', [ExpenseController::class, 'categories']);
            Route::get('expenses', [ExpenseController::class, 'index']);
            Route::apiResource('expenses', ExpenseController::class)->only(['store', 'update', 'destroy'])->middleware('can.crud:expenses');
        });

        Route::prefix('warehouse')->middleware(['package.feature:warehouse'])->group(function () {
            Route::get('stock', [StockController::class, 'index']);
            Route::get('stock/{item}/movements', [StockController::class, 'movements']);
            Route::get('adjustments', [StockAdjustmentController::class, 'index']);
            Route::post('adjustments', [StockAdjustmentController::class, 'store'])->middleware('can.edit:warehouse_update');
            Route::get('adjustments/{adjustment}', [StockAdjustmentController::class, 'show']);
            Route::get('purchases', [PurchaseController::class, 'index']);
            Route::post('purchases', [PurchaseController::class, 'store'])->middleware('can.edit:warehouse_insert');
            Route::get('purchases/{purchase}', [PurchaseController::class, 'show']);
        });

        Route::get('reports/stock', [ReportsController::class, 'stock'])->middleware('package.feature:stock_alerts');

        Route::prefix('reports')->middleware(['package.feature:reports'])->group(function () {
            Route::get('dashboard', [ReportsController::class, 'dashboard'])->middleware('throttle:heavy');
            Route::get('sales', [ReportsController::class, 'sales']);
            Route::get('daily', [ReportsController::class, 'daily']);
            Route::get('monthly', [ReportsController::class, 'monthly']);
            Route::get('products', [ReportsController::class, 'products']);
            Route::get('categories', [ReportsController::class, 'categories']);
            Route::get('cash', [ReportsController::class, 'cash']);
            Route::get('refunds', [ReportsController::class, 'refunds']);
            Route::get('purchases', [ReportsController::class, 'purchases'])->middleware('package.feature:warehouse');
            Route::get('profit', [ReportsController::class, 'profit'])->middleware('package.feature:warehouse');
            Route::get('expenses', [ReportsController::class, 'expenses'])->middleware('package.feature:expenses');
            Route::get('export', [ReportsController::class, 'export'])->middleware(['can.edit:reports_update', 'throttle:heavy']);
        });
    });
});
