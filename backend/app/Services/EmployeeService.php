<?php

namespace App\Services;

use App\Models\User;
use App\Models\Employee;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class EmployeeService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = Employee::query()->with('user')->withCount('sales');

        if (filled($filters['search'] ?? null)) {
            $term = '%'.addcslashes(trim($filters['search']), '%_\\').'%';
            $query->where(fn ($q) => $q->whereLike('name', $term)->orWhereLike('phone', $term));
        }

        if (filled($filters['type'] ?? null)) {
            $query->where('type', $filters['type']);
        }

        if (array_key_exists('is_active', $filters) && $filters['is_active'] !== null) {
            $query->where('is_active', $filters['is_active']);
        }

        $query->orderBy($filters['sort_by'] ?? 'name', $filters['sort_dir'] ?? 'asc')->orderBy('id');

        return $query->paginate($filters['per_page'] ?? 15);
    }

    /**
     * Creates the employee and the login account they sign in with.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Employee
    {
        return DB::transaction(function () use ($data): Employee {
            $attributes = Arr::only($data, ['name', 'type', 'phone', 'notes', 'is_active']);
            $attributes['is_active'] ??= true;
            $employee = Employee::query()->create($attributes);

            if (filled($data['email'] ?? null)) {
                $this->attachLogin($employee, $data);
            }

            return $employee->load('user')->loadCount('sales');
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Employee $employee, array $data): Employee
    {
        return DB::transaction(function () use ($employee, $data): Employee {
            $employee->update(Arr::only($data, ['name', 'type', 'phone', 'notes', 'is_active']));
            $user = $employee->user;

            if ($user === null) {
                if (filled($data['email'] ?? null)) {
                    $this->attachLogin($employee, $data);
                }
            } else {
                $user->name = $employee->name;
                $roleChanged = $user->role !== $employee->type;
                $user->role = $employee->type;
                if (filled($data['email'] ?? null)) {
                    $user->email = $data['email'];
                }
                if (filled($data['password'] ?? null)) {
                    $user->password = $data['password'];
                }
                $user->save();

                // A deactivated employee, or one whose role or password changed, is signed out everywhere.
                if (! $employee->is_active || $roleChanged || filled($data['password'] ?? null)) {
                    $user->tokens()->delete();
                }
            }

            return $employee->refresh()->load('user')->loadCount('sales');
        });
    }

    public function hasSales(Employee $employee): bool
    {
        return $employee->sales()->exists();
    }

    public function delete(Employee $employee): void
    {
        DB::transaction(function () use ($employee): void {
            $user = $employee->user;
            $employee->user_id = null;
            $employee->save();
            $employee->delete();

            $user?->tokens()->delete();
            $user?->delete();
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function attachLogin(Employee $employee, array $data): void
    {
        $user = new User;
        // `role` is not mass assignable on purpose, so it is set explicitly here.
        $user->forceFill([
            'name' => $employee->name,
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => $employee->type,
        ])->save();

        $employee->user_id = $user->id;
        $employee->save();
    }
}
