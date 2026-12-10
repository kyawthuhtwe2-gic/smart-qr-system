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
        'expenses' => Shop::PACKAGE_DOUBLE_GOLD,
        'employees' => Shop::PACKAGE_DOUBLE_GOLD,
        'sync' => Shop::PACKAGE_DOUBLE_GOLD,
    ];

    /**
     * Features an employee role may use on top of what its package gives the shop.
     * Admins may use everything. Assistance users also get every Gold feature (see roleAllows).
     */
    private const ROLE_FEATURES = [
        'assistance' => ['sales', 'invoices', 'warehouse', 'suppliers', 'expenses'],
        'staff' => ['sales', 'invoices'],
    ];

    public static function roleAllows(string $role, string $feature): bool
    {
        if ($role === 'admin') {
            return true;
        }

        if ($role === 'assistance' && (self::FEATURE_PACKAGES[$feature] ?? null) === Shop::PACKAGE_GOLD) {
            return true;
        }

        return in_array($feature, self::ROLE_FEATURES[$role] ?? [], true);
    }

    /**
     * Feature keys included in a package.
     *
     * @return list<string>
     */
    public static function forPackage(string $package): array
    {
        return array_values(array_filter(array_keys(self::FEATURE_PACKAGES), fn (string $feature) => self::allows($package, $feature)));
    }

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
