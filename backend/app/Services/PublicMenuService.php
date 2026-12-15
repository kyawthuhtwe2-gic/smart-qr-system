<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Item;
use App\Models\Shop;
use App\Models\ShopTable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class PublicMenuService
{
    public function __construct(private readonly TableService $tables) {}

    /**
     * Validate a scanned token. Returns null when the QR code must be rejected:
     * malformed, unknown or regenerated token, inactive or deleted table,
     * or a missing or inactive shop.
     *
     * @return array{table: ShopTable, shop: Shop}|null
     */
    public function context(string $token): ?array
    {
        $table = $this->tables->resolvePublicTable($token);
        $shop = $table?->shop;

        if (! $table || ! $shop || ! $shop->is_active) {
            return null;
        }

        return ['table' => $table, 'shop' => $shop];
    }

    /**
     * Active categories that currently have at least one available item,
     * each with its available items. Always read fresh from the database.
     *
     * @return Collection<int, Category>
     */
    public function categories(int $shopId): Collection
    {
        return Category::withoutGlobalScope('current_shop')
            ->where('shop_id', $shopId)
            ->active()
            ->ordered()
            ->whereHas('items', fn (Builder $q) => $q->withoutGlobalScope('current_shop')->where('shop_id', $shopId)->available())
            ->with(['items' => fn ($q) => $q->withoutGlobalScope('current_shop')->where('shop_id', $shopId)->available()->ordered()])
            ->get();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function items(array $filters, int $shopId): LengthAwarePaginator
    {
        $query = Item::withoutGlobalScope('current_shop')
            ->where('shop_id', $shopId)
            ->available()
            ->whereHas('category', fn (Builder $q) => $q->withoutGlobalScope('current_shop')->where('shop_id', $shopId)->active());

        if (filled($filters['search'] ?? null)) {
            $term = '%'.addcslashes($filters['search'], '%_\\').'%';
            $query->where(fn (Builder $q) => $q->whereLike('name', $term)->orWhereLike('description', $term));
        }

        if (filled($filters['category_id'] ?? null)) {
            $query->where('category_id', $filters['category_id']);
        }

        if (($filters['is_featured'] ?? null) !== null) {
            $query->where('is_featured', $filters['is_featured']);
        }

        return $query->ordered()->paginate($filters['per_page'] ?? 50);
    }
}
