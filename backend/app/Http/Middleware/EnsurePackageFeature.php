<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use App\Support\CurrentShop;
use App\Support\PackageFeatures;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePackageFeature
{
    public function handle(Request $request, Closure $next, string $feature): Response
    {
        $shop = CurrentShop::get();

        if (! $request->user()?->isAdmin() || ! $shop || ! PackageFeatures::allows((string) config('shop.default_package'), $feature)) {
            return ApiResponse::error('This feature is not available for the current package.', 403, [
                'feature' => [$feature],
            ]);
        }

        return $next($request);
    }
}
