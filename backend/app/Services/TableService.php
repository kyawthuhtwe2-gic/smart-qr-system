<?php

namespace App\Services;

use App\Models\ShopTable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class TableService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = ShopTable::query();

        if (filled($filters['search'] ?? null)) {
            $query->whereLike('table_number', '%'.addcslashes($filters['search'], '%_\\').'%');
        }

        if (array_key_exists('is_active', $filters) && $filters['is_active'] !== null) {
            $query->where('is_active', $filters['is_active']);
        }

        return $query->orderBy($filters['sort_by'] ?? 'table_number', $filters['sort_dir'] ?? 'asc')->orderBy('id')->paginate($filters['per_page'] ?? 15);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): ShopTable
    {
        $data['is_active'] ??= true;

        return ShopTable::create($data);
    }

    /**
     * Updating a table never touches its QR token: the QR URL stays stable.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(ShopTable $table, array $data): ShopTable
    {
        $table->update($data);

        return $table;
    }

    public function setActive(ShopTable $table, bool $active): ShopTable
    {
        $table->update(['is_active' => $active]);

        return $table;
    }

    /**
     * Issue a new token inside a row lock so concurrent calls cannot interleave.
     */
    public function regenerateQr(ShopTable $table): ShopTable
    {
        return DB::transaction(function () use ($table) {
            $locked = ShopTable::query()->whereKey($table->getKey())->lockForUpdate()->firstOrFail();

            return $locked->regenerateToken();
        });
    }

    public function delete(ShopTable $table): void
    {
        $table->delete();
    }

    /**
     * Resolve a scanned token to a table the public may use.
     * Returns null for malformed, unknown (including regenerated) or inactive tokens,
     * or when the shop itself is inactive or missing.
     */
    public function resolvePublicTable(string $token): ?ShopTable
    {
        if (! ShopTable::isWellFormedToken($token)) {
            return null;
        }

        $table = ShopTable::withoutGlobalScope('current_shop')
            ->where('qr_token', $token)
            ->where('is_active', true)
            ->first();

        if (! $table || ! $table->shop?->is_active) {
            return null;
        }

        return $table;
    }
}
