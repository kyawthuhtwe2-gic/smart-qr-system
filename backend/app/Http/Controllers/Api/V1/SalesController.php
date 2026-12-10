<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Sales\IndexSalesRequest;
use App\Http\Requests\Sales\StoreSaleRequest;
use App\Http\Resources\SaleResource;
use App\Services\SalesService;
use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SalesController extends Controller
{
    public function __construct(private readonly SalesService $sales) {}

    public function index(IndexSalesRequest $request): JsonResponse
    {
        return ApiResponse::paginated(
            $this->sales->paginate(CurrentShop::require(), $request->validated(), $request->user()),
            SaleResource::class,
            'Sales retrieved successfully',
        );
    }

    public function config(): JsonResponse
    {
        return ApiResponse::success(
            ['tax_rate' => $this->sales->defaultTaxRate()],
            'Sales configuration retrieved successfully',
        );
    }

    public function store(StoreSaleRequest $request): JsonResponse
    {
        $result = $this->sales->create(CurrentShop::require(), $request->validated(), $request->user());

        return ApiResponse::success(
            new SaleResource($result['sale']),
            $result['created'] ? 'Sale created successfully' : 'Sale already recorded',
            $result['created'] ? 201 : 200,
        );
    }

    public function show(Request $request, int $sale): JsonResponse
    {
        return ApiResponse::success(
            new SaleResource($this->sales->find(CurrentShop::require(), $sale, $request->user())),
            'Sale retrieved successfully',
        );
    }
}
