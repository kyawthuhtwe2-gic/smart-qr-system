<?php

namespace App\Policies;

use App\Models\Category;
use App\Models\User;

class CategoryPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canLogin();
    }

    public function view(User $user, Category $category): bool
    {
        return $user->canUse('categories');
    }

    public function create(User $user): bool
    {
        return $user->canUse('categories_insert');
    }

    public function update(User $user, Category $category): bool
    {
        return $user->canUse('categories_update');
    }

    public function delete(User $user, Category $category): bool
    {
        return $user->canUse('categories_delete');
    }
}
