<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\UpdateMenuThemeRequest;
use App\Models\Shop;
use App\Services\MenuThemeService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class MenuThemeController extends Controller
{
    public function __construct(private readonly MenuThemeService $themes) {}

    public function show(): JsonResponse
    {
        Gate::authorize('view', Shop::class);

        return ApiResponse::success(['theme' => $this->themes->current()], 'Menu design retrieved successfully');
    }

    public function update(UpdateMenuThemeRequest $request): JsonResponse
    {
        Gate::authorize('updateTheme', Shop::class);

        return ApiResponse::success(['theme' => $this->themes->update($request->validated())], 'Menu design saved successfully');
    }
}
