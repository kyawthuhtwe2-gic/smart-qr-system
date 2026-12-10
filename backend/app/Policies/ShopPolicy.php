<?php

namespace App\Policies;

use App\Models\Shop;
use App\Models\User;

class ShopPolicy
{
    public function view(User $user, ?Shop $shop = null): bool
    {
        return $user->canLogin();
    }

    public function update(User $user, ?Shop $shop = null): bool
    {
        return $user->canUse('shop_settings_update');
    }

    public function updateTheme(User $user, ?Shop $shop = null): bool
    {
        return $user->canUse('customize_update');
    }
}
