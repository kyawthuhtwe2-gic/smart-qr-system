<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Sales\AddSaleItemRequest;
use App\Http\Resources\SaleResource;
use App\Services\SalesService;
use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Illuminate\Http\JsonResponse;

class SaleItemsController extends Controller
{
    public function __construct(private readonly SalesService $sales) {}

    public function store(AddSaleItemRequest $request, int $sale): JsonResponse
    {
        $shop = CurrentShop::require();
        $existingSale = $this->sales->find($shop, $sale, $request->user());
        $result = $this->sales->addItem($shop, $existingSale, $request->validated());

        return ApiResponse::success(
            new SaleResource($result['sale']),
            $result['created'] ? 'Sale item added successfully' : 'Sale item already recorded',
            $result['created'] ? 201 : 200,
        );
    }
}
