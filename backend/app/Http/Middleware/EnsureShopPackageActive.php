<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Suspended shops are blocked; expired shops retain read-only API access. */
class EnsureShopPackageActive
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->is('api/v1/auth/*')) {
            return $next($request);
        }

        $reason = CurrentShop::get()?->packageBlockReason();

        if ($reason === 'expired' && $request->isMethodSafe()) {
            return $next($request);
        }

        if ($reason === 'expired') {
            return ApiResponse::error('This shop package has expired. The account is read-only.', 403, [
                'read_only' => ['expired'],
            ]);
        }

        if ($reason) {
            return ApiResponse::error('This shop is '.$reason.'. Please contact the service provider.', 403, [
                'package' => [$reason],
            ]);
        }

        return $next($request);
    }
}
