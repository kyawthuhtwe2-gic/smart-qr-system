<?php

namespace App\Services;

use App\Models\User;
use App\Models\Waiter;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class WaiterService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = Waiter::query()->with('user')->withCount('sales');

        if (filled($filters['search'] ?? null)) {
            $term = '%'.addcslashes(trim($filters['search']), '%_\\').'%';
            $query->where(fn ($q) => $q->whereLike('name', $term)->orWhereLike('phone', $term));
        }

        if (array_key_exists('is_active', $filters) && $filters['is_active'] !== null) {
            $query->where('is_active', $filters['is_active']);
        }

        $query->orderBy($filters['sort_by'] ?? 'name', $filters['sort_dir'] ?? 'asc')->orderBy('id');

        return $query->paginate($filters['per_page'] ?? 15);
    }

    /**
     * Creates the waiter and the login account they sign in with.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Waiter
    {
        return DB::transaction(function () use ($data): Waiter {
            $attributes = Arr::only($data, ['name', 'phone', 'notes', 'is_active']);
            $attributes['is_active'] ??= true;
            $waiter = Waiter::query()->create($attributes);

            if (filled($data['email'] ?? null)) {
                $this->attachLogin($waiter, $data);
            }

            return $waiter->load('user')->loadCount('sales');
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Waiter $waiter, array $data): Waiter
    {
        return DB::transaction(function () use ($waiter, $data): Waiter {
            $waiter->update(Arr::only($data, ['name', 'phone', 'notes', 'is_active']));
            $user = $waiter->user;

            if ($user === null) {
                if (filled($data['email'] ?? null)) {
                    $this->attachLogin($waiter, $data);
                }
            } else {
                $user->name = $waiter->name;
                if (filled($data['email'] ?? null)) {
                    $user->email = $data['email'];
                }
                if (filled($data['password'] ?? null)) {
                    $user->password = $data['password'];
                }
                $user->save();

                // A deactivated waiter, or one whose password changed, is signed out everywhere.
                if (! $waiter->is_active || filled($data['password'] ?? null)) {
                    $user->tokens()->delete();
                }
            }

            return $waiter->refresh()->load('user')->loadCount('sales');
        });
    }

    public function hasSales(Waiter $waiter): bool
    {
        return $waiter->sales()->exists();
    }

    public function delete(Waiter $waiter): void
    {
        DB::transaction(function () use ($waiter): void {
            $user = $waiter->user;
            $waiter->user_id = null;
            $waiter->save();
            $waiter->delete();

            $user?->tokens()->delete();
            $user?->delete();
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function attachLogin(Waiter $waiter, array $data): void
    {
        $user = new User;
        // `role` is not mass assignable on purpose, so it is set explicitly here.
        $user->forceFill([
            'name' => $waiter->name,
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => User::ROLE_WAITER,
        ])->save();

        $waiter->user_id = $user->id;
        $waiter->save();
    }
}
