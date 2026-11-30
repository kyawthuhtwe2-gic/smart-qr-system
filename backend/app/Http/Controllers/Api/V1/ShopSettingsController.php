<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\UpdateShopSettingsRequest;
use App\Http\Resources\ShopSettingsResource;
use App\Models\Shop;
use App\Services\ShopSettingsService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ShopSettingsController extends Controller
{
    public function __construct(private readonly ShopSettingsService $settings) {}

    public function show(): JsonResponse
    {
        Gate::authorize('view', Shop::class);

        $shop = $this->settings->current();

        return ApiResponse::success([
            'shop' => $shop ? new ShopSettingsResource($shop) : null,
        ], 'Shop settings retrieved successfully');
    }

    public function update(UpdateShopSettingsRequest $request): JsonResponse
    {
        Gate::authorize('update', Shop::class);

        $shop = $this->settings->update(
            $request->attributesForModel(),
            $request->file('logo'),
            $request->boolean('remove_logo'),
        );

        return ApiResponse::success(['shop' => new ShopSettingsResource($shop)], 'Shop settings updated successfully');
    }
}
