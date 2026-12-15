<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMainAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user?->isMainAdmin() || ! $user->tokenCan('main-admin')) {
            return ApiResponse::error('This action is unauthorized.', 403);
        }

        return $next($request);
    }
}
