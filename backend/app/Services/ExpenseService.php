<?php

namespace App\Services;

use App\Models\Expense;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class ExpenseService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = Expense::query();

        if (filled($filters['type'] ?? null)) {
            $query->where('type', $filters['type']);
        }

        if (filled($filters['category'] ?? null)) {
            $query->where('category', $filters['category']);
        }

        if (filled($filters['search'] ?? null)) {
            $term = '%'.addcslashes(trim($filters['search']), '%_\\').'%';
            $query->where(fn ($q) => $q->whereLike('title', $term)->orWhereLike('category', $term));
        }

        $query->orderBy($filters['sort_by'] ?? 'expense_date', $filters['sort_dir'] ?? 'desc')->orderByDesc('id');

        return $query->paginate($filters['per_page'] ?? 15);
    }

    /**
     * @return array<int, string>
     */
    public function categories(): array
    {
        return Expense::query()->whereNotNull('category')->distinct()->orderBy('category')->pluck('category')->all();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, ?int $userId = null): Expense
    {
        return Expense::query()->create($this->normalize($data) + ['created_by' => $userId]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Expense $expense, array $data): Expense
    {
        $expense->update($this->normalize($data));

        return $expense->refresh();
    }

    public function delete(Expense $expense): void
    {
        $expense->delete();
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function normalize(array $data): array
    {
        $data['amount'] = Money::roundToCents((string) $data['amount']);
        $data['category'] = filled($data['category'] ?? null) ? trim($data['category']) : null;

        return $data;
    }
}
