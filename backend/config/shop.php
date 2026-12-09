<?php

return [
    'default_package' => env('SHOP_PACKAGE_KEY', 'gold'),

    // Sales tax percentage (0-100) applied to every sale, for example SHOP_TAX_RATE=5 for 5%.
    'tax_rate' => env('SHOP_TAX_RATE', 0),
];
