<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Write routes: the signed-in account needs the matching edit permission (admins always pass). */
class EnsureEditPermission
{
    public function handle(Request $request, Closure $next, string $feature): Response
    {
        if (! $request->user()?->canUse($feature)) {
            return ApiResponse::error('You do not have permission to perform this action.', 403);
        }

        return $next($request);
    }
}
