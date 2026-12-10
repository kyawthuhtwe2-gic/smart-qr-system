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
     * Permissions an admin can give an employee, and the features each one unlocks.
     * Categories, items, QR codes and settings come as a view permission plus an `_edit` permission
     * that also allows changing them (edit includes view).
     *
     * @var array<string, list<string>>
     */
    public const PERMISSIONS = [
        'sales' => ['sales'],
        'sales_history' => ['invoices'],
        'warehouse' => ['warehouse', 'suppliers'],
        'expenses' => ['expenses'],
        'employees' => ['employees'],
        'reports' => ['reports'],
        'dashboard' => ['dashboard'],
        'categories' => ['categories'],
        'categories_edit' => ['categories', 'categories_edit'],
        'items' => ['items'],
        'items_edit' => ['items', 'items_edit'],
        'qr_codes' => ['qr_codes'],
        'qr_codes_edit' => ['qr_codes', 'qr_codes_edit'],
        'shop_settings' => ['shop_settings'],
        'shop_settings_edit' => ['shop_settings', 'shop_settings_edit'],
        'business_card' => ['business_card', 'qr_codes'],
        'business_card_edit' => ['business_card', 'qr_codes', 'business_card_edit'],
        'customize' => ['menu_customization'],
        'customize_edit' => ['menu_customization', 'customize_edit'],
    ];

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
