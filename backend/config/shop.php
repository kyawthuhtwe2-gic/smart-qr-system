<?php

return [
    'product_key' => env('PRODUCT_KEY', ''),

    // Whole-number sales tax percentage (0-100) applied to every sale, for example SHOP_TAX_RATE=5.
    'tax_rate' => env('SHOP_TAX_RATE', 0),
];
