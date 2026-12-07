<?php

namespace App\Support;

use Illuminate\Validation\ValidationException;

class Money
{
    public const MAX_AMOUNT = '9999999999.99';

    public static function add(string $left, string $right): string
    {
        return bcadd($left, $right, 2);
    }

    public static function subtract(string $left, string $right): string
    {
        return bcsub($left, $right, 2);
    }

    public static function multiplyByQuantity(string $amount, int $quantity): string
    {
        return bcmul($amount, (string) $quantity, 2);
    }

    public static function percent(string $amount, string $rate): string
    {
        $unrounded = bcdiv(bcmul($amount, $rate, 8), '100', 8);

        return self::roundToCents($unrounded);
    }

    public static function normalizeRate(string $value): string
    {
        return bcadd($value, '0', 4);
    }

    public static function roundToCents(string $value): string
    {
        $fixed = bcadd($value, '0', 8);
        [$whole, $fraction] = array_pad(explode('.', $fixed, 2), 2, '');
        $fraction = str_pad($fraction, 3, '0');
        $cents = $whole.'.'.substr($fraction, 0, 2);

        return $fraction[2] >= '5' ? bcadd($cents, '0.01', 2) : bcadd($cents, '0', 2);
    }

    public static function assertWithinColumn(string $amount, string $field): void
    {
        if (bccomp($amount, self::MAX_AMOUNT, 2) > 0) {
            throw ValidationException::withMessages([
                $field => ['The calculated amount exceeds the supported maximum.'],
            ]);
        }
    }
}
