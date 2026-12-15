<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Shop;
use App\Services\ImageService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class PublicBrandingController extends Controller
{
    /**
     * Shop name and logo only, for pre-login screens. Nothing else is exposed.
     * With several shops the login page is shared, so no single shop may be shown (it would be the wrong one).
     */
    public function show(ImageService $images): JsonResponse
    {
        $shops = Shop::query()->limit(2)->get();
        $shop = $shops->count() === 1 ? $shops->first() : null;

        return ApiResponse::success([
            'shop' => $shop ? ['name' => $shop->name, 'logo_url' => $images->url($shop->logo)] : null,
        ], 'Branding retrieved successfully');
    }
}
