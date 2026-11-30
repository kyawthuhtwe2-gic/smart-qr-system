<?php

namespace App\Policies;

use App\Models\ManagementTable;
use App\Models\User;

class ManagementTablePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isAdmin();
    }

    public function view(User $user, ManagementTable $table): bool
    {
        return $user->isAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isAdmin();
    }

    public function update(User $user, ManagementTable $table): bool
    {
        return $user->isAdmin();
    }

    public function delete(User $user, ManagementTable $table): bool
    {
        return $user->isAdmin();
    }

    public function regenerateQr(User $user, ManagementTable $table): bool
    {
        return $user->isAdmin();
    }
}
