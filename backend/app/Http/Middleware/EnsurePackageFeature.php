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
        $package = $shop && $shop->isPackageExpired() && $request->isMethodSafe()
            ? $shop->package_key
            : $shop?->effectivePackage();

        if (! $request->user()?->canUse($feature) || ! $shop || ! PackageFeatures::allows($package, $feature)) {
            return ApiResponse::error('This feature is not available for the current package.', 403, [
                'feature' => [$feature],
            ]);
        }

        return $next($request);
    }
}
