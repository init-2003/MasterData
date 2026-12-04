<?php

declare(strict_types=1);

namespace App\Shop;

/** Money is added up in whole satang, so totals carry no floating point error. */
final class Money
{
    public static function satang(string|int|float|null $value): int
    {
        return (int) round((float) ($value ?? 0) * 100);
    }

    public static function text(int $satang): string
    {
        return number_format($satang / 100, 2, '.', '');
    }
}
