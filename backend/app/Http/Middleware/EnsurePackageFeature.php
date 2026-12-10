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

        $user = $request->user();
        $permitted = in_array($feature, PackageFeatures::EMPLOYEE_FEATURES, true) ? $user?->isStaff() : $user?->isAdmin();

        if (! $permitted || ! $shop || ! PackageFeatures::allows((string) $shop->package_key, $feature)) {
            return ApiResponse::error('This feature is not available for the current package.', 403, [
                'feature' => [$feature],
            ]);
        }

        return $next($request);
    }
}
