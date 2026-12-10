<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Expense\IndexExpenseRequest;
use App\Http\Requests\Expense\StoreExpenseRequest;
use App\Http\Requests\Expense\UpdateExpenseRequest;
use App\Http\Resources\ExpenseResource;
use App\Models\Expense;
use App\Services\ExpenseService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class ExpenseController extends Controller
{
    public function __construct(private readonly ExpenseService $expenses) {}

    public function index(IndexExpenseRequest $request): JsonResponse
    {
        return ApiResponse::paginated($this->expenses->paginate($request->validated()), ExpenseResource::class, 'Expenses retrieved successfully');
    }

    public function categories(): JsonResponse
    {
        return ApiResponse::success($this->expenses->categories(), 'Expense categories retrieved successfully');
    }

    public function store(StoreExpenseRequest $request): JsonResponse
    {
        return ApiResponse::success(
            new ExpenseResource($this->expenses->create($request->validated(), $request->user()?->id)),
            'Expense recorded successfully',
            201,
        );
    }

    public function update(UpdateExpenseRequest $request, Expense $expense): JsonResponse
    {
        return ApiResponse::success(new ExpenseResource($this->expenses->update($expense, $request->validated())), 'Expense updated successfully');
    }

    public function destroy(Expense $expense): JsonResponse
    {
        $this->expenses->delete($expense);

        return ApiResponse::success(null, 'Expense deleted successfully');
    }
}
