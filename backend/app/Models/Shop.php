<?php

namespace App\Models;

use Database\Factories\ShopFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use LogicException;

/**
 * Shop records are provisioned by Main Admin accounts; ordinary shop settings
 * setup may create the initial shop only.
 */
#[Fillable(['name', 'logo', 'description', 'address', 'phone', 'currency', 'is_active', 'package_key', 'tax_rate', 'low_stock_threshold'])]
class Shop extends Model
{
    public const PACKAGE_GOLD = 'gold';

    public const PACKAGE_DOUBLE_GOLD = 'double_gold';

    public const PACKAGE_STATUS_ACTIVE = 'active';

    public const PACKAGE_STATUS_SUSPENDED = 'suspended';

    /** @use HasFactory<ShopFactory> */
    use HasFactory;

    /** Only Main Admin account provisioning may add shops beyond the first. */
    private static bool $allowAdditional = false;

    /**
     * Create a shop for a new Shop Admin account (the single-shop guard stays on for everything else).
     *
     * @param  array<string, mixed>  $attributes
     */
    public static function createForAccount(array $attributes): self
    {
        static::$allowAdditional = true;

        try {
            return static::create($attributes);
        } finally {
            static::$allowAdditional = false;
        }
    }

    protected static function booted(): void
    {
        static::creating(function (Shop $shop): void {
            if (! static::$allowAdditional && static::query()->exists()) {
                throw new LogicException('Only one shop record is supported.');
            }
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'package_expires_at' => 'datetime',
            'tax_rate' => 'integer',
            'low_stock_threshold' => 'integer',
        ];
    }

    /**
     * @return HasOne<User, $this>
     */
    public function admin(): HasOne
    {
        return $this->hasOne(User::class)->where('role', User::ROLE_ADMIN);
    }

    /**
     * @return HasMany<Sale, $this>
     */
    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    public function isPackageExpired(): bool
    {
        return $this->package_expires_at !== null && $this->package_expires_at->isPast();
    }

    /** Whether the assigned package is currently in force (not suspended, not expired). */
    public function isPackageInForce(): bool
    {
        return $this->package_status !== self::PACKAGE_STATUS_SUSPENDED && ! $this->isPackageExpired();
    }

    /** 'suspended', 'expired' or null when the package is in force. */
    public function packageBlockReason(): ?string
    {
        if ($this->package_status === self::PACKAGE_STATUS_SUSPENDED) {
            return 'suspended';
        }

        return $this->isPackageExpired() ? 'expired' : null;
    }

    /**
     * The package whose features are enforced. A suspended or expired Double Gold
     * shop falls back to Gold; Gold features are never revoked.
     */
    public function effectivePackage(): string
    {
        if ($this->package_key === self::PACKAGE_DOUBLE_GOLD && $this->isPackageInForce()) {
            return self::PACKAGE_DOUBLE_GOLD;
        }

        return self::PACKAGE_GOLD;
    }

    public static function current(): ?self
    {
        return static::query()->first();
    }
}
