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
#[Fillable(['name', 'logo', 'description', 'address', 'phone', 'currency', 'is_active', 'tax_rate'])]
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
            'tax_rate' => 'decimal:4',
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
        return static::query()->first();
    }
}
