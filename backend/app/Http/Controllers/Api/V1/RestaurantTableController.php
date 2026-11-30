<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Table\IndexTableRequest;
use App\Http\Requests\Table\StoreTableRequest;
use App\Http\Requests\Table\UpdateTableRequest;
use App\Http\Requests\Table\UpdateTableStatusRequest;
use App\Http\Resources\ManagementTableResource;
use App\Models\ManagementTable;
use App\Services\TableService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ManagementTableController extends Controller
{
    public function __construct(private readonly TableService $tables) {}

    public function index(IndexTableRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', ManagementTable::class);

        return ApiResponse::paginated($this->tables->paginate($request->filters()), ManagementTableResource::class, 'Tables retrieved successfully');
    }

    public function store(StoreTableRequest $request): JsonResponse
    {
        Gate::authorize('create', ManagementTable::class);

        $table = $this->tables->create($request->validated());

        return ApiResponse::success(new ManagementTableResource($table), 'Table created successfully', 201);
    }

    public function show(ManagementTable $table): JsonResponse
    {
        Gate::authorize('view', $table);

        return ApiResponse::success(new ManagementTableResource($table), 'Table retrieved successfully');
    }

    public function update(UpdateTableRequest $request, ManagementTable $table): JsonResponse
    {
        Gate::authorize('update', $table);

        return ApiResponse::success(new ManagementTableResource($this->tables->update($table, $request->validated())), 'Table updated successfully');
    }

    public function updateStatus(UpdateTableStatusRequest $request, ManagementTable $table): JsonResponse
    {
        Gate::authorize('update', $table);

        $table = $this->tables->setActive($table, $request->boolean('is_active'));

        return ApiResponse::success(new ManagementTableResource($table), $table->is_active ? 'Table activated' : 'Table deactivated');
    }

    public function destroy(ManagementTable $table): JsonResponse
    {
        Gate::authorize('delete', $table);

        $this->tables->delete($table);

        return ApiResponse::success(null, 'Table deleted successfully');
    }
}
