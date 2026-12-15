<?php

return [
    // Optional plan pricing shown on Settings > Package. Leave the amount empty to show "Contact us".
    // Billing period is a free label such as "month", "year" or "one-time".
    'pricing' => [
        'gold' => [
            'amount' => env('PACKAGE_GOLD_PRICE'),
            'currency' => env('PACKAGE_PRICE_CURRENCY', 'USD'),
            'period' => env('PACKAGE_GOLD_PERIOD', 'month'),
        ],
        'double_gold' => [
            'amount' => env('PACKAGE_DOUBLE_GOLD_PRICE'),
            'currency' => env('PACKAGE_PRICE_CURRENCY', 'USD'),
            'period' => env('PACKAGE_DOUBLE_GOLD_PERIOD', 'month'),
        ],
    ],
];
