<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\PublicItemsRequest;
use App\Http\Resources\Public\PublicCategoryResource;
use App\Http\Resources\Public\PublicItemResource;
use App\Http\Resources\Public\PublicShopResource;
use App\Models\Shop;
use App\Services\MenuThemeService;
use App\Services\PublicMenuService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class PublicMenuController extends Controller
{
    private const INVALID_QR = 'Invalid or inactive QR code';

    public function __construct(private readonly PublicMenuService $menu, private readonly MenuThemeService $themes) {}

    public function show(string $token): JsonResponse
    {
        $context = $this->menu->context($token);

        if (! $context) {
            return $this->invalid();
        }
        if ($blocked = $this->blocked($context['shop'])) {
            return $blocked;
        }

        return $this->fresh(ApiResponse::success([
            'shop' => new PublicShopResource($context['shop']),
            'table' => ['table_number' => $context['table']->table_number],
            'theme' => $this->themes->current($context['shop']->id),
            'categories' => PublicCategoryResource::collection($this->menu->categories($context['shop']->id)),
        ], 'Menu retrieved successfully'));
    }

    public function categories(string $token): JsonResponse
    {
        $context = $this->menu->context($token);

        if (! $context) {
            return $this->invalid();
        }
        if ($blocked = $this->blocked($context['shop'])) {
            return $blocked;
        }

        return $this->fresh(ApiResponse::success([
            'categories' => PublicCategoryResource::collection($this->menu->categories($context['shop']->id)),
        ], 'Categories retrieved successfully'));
    }

    public function items(PublicItemsRequest $request, string $token): JsonResponse
    {
        $context = $this->menu->context($token);

        if (! $context) {
            return $this->invalid();
        }
        if ($blocked = $this->blocked($context['shop'])) {
            return $blocked;
        }

        return $this->fresh(ApiResponse::paginated(
            $this->menu->items($request->filters(), $context['shop']->id),
            PublicItemResource::class,
            'Items retrieved successfully',
        ));
    }

    /** Valid QR, but the shop's package is suspended or expired. */
    private function blocked(Shop $shop): ?JsonResponse
    {
        $reason = $shop->packageBlockReason();

        return $reason
            ? $this->fresh(ApiResponse::error('This shop is currently unavailable.', 403, ['package' => [$reason]]))
            : null;
    }

    /**
     * One identical response for every kind of failure, so callers cannot tell
     * an unknown token from a deactivated table or shop.
     */
    private function invalid(): JsonResponse
    {
        return ApiResponse::error(self::INVALID_QR, 404);
    }

    /**
     * Menus change often; never let a browser or proxy serve a stale price.
     */
    private function fresh(JsonResponse $response): JsonResponse
    {
        return $response->header('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
}
