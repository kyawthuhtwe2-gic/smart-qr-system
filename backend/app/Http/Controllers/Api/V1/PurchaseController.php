<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Purchase\IndexPurchaseRequest;
use App\Http\Requests\Purchase\StorePurchaseRequest;
use App\Http\Resources\PurchaseResource;
use App\Services\PurchaseService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class PurchaseController extends Controller
{
    public function __construct(private readonly PurchaseService $purchases) {}

    public function index(IndexPurchaseRequest $request): JsonResponse
    {
        return ApiResponse::paginated($this->purchases->paginate($request->validated()), PurchaseResource::class, 'Purchases retrieved successfully');
    }

    public function store(StorePurchaseRequest $request): JsonResponse
    {
        $result = $this->purchases->create($request->validated(), $request->user()?->id);

        return ApiResponse::success(
            new PurchaseResource($result['purchase']),
            $result['created'] ? 'Purchase recorded successfully' : 'Purchase already recorded',
            $result['created'] ? 201 : 200,
        );
    }

    public function show(int $purchase): JsonResponse
    {
        return ApiResponse::success(new PurchaseResource($this->purchases->find($purchase)), 'Purchase retrieved successfully');
    }
}
