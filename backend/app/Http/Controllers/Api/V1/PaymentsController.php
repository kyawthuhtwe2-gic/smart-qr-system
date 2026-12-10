<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Sales\StorePaymentRequest;
use App\Http\Resources\PaymentResource;
use App\Services\PaymentService;
use App\Services\SalesService;
use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Illuminate\Http\JsonResponse;

class PaymentsController extends Controller
{
    public function __construct(
        private readonly PaymentService $payments,
        private readonly SalesService $sales,
    ) {}

    public function store(StorePaymentRequest $request, int $sale): JsonResponse
    {
        $shop = CurrentShop::require();
        $sale = $this->sales->find($shop, $sale, $request->user());
        $result = $this->payments->create($shop, $sale, $request->validated());

        return ApiResponse::success(
            new PaymentResource($result['payment']),
            $result['created'] ? 'Payment recorded successfully' : 'Payment already recorded',
            $result['created'] ? 201 : 200,
        );
    }
}
