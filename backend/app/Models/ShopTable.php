<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCurrentShop;
use Database\Factories\ShopTableFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * `qr_token` is deliberately not fillable: it is generated server-side only
 * (on create, and by explicit regeneration).
 */
#[Fillable(['shop_id', 'table_number', 'is_active'])]
class ShopTable extends Model
{
    /** @use HasFactory<ShopTableFactory> */
    use BelongsToCurrentShop, HasFactory;

    public const TOKEN_LENGTH = 48;

    protected static function booted(): void
    {
        static::creating(function (ShopTable $table): void {
            if (empty($table->qr_token)) {
                $table->qr_token = static::generateUniqueToken();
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
     * Cryptographically secure random token (Str::random uses random_bytes).
     */
    public static function generateUniqueToken(): string
    {
        do {
            $token = Str::random(self::TOKEN_LENGTH);
        } while (static::withoutGlobalScope('current_shop')->where('qr_token', $token)->exists());

        return $token;
    }

    public static function isWellFormedToken(string $token): bool
    {
        return (bool) preg_match('/^[A-Za-z0-9]{'.self::TOKEN_LENGTH.'}$/', $token);
    }

    /**
     * @return BelongsTo<Shop, $this>
     */
    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class);
    }

    /**
     * Replace the token. The previous token stops resolving immediately.
     */
    public function regenerateToken(): static
    {
        $this->forceFill(['qr_token' => static::generateUniqueToken()])->save();

        return $this;
    }

    /**
     * Public URL encoded in the QR code. Stable until the token is regenerated.
     */
    public function menuUrl(): string
    {
        return rtrim((string) config('app.frontend_url'), '/').'/menu/'.$this->qr_token;
    }
}
