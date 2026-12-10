<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Waiter\IndexWaiterRequest;
use App\Http\Requests\Waiter\StoreWaiterRequest;
use App\Http\Requests\Waiter\UpdateWaiterRequest;
use App\Http\Resources\WaiterResource;
use App\Models\Waiter;
use App\Services\WaiterService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class WaiterController extends Controller
{
    public function __construct(private readonly WaiterService $waiters) {}

    public function index(IndexWaiterRequest $request): JsonResponse
    {
        return ApiResponse::paginated($this->waiters->paginate($request->validated()), WaiterResource::class, 'Waiters retrieved successfully');
    }

    public function store(StoreWaiterRequest $request): JsonResponse
    {
        return ApiResponse::success(new WaiterResource($this->waiters->create($request->validated())), 'Waiter created successfully', 201);
    }

    public function show(Waiter $waiter): JsonResponse
    {
        return ApiResponse::success(new WaiterResource($waiter->load('user')->loadCount('sales')), 'Waiter retrieved successfully');
    }

    public function update(UpdateWaiterRequest $request, Waiter $waiter): JsonResponse
    {
        return ApiResponse::success(new WaiterResource($this->waiters->update($waiter, $request->validated())), 'Waiter updated successfully');
    }

    public function destroy(Waiter $waiter): JsonResponse
    {
        if ($this->waiters->hasSales($waiter)) {
            return ApiResponse::error('Waiter has sales and cannot be deleted', 422, [
                'waiter' => ['Mark the waiter inactive instead.'],
            ]);
        }

        $this->waiters->delete($waiter);

        return ApiResponse::success(null, 'Waiter deleted successfully');
    }
}
