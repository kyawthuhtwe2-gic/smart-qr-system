<?php

namespace App\Models;

use App\Support\PackageFeatures;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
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

    /** Runs the shop floor: all Gold features plus sales, warehouse and expenses. */
    public const ROLE_ASSISTANCE = 'assistance';

    /** Point of sale only, and sees only their own sales. */
    public const ROLE_STAFF = 'staff';

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function isAssistance(): bool
    {
        return $this->role === self::ROLE_ASSISTANCE;
    }

    public function isStaff(): bool
    {
        return $this->role === self::ROLE_STAFF;
    }

    /** An assistance or staff account (as opposed to the shop admin). */
    public function isEmployee(): bool
    {
        return $this->isAssistance() || $this->isStaff();
    }

    private function hasActiveEmployee(): bool
    {
        return $this->isEmployee() && (bool) $this->employee?->is_active;
    }

    /** Admins, plus employees whose account has not been deactivated. */
    public function canLogin(): bool
    {
        return $this->isAdmin() || $this->hasActiveEmployee();
    }

    /** Admins and active assistance users: the Gold features (dashboard, menu, items, QR codes, settings). */
    public function canManageShop(): bool
    {
        return $this->isAdmin() || ($this->isAssistance() && $this->hasActiveEmployee());
    }

    /** Whether this account's role includes the feature (the package is checked separately). */
    public function canUse(string $feature): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        return $this->hasActiveEmployee() && PackageFeatures::roleAllows((string) $this->role, $feature);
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
