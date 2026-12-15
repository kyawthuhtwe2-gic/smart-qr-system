<?php

namespace App\Http\Controllers\Api\V1\MainAdmin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', $request->validated('email'))->first();

        // Always hash-check (dummy hash when missing) to limit timing differences.
        $valid = Hash::check(
            $request->validated('password'),
            $user?->password ?? Hash::make(Str::random(16))
        );

        if (! $user || ! $valid || ! $user->isMainAdmin()) {
            return ApiResponse::error('Invalid credentials', 401);
        }

        return ApiResponse::success([
            'user' => $this->payload($user),
            'token' => $user->createToken('main-admin-spa', ['main-admin'])->plainTextToken,
            'token_type' => 'Bearer',
        ], 'Login successful');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return ApiResponse::success(null, 'Logged out successfully');
    }

    public function me(Request $request): JsonResponse
    {
        return ApiResponse::success(['user' => $this->payload($request->user())], 'Authenticated user retrieved');
    }

    /** @return array{id: int, name: string, email: string, role: string} */
    private function payload(User $user): array
    {
        return ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => $user->role];
    }
}
