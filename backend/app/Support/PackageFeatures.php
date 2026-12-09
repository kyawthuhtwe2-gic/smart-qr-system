<?php

namespace App\Support;

use App\Models\Shop;

class PackageFeatures
{
    private const FEATURE_PACKAGES = [
        'dashboard' => Shop::PACKAGE_GOLD,
        'categories' => Shop::PACKAGE_GOLD,
        'items' => Shop::PACKAGE_GOLD,
        'qr_codes' => Shop::PACKAGE_GOLD,
        'shop_settings' => Shop::PACKAGE_GOLD,
        'menu_customization' => Shop::PACKAGE_GOLD,
        'business_card' => Shop::PACKAGE_GOLD,
        'sales' => Shop::PACKAGE_DOUBLE_GOLD,
        'invoices' => Shop::PACKAGE_DOUBLE_GOLD,
        'reports' => Shop::PACKAGE_DOUBLE_GOLD,
        'suppliers' => Shop::PACKAGE_DOUBLE_GOLD,
        'warehouse' => Shop::PACKAGE_DOUBLE_GOLD,
    ];

    public static function allows(string $package, string $feature): bool
    {
        $requiredPackage = self::FEATURE_PACKAGES[$feature] ?? null;

        if ($requiredPackage === null) {
            return false;
        }

        if ($package === Shop::PACKAGE_DOUBLE_GOLD) {
            return true;
        }

        return $package === Shop::PACKAGE_GOLD && $requiredPackage === Shop::PACKAGE_GOLD;
    }
}
