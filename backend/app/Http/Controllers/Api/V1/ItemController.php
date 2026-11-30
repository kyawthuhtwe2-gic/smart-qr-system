<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Item\IndexItemRequest;
use App\Http\Requests\Item\StoreItemRequest;
use App\Http\Requests\Item\UpdateAvailabilityRequest;
use App\Http\Requests\Item\UpdateItemRequest;
use App\Http\Resources\ItemResource;
use App\Models\Item;
use App\Services\ItemService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ItemController extends Controller
{
    public function __construct(private readonly ItemService $items) {}

    public function index(IndexItemRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', Item::class);

        return ApiResponse::paginated($this->items->paginate($request->filters()), ItemResource::class, 'Items retrieved successfully');
    }

    public function store(StoreItemRequest $request): JsonResponse
    {
        Gate::authorize('create', Item::class);

        $item = $this->items->create($request->attributesForModel(), $request->file('image'));

        return ApiResponse::success(new ItemResource($item), 'Item created successfully', 201);
    }

    public function show(Item $item): JsonResponse
    {
        Gate::authorize('view', $item);

        return ApiResponse::success(new ItemResource($item->load('category')), 'Item retrieved successfully');
    }

    public function update(UpdateItemRequest $request, Item $item): JsonResponse
    {
        Gate::authorize('update', $item);

        $item = $this->items->update(
            $item,
            $request->attributesForModel(),
            $request->file('image'),
            $request->boolean('remove_image'),
        );

        return ApiResponse::success(new ItemResource($item), 'Item updated successfully');
    }

    public function updateAvailability(UpdateAvailabilityRequest $request, Item $item): JsonResponse
    {
        Gate::authorize('update', $item);

        $item = $this->items->setAvailability($item, $request->boolean('is_available'));

        return ApiResponse::success(new ItemResource($item), 'Availability updated successfully');
    }

    public function destroy(Item $item): JsonResponse
    {
        Gate::authorize('delete', $item);

        $this->items->delete($item);

        return ApiResponse::success(null, 'Item deleted successfully');
    }
}
