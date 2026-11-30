<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Item;
use App\Models\ShopTable;
use Illuminate\Database\Eloquent\Collection;

class DashboardService
{
    /**
     * @return array{total_categories: int, total_items: int, available_items: int, unavailable_items: int, featured_items: int, not_featured_items: int, total_tables: int, active_qr_codes: int}
     */
    public function stats(): array
    {
        $available = Item::query()->available()->count();
        $total = Item::query()->count();
        $featured = Item::query()->where('is_featured', true)->count();

        return [
            'total_categories' => Category::query()->count(),
            'total_items' => $total,
            'available_items' => $available,
            'unavailable_items' => $total - $available,
            'featured_items' => $featured,
            'not_featured_items' => $total - $featured,
            'total_tables' => ShopTable::query()->count(),
            'active_qr_codes' => ShopTable::query()->where('is_active', true)->count(),
        ];
    }

    /**
     * @return Collection<int, Item>
     */
    public function recentMenuUpdates(int $limit = 8): Collection
    {
        return Item::query()->with('category')->orderByDesc('updated_at')->orderByDesc('id')->limit($limit)->get();
    }
}
