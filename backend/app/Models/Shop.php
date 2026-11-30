<?php

namespace App\Models;

use Database\Factories\ShopFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use LogicException;

/**
 * The application supports exactly one shop record.
 */
#[Fillable(['name', 'logo', 'description', 'address', 'phone', 'currency', 'is_active'])]
class Shop extends Model
{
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

    public static function current(): ?self
    {
        return static::query()->first();
    }
}
