<?php

namespace App\Support;

use App\Models\Shop;

class CurrentShop
{
    public static function get(): ?Shop
    {
        // A Shop Admin is bound to their own shop; accounts without one keep the legacy single-shop lookup.
        $shopId = auth()->user()?->shop_id;
        $shop = $shopId ? Shop::query()->find($shopId) : null;

        if ($shop) {
            return $shop;
        }

        return Shop::current();
    }

    public static function require(): Shop
    {
        $shopId = auth()->user()?->shop_id;

        return $shopId ? Shop::query()->findOrFail($shopId) : Shop::query()->firstOrFail();
    }

    public static function packageKey(): string
    {
        return static::get()?->effectivePackage() ?? Shop::PACKAGE_GOLD;
    }
}
