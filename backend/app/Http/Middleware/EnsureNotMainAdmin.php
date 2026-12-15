<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Keeps Main Admin tokens out of the shop API. */
class EnsureNotMainAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->isMainAdmin()) {
            return ApiResponse::error('This action is unauthorized.', 403);
        }

        return $next($request);
    }
}
