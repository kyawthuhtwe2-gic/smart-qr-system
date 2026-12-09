<?php

namespace App\Services;

use App\Models\Supplier;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class SupplierService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = Supplier::query()->withCount('purchases');

        if (filled($filters['search'] ?? null)) {
            $term = '%'.addcslashes(trim($filters['search']), '%_\\').'%';
            $query->where(function ($query) use ($term): void {
                $query->where('name', 'like', $term)
                    ->orWhere('contact_name', 'like', $term)
                    ->orWhere('phone', 'like', $term);
            });
        }

        if (array_key_exists('is_active', $filters) && $filters['is_active'] !== null) {
            $query->where('is_active', $filters['is_active']);
        }

        $query->orderBy($filters['sort_by'] ?? 'name', $filters['sort_dir'] ?? 'asc')->orderBy('id');

        return $query->paginate($filters['per_page'] ?? 15);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Supplier
    {
        $data['is_active'] ??= true;

        return Supplier::query()->create($data)->loadCount('purchases');
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Supplier $supplier, array $data): Supplier
    {
        $supplier->update($data);

        return $supplier->loadCount('purchases');
    }

    public function hasPurchases(Supplier $supplier): bool
    {
        return $supplier->purchases()->exists();
    }

    public function delete(Supplier $supplier): void
    {
        $supplier->delete();
    }
}
