<?php

namespace App\Policies;

use App\Models\ShopTable;
use App\Models\User;

class ShopTablePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canManageShop();
    }

    public function view(User $user, ShopTable $table): bool
    {
        return $user->canManageShop();
    }

    public function create(User $user): bool
    {
        return $user->canManageShop();
    }

    public function update(User $user, ShopTable $table): bool
    {
        return $user->canManageShop();
    }

    public function delete(User $user, ShopTable $table): bool
    {
        return $user->canManageShop();
    }

    public function regenerateQr(User $user, ShopTable $table): bool
    {
        return $user->canManageShop();
    }
}
