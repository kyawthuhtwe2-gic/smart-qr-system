<?php

namespace App\Policies;

use App\Models\ShopTable;
use App\Models\User;

class ShopTablePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canUse('qr_codes');
    }

    public function view(User $user, ShopTable $table): bool
    {
        return $user->canUse('qr_codes');
    }

    public function create(User $user): bool
    {
        return $user->canUse('qr_codes_insert');
    }

    public function update(User $user, ShopTable $table): bool
    {
        return $user->canUse('qr_codes_update');
    }

    public function delete(User $user, ShopTable $table): bool
    {
        return $user->canUse('qr_codes_delete');
    }

    public function regenerateQr(User $user, ShopTable $table): bool
    {
        return $user->canUse('qr_codes_update');
    }
}
