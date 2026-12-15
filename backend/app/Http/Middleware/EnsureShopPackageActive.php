<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Blocks the shop API while the shop's package is suspended or expired. Login state endpoints stay open. */
class EnsureShopPackageActive
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->is('api/v1/auth/*')) {
            return $next($request);
        }

        $reason = CurrentShop::get()?->packageBlockReason();

        if ($reason) {
            return ApiResponse::error('This shop is '.$reason.'. Please contact the service provider.', 403, [
                'package' => [$reason],
            ]);
        }

        return $next($request);
    }
}
