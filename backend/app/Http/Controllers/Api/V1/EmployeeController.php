<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Employee\IndexEmployeeRequest;
use App\Http\Requests\Employee\StoreEmployeeRequest;
use App\Http\Requests\Employee\UpdateEmployeeRequest;
use App\Http\Resources\EmployeeResource;
use App\Models\Employee;
use App\Services\EmployeeService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class EmployeeController extends Controller
{
    public function __construct(private readonly EmployeeService $employees) {}

    public function index(IndexEmployeeRequest $request): JsonResponse
    {
        return ApiResponse::paginated($this->employees->paginate($request->validated()), EmployeeResource::class, 'Employees retrieved successfully');
    }

    public function store(StoreEmployeeRequest $request): JsonResponse
    {
        return ApiResponse::success(new EmployeeResource($this->employees->create($request->validated())), 'Employee created successfully', 201);
    }

    public function show(Employee $employee): JsonResponse
    {
        return ApiResponse::success(new EmployeeResource($employee->load('user')->loadCount('sales')), 'Employee retrieved successfully');
    }

    public function update(UpdateEmployeeRequest $request, Employee $employee): JsonResponse
    {
        return ApiResponse::success(new EmployeeResource($this->employees->update($employee, $request->validated())), 'Employee updated successfully');
    }

    public function destroy(Employee $employee): JsonResponse
    {
        if ($this->employees->hasSales($employee)) {
            return ApiResponse::error('Employee has sales and cannot be deleted', 422, [
                'employee' => ['Mark the employee inactive instead.'],
            ]);
        }

        $this->employees->delete($employee);

        return ApiResponse::success(null, 'Employee deleted successfully');
    }
}
