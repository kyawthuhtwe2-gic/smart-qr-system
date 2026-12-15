<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ItemResource;
use App\Services\DashboardService;
use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(private readonly DashboardService $dashboard) {}

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->canUse('dashboard'), 403);

        return ApiResponse::success([
            'stats' => $this->dashboard->stats(),
            'recent_menu_updates' => ItemResource::collection($this->dashboard->recentMenuUpdates()),
            'shop' => [
                'name' => CurrentShop::get()?->name,
                'currency' => CurrentShop::get()?->currency,
            ],
        ], 'Dashboard retrieved successfully');
    }
}
