<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Sales\StoreRefundRequest;
use App\Http\Resources\RefundResource;
use App\Services\RefundService;
use App\Services\SalesService;
use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Illuminate\Http\JsonResponse;

class RefundsController extends Controller
{
    public function __construct(
        private readonly RefundService $refunds,
        private readonly SalesService $sales,
    ) {}

    public function store(StoreRefundRequest $request, int $sale): JsonResponse
    {
        $shop = CurrentShop::require();
        $sale = $this->sales->find($shop, $sale);
        $result = $this->refunds->create($shop, $sale, $request->user(), $request->validated());

        return ApiResponse::success(
            new RefundResource($result['refund']),
            $result['created'] ? 'Refund recorded successfully' : 'Refund already recorded',
            $result['created'] ? 201 : 200,
        );
    }
}
