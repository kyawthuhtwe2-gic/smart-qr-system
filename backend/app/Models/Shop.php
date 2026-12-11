<?php

namespace App\Models;

use Database\Factories\ShopFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use LogicException;

/**
 * The application supports exactly one shop record.
 */
#[Fillable(['name', 'logo', 'description', 'address', 'phone', 'currency', 'is_active', 'package_key'])]
class Shop extends Model
{
    public const PACKAGE_GOLD = 'gold';

    public const PACKAGE_DOUBLE_GOLD = 'double_gold';

    /** @use HasFactory<ShopFactory> */
    use HasFactory;

    protected static function booted(): void
    {
        static::creating(function (Shop $shop): void {
            if (static::query()->exists()) {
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
        ];
    }

    /**
     * @return HasMany<Sale, $this>
     */
    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    public static function current(): ?self
    {
        $shop = static::query()->first();

        $shop?->syncPackageWithProductKey();

        return $shop;
    }

    public static function hashProductKey(string $key): string
    {
        return hash('sha256', trim($key));
    }

    /**
     * Package follows the key: Double Gold while the key stored at activation
     * equals the server PRODUCT_KEY, Gold while they differ.
     */
    public function syncPackageWithProductKey(): void
    {
        $currentHash = static::hashProductKey((string) config('shop.product_key'));

        if ($this->activated_key_hash === null) {
            if ($this->package_key === self::PACKAGE_DOUBLE_GOLD) {
                $this->forceFill(['activated_key_hash' => $currentHash])->saveQuietly();
            }

            return;
        }

        $package = hash_equals($this->activated_key_hash, $currentHash)
            ? self::PACKAGE_DOUBLE_GOLD
            : self::PACKAGE_GOLD;

        if ($this->package_key !== $package) {
            $this->forceFill(['package_key' => $package])->saveQuietly();
        }
    }
}
