<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\UpdateShopSettingsRequest;
use App\Http\Resources\ShopSettingsResource;
use App\Models\Shop;
use App\Services\ImageService;
use App\Services\ShopSettingsService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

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

    /**
     * Streams the logo through the API so the admin SPA can read it with CORS headers
     * (needed to embed it in the exported business card PNG).
     */
    public function logo(ImageService $images): Response
    {
        Gate::authorize('view', Shop::class);

        $file = $images->read($this->settings->current()?->logo);

        if ($file === null) {
            return ApiResponse::error('No logo has been uploaded.', 404);
        }

        return response($file['body'], 200, [
            'Content-Type' => $file['mime'],
            'Cache-Control' => 'private, max-age=300',
            'X-Content-Type-Options' => 'nosniff',
        ]);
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
