<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Stock\AdjustStockRequest;
use App\Http\Requests\Stock\IndexStockRequest;
use App\Http\Resources\ItemResource;
use App\Http\Resources\StockMovementResource;
use App\Models\Item;
use App\Models\StockMovement;
use App\Services\StockService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class StockController extends Controller
{
    public function __construct(private readonly StockService $stock) {}

    /**
     * Warehouse view: every item with its quantity on hand.
     */
    public function index(IndexStockRequest $request): JsonResponse
    {
        $filters = $request->validated();
        $query = Item::query()->with('category');

        if (filled($filters['search'] ?? null)) {
            $query->where('name', 'like', '%'.addcslashes(trim($filters['search']), '%_\\').'%');
        }

        if (! empty($filters['category_ids'] ?? [])) {
            $query->whereIn('category_id', $filters['category_ids']);
        }

        if (($filters['stock_status'] ?? null) === 'in_stock') {
            $query->where('stock_quantity', '>', 0);
        } elseif (($filters['stock_status'] ?? null) === 'out_of_stock') {
            $query->where('stock_quantity', 0);
        }

        $query->orderBy($filters['sort_by'] ?? 'name', $filters['sort_dir'] ?? 'asc')->orderBy('id');

        return ApiResponse::paginated($query->paginate($filters['per_page'] ?? 15), ItemResource::class, 'Stock retrieved successfully');
    }

    public function adjust(AdjustStockRequest $request, int $item): JsonResponse
    {
        $data = $request->validated();

        $movement = DB::transaction(function () use ($item, $data, $request): StockMovement {
            $locked = Item::query()->lockForUpdate()->findOrFail($item);

            return $this->stock->change($locked, StockMovement::TYPE_ADJUSTMENT, (int) $data['quantity_change'], [
                'note' => $data['note'],
                'created_by' => $request->user()?->id,
            ]);
        });

        return ApiResponse::success(new StockMovementResource($movement), 'Stock adjusted successfully', 201);
    }

    public function movements(int $item): JsonResponse
    {
        Item::query()->findOrFail($item);
        $movements = StockMovement::query()->where('item_id', $item)->orderByDesc('id')->paginate(15);

        return ApiResponse::paginated($movements, StockMovementResource::class, 'Stock history retrieved successfully');
    }
}
