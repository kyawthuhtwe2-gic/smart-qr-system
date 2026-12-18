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
            'silver_shops' => Shop::query()->where('package_key', Shop::PACKAGE_SILVER)->count(),
            'gold_shops' => Shop::query()->where('package_key', Shop::PACKAGE_GOLD)->count(),
            'monthly' => $this->monthly(self::MONTHS),
            'package_warnings' => $this->packageWarnings(),
        ], 'Dashboard retrieved');
    }

    /** Packages expiring within this many days count as "expiring soon". */
    private const EXPIRING_DAYS = 7;

    private const ALERT_LIMIT = 10;

    /**
     * Expired, expiring-soon and suspended packages. A shop in several states is listed once
     * (expired, then suspended, then expiring), but counted in each state.
     *
     * @return array{expiring_days: int, expired: int, expiring_soon: int, suspended: int, account_count: int, shops: list<array<string, mixed>>, expired_shops: list<array<string, mixed>>, suspended_shops: list<array<string, mixed>>}
     */
    private function packageWarnings(): array
    {
        $now = CarbonImmutable::now();
        $soon = $now->addDays(self::EXPIRING_DAYS);

        $expired = fn ($q) => $q->whereNotNull('package_expires_at')->where('package_expires_at', '<', $now);
        $expiring = fn ($q) => $q->whereNotNull('package_expires_at')->where('package_expires_at', '>=', $now)->where('package_expires_at', '<=', $soon);
        $suspended = fn ($q) => $q->where('package_status', Shop::PACKAGE_STATUS_SUSPENDED);

        $shops = Shop::query()
            ->with('admin:id,email,shop_id')
            ->where(fn ($q) => $q->where($expired)->orWhere($expiring)->orWhere($suspended))
            ->get()
            ->map(function (Shop $shop) use ($now) {
                $at = $shop->package_expires_at;
                $kind = $at !== null && $at->lt($now) ? 'expired'
                    : ($shop->package_status === Shop::PACKAGE_STATUS_SUSPENDED ? 'suspended' : 'expiring');

                return [
                    'id' => $shop->id,
                    'name' => $shop->name,
                    'admin_email' => $shop->admin?->email,
                    'package_key' => $shop->package_key,
                    'kind' => $kind,
                    'package_status' => $shop->package_status,
                    'expires_at' => $at?->toISOString(),
                ];
            })
            ->sortBy([
                fn ($a, $b) => ['expired' => 0, 'suspended' => 1, 'expiring' => 2][$a['kind']] <=> ['expired' => 0, 'suspended' => 1, 'expiring' => 2][$b['kind']],
                fn ($a, $b) => strcmp((string) $a['expires_at'], (string) $b['expires_at']),
            ])
            ->values();

        return [
            'expiring_days' => self::EXPIRING_DAYS,
            'expired' => Shop::query()->where($expired)->count(),
            'expiring_soon' => Shop::query()->where($expiring)->count(),
            'suspended' => Shop::query()->where($suspended)->count(),
            'account_count' => $shops->count(),
            'shops' => $shops->take(self::ALERT_LIMIT)->all(),
            'expired_shops' => $shops->where('kind', 'expired')->take(self::ALERT_LIMIT)->values()->all(),
            'suspended_shops' => $shops
                ->where('package_status', Shop::PACKAGE_STATUS_SUSPENDED)
                ->map(fn (array $shop) => array_merge($shop, ['kind' => 'suspended']))
                ->take(self::ALERT_LIMIT)
                ->values()
                ->all(),
        ];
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
