<?php

namespace App\Support;

use App\Models\Shop;

class CurrentShop
{
    public static function get(): ?Shop
    {
        return Shop::current();
    }

    public static function require(): Shop
    {
        return Shop::query()->firstOrFail();
    }

    public static function packageKey(): string
    {
        return (string) (static::get()?->package_key ?? Shop::PACKAGE_GOLD);
    }
}
