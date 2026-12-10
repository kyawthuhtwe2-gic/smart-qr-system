<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Admins and active employees. Use on the routes a employee is allowed to reach (sales, invoices). */
class EnsureStaff
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()?->isStaff()) {
            return ApiResponse::error('This action is unauthorized.', 403);
        }

        return $next($request);
    }
}
