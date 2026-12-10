<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\ExportReportRequest;
use App\Http\Requests\Reports\ReportFiltersRequest;
use App\Http\Resources\Reports\ReportCategoryResource;
use App\Http\Resources\Reports\ReportExpenseResource;
use App\Http\Resources\Reports\ReportInvoiceResource;
use App\Http\Resources\Reports\ReportProductResource;
use App\Http\Resources\Reports\ReportPurchaseResource;
use App\Http\Resources\Reports\ReportRefundResource;
use App\Http\Resources\Reports\ReportSaleResource;
use App\Http\Resources\Reports\ReportStockResource;
use App\Services\ReportExportService;
use App\Services\ReportsService;
use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Symfony\Component\HttpFoundation\Response;

class ReportsController extends Controller
{
    public function __construct(
        private readonly ReportsService $reports,
        private readonly ReportExportService $exports,
    ) {}

    public function dashboard(ReportFiltersRequest $request): JsonResponse
    {
        return ApiResponse::success(
            $this->reports->dashboard(CurrentShop::require(), $request->validated()),
            'Reports dashboard retrieved successfully',
        );
    }

    public function sales(ReportFiltersRequest $request): JsonResponse
    {
        return ApiResponse::paginated(
            $this->reports->sales(CurrentShop::require(), $request->validated()),
            ReportSaleResource::class,
            'Sales report retrieved successfully',
        );
    }

    public function daily(ReportFiltersRequest $request): JsonResponse
    {
        return ApiResponse::success(
            $this->reports->periods(CurrentShop::require(), $request->validated(), 'day'),
            'Daily report retrieved successfully',
        );
    }

    public function weekly(ReportFiltersRequest $request): JsonResponse
    {
        return ApiResponse::success(
            $this->reports->weekly(CurrentShop::require(), $request->validated()),
            'Weekly report retrieved successfully',
        );
    }

    public function monthly(ReportFiltersRequest $request): JsonResponse
    {
        return ApiResponse::success(
            $this->reports->monthly(CurrentShop::require(), $request->validated()),
            'Monthly report retrieved successfully',
        );
    }

    public function products(ReportFiltersRequest $request): JsonResponse
    {
        $result = $this->reports->products(CurrentShop::require(), $request->validated());

        return $this->paginatedWithSummary(
            $request,
            $result['paginator'],
            ReportProductResource::class,
            $result['summary'],
            $result['filters'],
            'Product report retrieved successfully',
        );
    }

    public function categories(ReportFiltersRequest $request): JsonResponse
    {
        $result = $this->reports->categories(CurrentShop::require(), $request->validated());

        return $this->paginatedWithSummary(
            $request,
            $result['paginator'],
            ReportCategoryResource::class,
            $result['summary'],
            $result['filters'],
            'Category report retrieved successfully',
        );
    }

    public function cash(ReportFiltersRequest $request): JsonResponse
    {
        return ApiResponse::success(
            $this->reports->cash(CurrentShop::require(), $request->validated()),
            'Cash report retrieved successfully',
        );
    }

    public function refunds(ReportFiltersRequest $request): JsonResponse
    {
        $result = $this->reports->refunds(CurrentShop::require(), $request->validated());

        return ApiResponse::paginated(
            $result['paginator'],
            ReportRefundResource::class,
            'Refund report retrieved successfully',
        );
    }

    public function stock(ReportFiltersRequest $request): JsonResponse
    {
        $result = $this->reports->stock(CurrentShop::require(), $request->validated());

        return $this->paginatedWithSummary($request, $result['paginator'], ReportStockResource::class, $result['summary'], $result['filters'], 'Stock report retrieved successfully');
    }

    public function purchases(ReportFiltersRequest $request): JsonResponse
    {
        $result = $this->reports->purchases(CurrentShop::require(), $request->validated());

        return $this->paginatedWithSummary($request, $result['paginator'], ReportPurchaseResource::class, $result['summary'], $result['filters'], 'Purchase report retrieved successfully');
    }

    public function expenses(ReportFiltersRequest $request): JsonResponse
    {
        $result = $this->reports->expenses(CurrentShop::require(), $request->validated());

        return $this->paginatedWithSummary($request, $result['paginator'], ReportExpenseResource::class, $result['summary'], $result['filters'], 'Expense report retrieved successfully');
    }

    public function profit(ReportFiltersRequest $request): JsonResponse
    {
        $result = $this->reports->profit(CurrentShop::require(), $request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Profit report retrieved successfully',
            'data' => $result['data'],
            'summary' => $result['summary'],
            'filters' => $result['filters'],
        ]);
    }

    public function invoices(ReportFiltersRequest $request): JsonResponse
    {
        $result = $this->reports->invoices(CurrentShop::require(), $request->validated());

        return $this->paginatedWithSummary(
            $request,
            $result['paginator'],
            ReportInvoiceResource::class,
            array_map(fn (int $value): string => (string) $value, $result['summary']),
            $result['filters'],
            'Invoice report retrieved successfully',
        );
    }

    public function export(ExportReportRequest $request): Response
    {
        return $this->exports->download(CurrentShop::require(), $request->validated());
    }

    /**
     * @param  class-string<JsonResource>  $resource
     * @param  array<string, string>  $summary
     * @param  array<string, mixed>  $filters
     */
    private function paginatedWithSummary(
        Request $request,
        LengthAwarePaginator $paginator,
        string $resource,
        array $summary,
        array $filters,
        string $message,
    ): JsonResponse {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $resource::collection($paginator->getCollection())->resolve($request),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => $summary,
            'filters' => $filters,
        ]);
    }
}
