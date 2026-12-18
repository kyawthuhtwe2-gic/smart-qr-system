<?php

namespace App\Support;

use App\Models\Shop;

class PackageFeatures
{
    private const FEATURE_PACKAGES = [
        'dashboard' => Shop::PACKAGE_SILVER,
        'categories' => Shop::PACKAGE_SILVER,
        'items' => Shop::PACKAGE_SILVER,
        'qr_codes' => Shop::PACKAGE_SILVER,
        'shop_settings' => Shop::PACKAGE_SILVER,
        'menu_customization' => Shop::PACKAGE_SILVER,
        'business_card' => Shop::PACKAGE_SILVER,
        'sales' => Shop::PACKAGE_GOLD,
        'invoices' => Shop::PACKAGE_GOLD,
        'invoice_issue' => Shop::PACKAGE_GOLD,
        'reports' => Shop::PACKAGE_GOLD,
        'stock_alerts' => Shop::PACKAGE_GOLD,
        'suppliers' => Shop::PACKAGE_GOLD,
        'warehouse' => Shop::PACKAGE_GOLD,
        'expenses' => Shop::PACKAGE_GOLD,
        'employees' => Shop::PACKAGE_GOLD,
        'sync' => Shop::PACKAGE_GOLD,
    ];

    /**
     * CRUD permissions and the package features each one unlocks. Legacy `_edit` keys remain
     * accepted for employees whose permissions have not yet been resaved. `sales_all` grants
     * read access to other employees' sales.
     *
     * @var array<string, list<string>>
     */
    public const PERMISSIONS = [
        'sales' => ['sales'],
        'sales_insert' => ['sales', 'sales_insert', 'sales_history_insert', 'invoice_issue'],
        'sales_update' => ['sales', 'sales_update'],
        'sales_edit' => ['sales', 'sales_edit', 'sales_insert', 'sales_update', 'sales_history_insert', 'invoice_issue'],
        'sales_all' => ['sales'],
        'sales_history' => ['invoices'],
        'sales_history_insert' => ['sales', 'invoices', 'sales_history_insert', 'invoice_issue'],
        'sales_history_edit' => ['invoices', 'sales_history_insert', 'invoice_issue'],
        'refunds' => ['sales_history', 'refunds'],
        'refunds_insert' => ['sales_history', 'refunds', 'refunds_insert'],
        'warehouse' => ['warehouse', 'suppliers'],
        'warehouse_insert' => ['warehouse', 'suppliers', 'warehouse_insert', 'suppliers_insert'],
        'warehouse_update' => ['warehouse', 'suppliers', 'warehouse_update', 'suppliers_update'],
        'warehouse_delete' => ['warehouse', 'suppliers', 'warehouse_delete', 'suppliers_delete'],
        'warehouse_edit' => [
            'warehouse', 'suppliers', 'warehouse_edit', 'suppliers_edit',
            'warehouse_insert', 'warehouse_update', 'warehouse_delete',
            'suppliers_insert', 'suppliers_update', 'suppliers_delete',
        ],
        'expenses' => ['expenses'],
        'expenses_insert' => ['expenses', 'expenses_insert'],
        'expenses_update' => ['expenses', 'expenses_update'],
        'expenses_delete' => ['expenses', 'expenses_delete'],
        'expenses_edit' => ['expenses', 'expenses_edit', 'expenses_insert', 'expenses_update', 'expenses_delete'],
        'employees' => ['employees'],
        'employees_insert' => ['employees', 'employees_insert'],
        'employees_update' => ['employees', 'employees_update'],
        'employees_delete' => ['employees', 'employees_delete'],
        'employees_edit' => ['employees', 'employees_edit', 'employees_insert', 'employees_update', 'employees_delete'],
        'reports' => ['reports', 'stock_alerts'],
        'reports_update' => ['reports', 'stock_alerts', 'reports_update', 'reports_edit'],
        'reports_edit' => ['reports', 'stock_alerts', 'reports_edit', 'reports_update'],
        'dashboard' => ['dashboard', 'stock_alerts'],
        'categories' => ['categories'],
        'categories_insert' => ['categories', 'categories_insert'],
        'categories_update' => ['categories', 'categories_update'],
        'categories_delete' => ['categories', 'categories_delete'],
        'categories_edit' => ['categories', 'categories_edit', 'categories_insert', 'categories_update', 'categories_delete'],
        'items' => ['items'],
        'items_insert' => ['items', 'items_insert'],
        'items_update' => ['items', 'items_update'],
        'items_delete' => ['items', 'items_delete'],
        'items_edit' => ['items', 'items_edit', 'items_insert', 'items_update', 'items_delete'],
        'qr_codes' => ['qr_codes'],
        'qr_codes_insert' => ['qr_codes', 'qr_codes_insert'],
        'qr_codes_update' => ['qr_codes', 'qr_codes_update'],
        'qr_codes_delete' => ['qr_codes', 'qr_codes_delete'],
        'qr_codes_edit' => ['qr_codes', 'qr_codes_edit', 'qr_codes_insert', 'qr_codes_update', 'qr_codes_delete'],
        'shop_settings' => ['shop_settings'],
        'shop_settings_update' => ['shop_settings', 'shop_settings_update', 'shop_settings_edit'],
        'shop_settings_edit' => ['shop_settings', 'shop_settings_edit', 'shop_settings_update'],
        'business_card' => ['business_card', 'qr_codes'],
        'business_card_update' => ['business_card', 'qr_codes', 'business_card_update', 'business_card_edit'],
        'business_card_edit' => ['business_card', 'qr_codes', 'business_card_edit', 'business_card_update'],
        'customize' => ['menu_customization'],
        'customize_update' => ['menu_customization', 'customize_update', 'customize_edit'],
        'customize_edit' => ['menu_customization', 'customize_edit', 'customize_update'],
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

        if ($package === Shop::PACKAGE_GOLD) {
            return true;
        }

        return $package === Shop::PACKAGE_SILVER && $requiredPackage === Shop::PACKAGE_SILVER;
    }
}
