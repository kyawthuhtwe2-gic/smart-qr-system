<?php

namespace App\Services;

use App\Models\Shop;
use App\Models\ShopPackageHistory;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/** Main Admin package changes. Every change is recorded in shop_package_histories. */
class ShopPackageService
{
    /** Assign Gold or Double Gold. */
    public function assign(Shop $shop, string $package, User $by): Shop
    {
        return $this->apply($shop, $by, function (Shop $shop) use ($package): string {
            $order = [Shop::PACKAGE_GOLD => 1, Shop::PACKAGE_DOUBLE_GOLD => 2];
            $action = ($order[$package] <=> $order[$shop->package_key]) > 0 ? 'upgraded'
                : (($order[$package] <=> $order[$shop->package_key]) < 0 ? 'downgraded' : 'assigned');

            $shop->forceFill(['package_key' => $package]);

            return $action;
        });
    }

    public function setExpiry(Shop $shop, ?CarbonInterface $expiresAt, User $by): Shop
    {
        return $this->apply($shop, $by, function (Shop $shop) use ($expiresAt): string {
            $shop->forceFill(['package_expires_at' => $expiresAt]);

            return 'expiry_updated';
        });
    }

    /** Extend to a new future date and make sure the package is active again. */
    public function renew(Shop $shop, CarbonInterface $expiresAt, User $by): Shop
    {
        return $this->apply($shop, $by, function (Shop $shop) use ($expiresAt): string {
            $shop->forceFill(['package_expires_at' => $expiresAt, 'package_status' => Shop::PACKAGE_STATUS_ACTIVE]);

            return 'renewed';
        });
    }

    public function setStatus(Shop $shop, string $status, User $by): Shop
    {
        return $this->apply($shop, $by, function (Shop $shop) use ($status): string {
            $shop->forceFill(['package_status' => $status]);

            return $status === Shop::PACKAGE_STATUS_SUSPENDED ? 'suspended' : 'activated';
        });
    }

    /** @param  callable(Shop): string  $mutate  sets attributes on the locked shop and returns the history action */
    private function apply(Shop $shop, User $by, callable $mutate): Shop
    {
        return DB::transaction(function () use ($shop, $by, $mutate) {
            $shop = Shop::query()->lockForUpdate()->findOrFail($shop->id);
            $before = $shop->only(['package_key', 'package_status', 'package_expires_at']);

            $action = $mutate($shop);
            $shop->saveQuietly();

            ShopPackageHistory::create([
                'shop_id' => $shop->id,
                'action' => $action,
                'from_package' => $before['package_key'],
                'to_package' => $shop->package_key,
                'from_status' => $before['package_status'],
                'to_status' => $shop->package_status,
                'from_expires_at' => $before['package_expires_at'],
                'to_expires_at' => $shop->package_expires_at,
                'performed_by' => $by->id,
            ]);

            return $shop->refresh();
        });
    }
}
