<?php

namespace App\Http\Controllers\Api\V1\MainAdmin;

use App\Http\Controllers\Controller;
use App\Models\Shop;
use App\Models\ShopPackageHistory;
use App\Models\User;
use App\Services\ShopPackageService;
use App\Support\ApiResponse;
use App\Support\PackageFeatures;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ShopPackageController extends Controller
{
    public function __construct(private readonly ShopPackageService $packages) {}

    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));

        $shops = Shop::query()
            ->with('admin:id,email,shop_id')
            ->when($search !== '', function ($query) use ($search) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower($search)).'%';
                $query->where(fn ($q) => $q->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereHas('admin', fn ($a) => $a->whereRaw('LOWER(email) LIKE ?', [$like])));
            })
            ->orderBy('id')
            ->get();

        return ApiResponse::success([
            'shops' => $shops->map(fn (Shop $s) => $this->payload($s))->all(),
            'packages' => [
                Shop::PACKAGE_SILVER => PackageFeatures::forPackage(Shop::PACKAGE_SILVER),
                Shop::PACKAGE_GOLD => PackageFeatures::forPackage(Shop::PACKAGE_GOLD),
            ],
            'pricing' => [
                Shop::PACKAGE_SILVER => $this->pricing(Shop::PACKAGE_SILVER),
                Shop::PACKAGE_GOLD => $this->pricing(Shop::PACKAGE_GOLD),
            ],
        ], 'Shop packages retrieved');
    }

    public function assign(Request $request, Shop $shop): JsonResponse
    {
        $data = $request->validate(['package_key' => ['required', Rule::in([Shop::PACKAGE_SILVER, Shop::PACKAGE_GOLD])]]);

        return $this->respond($this->packages->assign($shop, $data['package_key'], $this->actor($request)), 'Package updated');
    }

    public function expiry(Request $request, Shop $shop): JsonResponse
    {
        $data = $request->validate(['expires_at' => ['present', 'nullable', 'date']]);
        $expiresAt = $data['expires_at'] ? \Illuminate\Support\Carbon::parse($data['expires_at']) : null;

        return $this->respond($this->packages->setExpiry($shop, $expiresAt, $this->actor($request)), 'Expiration date updated');
    }

    public function renew(Request $request, Shop $shop): JsonResponse
    {
        $data = $request->validate(['expires_at' => ['required', 'date', 'after:now']]);

        return $this->respond(
            $this->packages->renew($shop, \Illuminate\Support\Carbon::parse($data['expires_at']), $this->actor($request)),
            'Package renewed',
        );
    }

    public function status(Request $request, Shop $shop): JsonResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in([Shop::PACKAGE_STATUS_ACTIVE, Shop::PACKAGE_STATUS_SUSPENDED])]]);

        return $this->respond($this->packages->setStatus($shop, $data['status'], $this->actor($request)), 'Package status updated');
    }

    public function history(Shop $shop): JsonResponse
    {
        $rows = ShopPackageHistory::query()
            ->where('shop_id', $shop->id)
            ->with('performer:id,email')
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->map(fn (ShopPackageHistory $h) => [
                'id' => $h->id,
                'action' => $h->action,
                'from_package' => $h->from_package,
                'to_package' => $h->to_package,
                'from_status' => $h->from_status,
                'to_status' => $h->to_status,
                'from_expires_at' => $h->from_expires_at?->toISOString(),
                'to_expires_at' => $h->to_expires_at?->toISOString(),
                'performed_by' => $h->performer?->email,
                'created_at' => $h->created_at?->toISOString(),
            ])->all();

        return ApiResponse::success($rows, 'Package history retrieved');
    }

    private function respond(Shop $shop, string $message): JsonResponse
    {
        return ApiResponse::success($this->payload($shop->load('admin:id,email,shop_id')), $message);
    }

    private function actor(Request $request): User
    {
        return $request->user();
    }

    /** @return array{amount: float|null, currency: string, period: string} */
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

    /** @return array<string, mixed> */
    private function payload(Shop $shop): array
    {
        return [
            'id' => $shop->id,
            'name' => $shop->name,
            'admin_email' => $shop->admin?->email,
            'package_key' => $shop->package_key,
            'effective_package' => $shop->effectivePackage(),
            'package_status' => $shop->package_status ?? Shop::PACKAGE_STATUS_ACTIVE,
            'package_expires_at' => $shop->package_expires_at?->toISOString(),
            'is_expired' => $shop->isPackageExpired(),
        ];
    }

}
