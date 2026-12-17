<?php

namespace App\Models;

use App\Support\PackageFeatures;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

// `role` is intentionally NOT fillable (mass-assignment protection).
#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLE_ADMIN = 'admin';

    /** Platform owner: manages shops, never signs in through the shop login. */
    public const ROLE_MAIN_ADMIN = 'main_admin';

    /** A shop employee: what they may do is the permission list on their employee record. */
    public const ROLE_EMPLOYEE = 'employee';

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function isMainAdmin(): bool
    {
        return $this->role === self::ROLE_MAIN_ADMIN;
    }

    public function isEmployee(): bool
    {
        return $this->role === self::ROLE_EMPLOYEE;
    }

    private function activeEmployee(): ?Employee
    {
        // Login runs before a current shop is resolved, so bypass the shop scope; the link is by user_id.
        $employee = $this->isEmployee()
            ? $this->employee()->withoutGlobalScope('current_shop')->first()
            : null;

        return $employee?->is_active ? $employee : null;
    }

    /** Admins, plus employees whose account has not been deactivated. */
    public function canLogin(): bool
    {
        return ($this->isAdmin() && ($this->is_active ?? true)) || $this->activeEmployee() !== null;
    }

    /**
     * Permission keys this account holds (see PackageFeatures::PERMISSIONS). Admins hold all of them.
     *
     * @return list<string>
     */
    public function permissionKeys(): array
    {
        if ($this->isAdmin()) {
            return array_keys(PackageFeatures::PERMISSIONS);
        }

        return array_values(array_intersect(array_keys(PackageFeatures::PERMISSIONS), $this->activeEmployee()?->permissions ?? []));
    }

    /** Whether one of this account's permissions covers the feature (the package is checked separately). */
    public function canUse(string $feature): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        foreach ($this->permissionKeys() as $permission) {
            if (in_array($feature, PackageFeatures::PERMISSIONS[$permission], true)) {
                return true;
            }
        }

        return false;
    }

    /** Employees without Reports or All sales only see the sales they made themselves. */
    public function seesOwnSalesOnly(): bool
    {
        $permissions = $this->permissionKeys();

        return $this->isEmployee()
            && ! in_array('reports', $permissions, true)
            && ! in_array('sales_all', $permissions, true);
    }

    /**
     * @return BelongsTo<Shop, $this>
     */
    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class);
    }

    /**
     * @return HasOne<Employee, $this>
     */
    public function employee(): HasOne
    {
        return $this->hasOne(Employee::class);
    }

    /**
     * @return HasMany<Refund, $this>
     */
    public function processedRefunds(): HasMany
    {
        return $this->hasMany(Refund::class, 'processed_by');
    }
}
