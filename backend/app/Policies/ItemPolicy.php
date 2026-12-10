<?php

namespace App\Policies;

use App\Models\Item;
use App\Models\User;

class ItemPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canLogin();
    }

    public function view(User $user, Item $item): bool
    {
        return $user->canUse('items');
    }

    public function create(User $user): bool
    {
        return $user->canUse('items_insert');
    }

    public function update(User $user, Item $item): bool
    {
        return $user->canUse('items_update');
    }

    public function delete(User $user, Item $item): bool
    {
        return $user->canUse('items_delete');
    }
}
