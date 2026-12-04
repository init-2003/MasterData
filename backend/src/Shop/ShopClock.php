<?php

declare(strict_types=1);

namespace App\Shop;

use DateTimeImmutable;
use DateTimeZone;

/** Order times are Thai local time. */
final class ShopClock
{
    /** ISO 8601 with a T, which SQL Server reads the same way under every language setting. */
    public static function now(): string
    {
        return self::thai()->format('Y-m-d\TH:i:s');
    }

    /** The last two digits of the Buddhist year, used in order numbers. */
    public static function thaiYear(): string
    {
        return substr((string) ((int) self::thai()->format('Y') + 543), -2);
    }

    private static function thai(): DateTimeImmutable
    {
        return new DateTimeImmutable('now', new DateTimeZone('Asia/Bangkok'));
    }
}
