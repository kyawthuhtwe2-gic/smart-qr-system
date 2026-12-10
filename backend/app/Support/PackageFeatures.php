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
        'invoice_issue' => Shop::PACKAGE_DOUBLE_GOLD,
        'reports' => Shop::PACKAGE_DOUBLE_GOLD,
        'suppliers' => Shop::PACKAGE_DOUBLE_GOLD,
        'warehouse' => Shop::PACKAGE_DOUBLE_GOLD,
        'expenses' => Shop::PACKAGE_DOUBLE_GOLD,
        'employees' => Shop::PACKAGE_DOUBLE_GOLD,
        'sync' => Shop::PACKAGE_DOUBLE_GOLD,
    ];

    /**
     * Permissions an admin can give an employee, and the features each one unlocks.
     * Most permissions come as a view permission plus an `_edit` permission that also allows
     * changing things (edit includes view). `sales_all` grants view access to other employees'
     * sales; it does not grant edit access. For Reports, edit means exporting.
     *
     * @var array<string, list<string>>
     */
    public const PERMISSIONS = [
        'sales' => ['sales'],
        'sales_edit' => ['sales', 'sales_edit', 'invoice_issue'],
        'sales_all' => ['sales'],
        'sales_history' => ['invoices'],
        'sales_history_edit' => ['invoices', 'invoice_issue'],
        'warehouse' => ['warehouse', 'suppliers'],
        'warehouse_edit' => ['warehouse', 'suppliers', 'warehouse_edit', 'suppliers_edit'],
        'expenses' => ['expenses'],
        'expenses_edit' => ['expenses', 'expenses_edit'],
        'employees' => ['employees'],
        'employees_edit' => ['employees', 'employees_edit'],
        'reports' => ['reports'],
        'reports_edit' => ['reports', 'reports_edit'],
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
