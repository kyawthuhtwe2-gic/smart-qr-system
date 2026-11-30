<?php

namespace App\Policies;

use App\Models\Management;
use App\Models\User;

class ManagementPolicy
{
    public function view(User $user, ?Management $Management = null): bool
    {
        return $user->isAdmin();
    }

    public function update(User $user, ?Management $Management = null): bool
    {
        return $user->isAdmin();
    }
}
