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
     * Double Gold stays active only while the server PRODUCT_KEY still matches
     * the key it was activated with; otherwise the shop falls back to Gold.
     */
    public function syncPackageWithProductKey(): void
    {
        if ($this->package_key !== self::PACKAGE_DOUBLE_GOLD) {
            return;
        }

        $currentHash = static::hashProductKey((string) config('shop.product_key'));

        if ($this->activated_key_hash === null) {
            $this->forceFill(['activated_key_hash' => $currentHash])->saveQuietly();

            return;
        }

        if (! hash_equals($this->activated_key_hash, $currentHash)) {
            $this->forceFill(['package_key' => self::PACKAGE_GOLD, 'activated_key_hash' => null])->saveQuietly();
        }
    }
}
