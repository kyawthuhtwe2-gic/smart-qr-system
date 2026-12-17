<?php

namespace App\Http\Controllers\Api\V1\MainAdmin;

use App\Http\Controllers\Controller;
use App\Http\Requests\MainAdmin\ResetShopAdminPasswordRequest;
use App\Http\Requests\MainAdmin\StoreShopAdminRequest;
use App\Http\Requests\MainAdmin\UpdateShopAdminNameRequest;
use App\Models\Shop;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ShopAdminController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));

        $admins = User::query()
            ->where('role', User::ROLE_ADMIN)
            ->with('shop')
            ->when($search !== '', function ($query) use ($search) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower($search)).'%';
                $query->where(fn ($q) => $q->whereRaw('LOWER(email) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(name) LIKE ?', [$like]));
            })
            ->orderByDesc('id')
            ->get();

        return ApiResponse::success($admins->map(fn (User $u) => $this->payload($u))->all(), 'Shop admins retrieved');
    }

    public function store(StoreShopAdminRequest $request): JsonResponse
    {
        $email = $request->validated('email');

        $user = DB::transaction(function () use ($request, $email) {
            $local = Str::before($email, '@');
            $accountName = trim((string) $request->validated('name'));

            $shop = Shop::createForAccount([
                'name' => Str::limit($local, 100, '').' Shop',
                'currency' => 'USD',
                'tax_rate' => 5,
                'low_stock_threshold' => 5,
                'is_active' => true,
                'package_key' => Shop::PACKAGE_SILVER,
            ]);

            $user = new User(['name' => $accountName !== '' ? $accountName : Str::limit($local, 100, ''), 'email' => $email, 'password' => $request->validated('password')]);
            $user->role = User::ROLE_ADMIN;
            $user->phone = trim((string) $request->validated('phone')) ?: null;
            $user->shop_id = $shop->id;
            $user->is_active = true;
            $user->email_verified_at = now();
            $user->save();

            return $user;
        });

        return ApiResponse::success($this->payload($user->load('shop')), 'Shop admin created', 201);
    }

    public function updateName(UpdateShopAdminNameRequest $request, User $shopAdmin): JsonResponse
    {
        $this->ensureShopAdmin($shopAdmin);

        $shopAdmin->forceFill([
            'name' => trim($request->validated('name')),
            'phone' => trim((string) $request->validated('phone')) ?: null,
        ])->save();

        return ApiResponse::success($this->payload($shopAdmin->load('shop')), 'Account name updated');
    }

    public function resetPassword(ResetShopAdminPasswordRequest $request, User $shopAdmin): JsonResponse
    {
        $this->ensureShopAdmin($shopAdmin);

        DB::transaction(function () use ($request, $shopAdmin) {
            $shopAdmin->forceFill(['password' => $request->validated('password'), 'remember_token' => Str::random(60)])->save();
            $shopAdmin->tokens()->delete();
        });

        return ApiResponse::success(null, 'Password reset');
    }

    public function updateStatus(Request $request, User $shopAdmin): JsonResponse
    {
        $this->ensureShopAdmin($shopAdmin);
        $active = $request->validate(['is_active' => ['required', 'boolean']])['is_active'];

        DB::transaction(function () use ($shopAdmin, $active) {
            $shopAdmin->forceFill(['is_active' => $active])->save();
            $shopAdmin->shop?->forceFill(['is_active' => $active])->save();
            if (! $active) {
                $shopAdmin->tokens()->delete();
            }
        });

        return ApiResponse::success($this->payload($shopAdmin->load('shop')), $active ? 'Shop admin activated' : 'Shop admin deactivated');
    }

    public function destroy(User $shopAdmin): JsonResponse
    {
        $this->ensureShopAdmin($shopAdmin);

        $shop = $shopAdmin->shop;

        // Never destroy business records: a shop with sales must be deactivated instead.
        if ($shop && $shop->sales()->exists()) {
            return ApiResponse::error('This shop has sales records and cannot be deleted. Deactivate the account instead.', 409);
        }

        // Other accounts (e.g. a second admin) still depend on this shop.
        if ($shop && User::where('shop_id', $shop->id)->where('id', '!=', $shopAdmin->id)->exists()) {
            return ApiResponse::error('This shop is still used by other accounts.', 409);
        }

        DB::transaction(function () use ($shopAdmin, $shop) {
            $shopAdmin->tokens()->delete();
            $shopAdmin->delete();
            $shop?->delete();
        });

        return ApiResponse::success(null, 'Shop admin deleted');
    }

    /** Route binding is by id; only Shop Admin accounts may be managed here. */
    private function ensureShopAdmin(User $user): void
    {
        abort_unless($user->role === User::ROLE_ADMIN, 404);
    }

    /** @return array<string, mixed> */
    private function payload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'phone' => $user->phone,
            'email' => $user->email,
            'is_active' => (bool) $user->is_active,
            'created_at' => $user->created_at?->toISOString(),
            'shop' => $user->shop ? [
                'id' => $user->shop->id,
                'name' => $user->shop->name,
                'package_key' => $user->shop->package_key,
                'package_status' => $user->shop->package_status ?? Shop::PACKAGE_STATUS_ACTIVE,
                'package_expires_at' => $user->shop->package_expires_at?->toISOString(),
                'is_expired' => $user->shop->isPackageExpired(),
                'is_active' => (bool) $user->shop->is_active,
            ] : null,
        ];
    }
}
