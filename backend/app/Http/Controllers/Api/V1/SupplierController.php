<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Supplier\IndexSupplierRequest;
use App\Http\Requests\Supplier\StoreSupplierRequest;
use App\Http\Requests\Supplier\UpdateSupplierRequest;
use App\Http\Resources\SupplierResource;
use App\Models\Supplier;
use App\Services\SupplierService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class SupplierController extends Controller
{
    public function __construct(private readonly SupplierService $suppliers) {}

    public function index(IndexSupplierRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', Supplier::class);

        return ApiResponse::paginated($this->suppliers->paginate($request->filters()), SupplierResource::class, 'Suppliers retrieved successfully');
    }

    public function store(StoreSupplierRequest $request): JsonResponse
    {
        Gate::authorize('create', Supplier::class);

        return ApiResponse::success(new SupplierResource($this->suppliers->create($request->validated())), 'Supplier created successfully', 201);
    }

    public function show(Supplier $supplier): JsonResponse
    {
        Gate::authorize('view', $supplier);

        return ApiResponse::success(new SupplierResource($supplier->loadCount('purchases')), 'Supplier retrieved successfully');
    }

    public function update(UpdateSupplierRequest $request, Supplier $supplier): JsonResponse
    {
        Gate::authorize('update', $supplier);

        return ApiResponse::success(new SupplierResource($this->suppliers->update($supplier, $request->validated())), 'Supplier updated successfully');
    }

    public function destroy(Supplier $supplier): JsonResponse
    {
        Gate::authorize('delete', $supplier);

        if ($this->suppliers->hasPurchases($supplier)) {
            return ApiResponse::error('Supplier has purchases and cannot be deleted', 422, [
                'supplier' => ['Mark the supplier inactive instead.'],
            ]);
        }

        $this->suppliers->delete($supplier);

        return ApiResponse::success(null, 'Supplier deleted successfully');
    }
}
