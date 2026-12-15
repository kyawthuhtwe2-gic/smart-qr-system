<?php

namespace App\Http\Controllers\Api\V1\MainAdmin;

use App\Http\Controllers\Controller;
use App\Models\Shop;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        return ApiResponse::success([
            'total_shops' => Shop::query()->count(),
            'active_shops' => Shop::query()->where('is_active', true)->count(),
            'gold_shops' => Shop::query()->where('package_key', Shop::PACKAGE_GOLD)->count(),
            'double_gold_shops' => Shop::query()->where('package_key', Shop::PACKAGE_DOUBLE_GOLD)->count(),
        ], 'Dashboard retrieved');
    }
}
