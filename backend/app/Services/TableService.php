<?php

namespace App\Services;

use App\Models\Management;
use App\Models\ManagementTable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class TableService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = ManagementTable::query();

        if (filled($filters['search'] ?? null)) {
            $query->where('table_number', 'like', '%'.addcslashes($filters['search'], '%_\\').'%');
        }

        if (array_key_exists('is_active', $filters) && $filters['is_active'] !== null) {
            $query->where('is_active', $filters['is_active']);
        }

        return $query->orderBy('table_number')->orderBy('id')->paginate($filters['per_page'] ?? 15);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): ManagementTable
    {
        $data['is_active'] ??= true;

        return ManagementTable::create($data);
    }

    /**
     * Updating a table never touches its QR token: the QR URL stays stable.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(ManagementTable $table, array $data): ManagementTable
    {
        $table->update($data);

        return $table;
    }

    public function setActive(ManagementTable $table, bool $active): ManagementTable
    {
        $table->update(['is_active' => $active]);

        return $table;
    }

    /**
     * Issue a new token inside a row lock so concurrent calls cannot interleave.
     */
    public function regenerateQr(ManagementTable $table): ManagementTable
    {
        return DB::transaction(function () use ($table) {
            $locked = ManagementTable::query()->whereKey($table->getKey())->lockForUpdate()->firstOrFail();

            return $locked->regenerateToken();
        });
    }

    public function delete(ManagementTable $table): void
    {
        $table->delete();
    }

    /**
     * Resolve a scanned token to a table the public may use.
     * Returns null for malformed, unknown (including regenerated) or inactive tokens,
     * or when the Management itself is inactive or missing.
     */
    public function resolvePublicTable(string $token): ?ManagementTable
    {
        if (! ManagementTable::isWellFormedToken($token)) {
            return null;
        }

        $table = ManagementTable::query()->where('qr_token', $token)->where('is_active', true)->first();

        if (! $table || ! Management::current()?->is_active) {
            return null;
        }

        return $table;
    }
}
