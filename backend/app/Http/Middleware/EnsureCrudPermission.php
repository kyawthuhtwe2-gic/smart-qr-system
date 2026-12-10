<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use LogicException;
use Symfony\Component\HttpFoundation\Response;

class EnsureCrudPermission
{
    public function handle(Request $request, Closure $next, string $feature): Response
    {
        $action = match ($request->method()) {
            'POST' => 'insert',
            'PUT', 'PATCH' => 'update',
            'DELETE' => 'delete',
            default => throw new LogicException('CRUD permission middleware requires a write request.'),
        };

        if (! $request->user()?->canUse("{$feature}_{$action}")) {
            return ApiResponse::error('You do not have permission to perform this action.', 403);
        }

        return $next($request);
    }
}
