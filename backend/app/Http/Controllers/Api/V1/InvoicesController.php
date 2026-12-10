<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Sales\IndexInvoicesRequest;
use App\Http\Resources\InvoiceResource;
use App\Services\InvoiceService;
use App\Services\SalesService;
use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InvoicesController extends Controller
{
    public function __construct(
        private readonly InvoiceService $invoices,
        private readonly SalesService $sales,
    ) {}

    public function index(IndexInvoicesRequest $request): JsonResponse
    {
        return ApiResponse::paginated(
            $this->invoices->paginate(CurrentShop::require(), $request->validated(), $request->user()),
            InvoiceResource::class,
            'Invoices retrieved successfully',
        );
    }

    public function show(Request $request, int $invoice): JsonResponse
    {
        return ApiResponse::success(
            new InvoiceResource($this->invoices->find(CurrentShop::require(), $invoice, $request->user())),
            'Invoice retrieved successfully',
        );
    }

    public function issue(Request $request, int $sale): JsonResponse
    {
        $shop = CurrentShop::require();
        $sale = $this->sales->find($shop, $sale, $request->user());
        $result = $this->invoices->issue($shop, $sale);

        return ApiResponse::success(
            new InvoiceResource($result['invoice']),
            $result['created'] ? 'Invoice issued successfully' : 'Invoice already issued',
            $result['created'] ? 201 : 200,
        );
    }
}
