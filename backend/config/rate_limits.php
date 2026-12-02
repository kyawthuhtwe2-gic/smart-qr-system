<?php

/*
| Rate limits (requests per minute). Every value is overridable via .env.
| Limiters are registered in App\Providers\AppServiceProvider.
*/

return [
    // Hard ceiling per client IP across the whole /api/v1 surface.
    'global' => (int) env('RATE_LIMIT_GLOBAL', 600),

    // Authenticated admin API: keyed by user id (falls back to IP).
    'api' => (int) env('RATE_LIMIT_API', 240),

    // Login: per IP + email, and a looser per-IP cap to stop email spraying.
    'login' => (int) env('RATE_LIMIT_LOGIN', 5),
    'login_per_ip' => (int) env('RATE_LIMIT_LOGIN_PER_IP', 20),

    'password_reset' => (int) env('RATE_LIMIT_PASSWORD_RESET', 5),

    // Anonymous customer menu (QR scans). Keyed by IP.
    'public_menu' => (int) env('RATE_LIMIT_PUBLIC_MENU', 120),

    // Multipart uploads (item image, shop logo), keyed by user id.
    'uploads' => (int) env('RATE_LIMIT_UPLOADS', 20),

    // CPU/DB heavy reads: dashboard aggregates, QR rendering. Keyed by user id.
    'heavy' => (int) env('RATE_LIMIT_HEAVY', 60),
];
