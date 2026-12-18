<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Stock\IndexAdjustmentRequest;
use App\Http\Requests\Stock\StoreStockAdjustmentRequest;
use App\Http\Resources\StockAdjustmentResource;
use App\Services\StockAdjustmentService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class StockAdjustmentController extends Controller
{
    public function __construct(private readonly StockAdjustmentService $adjustments) {}

    public function index(IndexAdjustmentRequest $request): JsonResponse
    {
        return ApiResponse::paginated($this->adjustments->paginate($request->validated()), StockAdjustmentResource::class, 'Stock adjustments retrieved successfully');
    }

    public function store(StoreStockAdjustmentRequest $request): JsonResponse
    {
        $result = $this->adjustments->create($request->validated(), $request->user()?->id);

        return ApiResponse::success(
            new StockAdjustmentResource($result['adjustment']),
            $result['created'] ? 'Stock adjustment recorded successfully' : 'Stock adjustment already recorded',
            $result['created'] ? 201 : 200,
        );
    }

    public function show(int $adjustment): JsonResponse
    {
        return ApiResponse::success(new StockAdjustmentResource($this->adjustments->find($adjustment)), 'Stock adjustment retrieved successfully');
    }
}
