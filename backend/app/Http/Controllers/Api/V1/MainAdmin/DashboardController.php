<?php

namespace App\Http\Controllers\Api\V1\MainAdmin;

use App\Http\Controllers\Controller;
use App\Models\Shop;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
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
            'monthly' => $this->monthly(self::MONTHS),
        ], 'Dashboard retrieved');
    }

    private const MONTHS = 6;

    /**
     * New and cumulative shops for the last $months calendar months (oldest first).
     *
     * @return list<array{month: string, label: string, new_shops: int, total_shops: int}>
     */
    private function monthly(int $months): array
    {
        $start = CarbonImmutable::now()->startOfMonth()->subMonths($months - 1);
        $created = Shop::query()->pluck('created_at');

        $before = $created->filter(fn ($at) => $at !== null && $at->lt($start))->count();
        $rows = [];
        $running = $before;

        for ($i = 0; $i < $months; $i++) {
            $from = $start->addMonths($i);
            $to = $from->addMonth();
            $new = $created->filter(fn ($at) => $at !== null && $at->gte($from) && $at->lt($to))->count();
            $running += $new;
            $rows[] = ['month' => $from->format('Y-m'), 'label' => $from->format('M'), 'new_shops' => $new, 'total_shops' => $running];
        }

        return $rows;
    }
}
