<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Table\IndexTableRequest;
use App\Http\Requests\Table\StoreTableRequest;
use App\Http\Requests\Table\UpdateTableRequest;
use App\Http\Requests\Table\UpdateTableStatusRequest;
use App\Http\Resources\ShopTableResource;
use App\Models\ShopTable;
use App\Services\TableService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ShopTableController extends Controller
{
    public function __construct(private readonly TableService $tables) {}

    public function index(IndexTableRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', ShopTable::class);

        return ApiResponse::paginated($this->tables->paginate($request->filters()), ShopTableResource::class, 'Tables retrieved successfully');
    }

    public function store(StoreTableRequest $request): JsonResponse
    {
        Gate::authorize('create', ShopTable::class);

        $table = $this->tables->create($request->validated());

        return ApiResponse::success(new ShopTableResource($table), 'Table created successfully', 201);
    }

    public function show(ShopTable $table): JsonResponse
    {
        Gate::authorize('view', $table);

        return ApiResponse::success(new ShopTableResource($table), 'Table retrieved successfully');
    }

    public function update(UpdateTableRequest $request, ShopTable $table): JsonResponse
    {
        Gate::authorize('update', $table);

        return ApiResponse::success(new ShopTableResource($this->tables->update($table, $request->validated())), 'Table updated successfully');
    }

    public function updateStatus(UpdateTableStatusRequest $request, ShopTable $table): JsonResponse
    {
        Gate::authorize('update', $table);

        $table = $this->tables->setActive($table, $request->boolean('is_active'));

        return ApiResponse::success(new ShopTableResource($table), $table->is_active ? 'Table activated' : 'Table deactivated');
    }

    public function destroy(ShopTable $table): JsonResponse
    {
        Gate::authorize('delete', $table);

        $this->tables->delete($table);

        return ApiResponse::success(null, 'Table deleted successfully');
    }
}
