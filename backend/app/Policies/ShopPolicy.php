<?php

namespace App\Policies;

use App\Models\Shop;
use App\Models\User;

class ShopPolicy
{
    public function view(User $user, ?Shop $shop = null): bool
    {
        return $user->isAdmin() || $user->isStaff();
    }

    public function update(User $user, ?Shop $shop = null): bool
    {
        return $user->isAdmin();
    }
}
