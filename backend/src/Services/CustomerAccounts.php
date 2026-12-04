<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Config;

/**
 * Switch for customer sign-in, cart and ordering. These write to the database, so they are on in
 * demo mode and off elsewhere until CUSTOMER_ACCOUNTS turns them on.
 */
final class CustomerAccounts
{
    public static function enabled(Config $config): bool
    {
        return $config->boolean('CUSTOMER_ACCOUNTS', $config->demo() ? 'true' : 'false');
    }

    /**
     * Whether customers may change their delivery details. This writes the customer master table that
     * other programs read, so it has its own switch, off outside demo mode.
     */
    public static function profileEdit(Config $config): bool
    {
        return self::enabled($config) && $config->boolean('CUSTOMER_PROFILE_EDIT', $config->demo() ? 'true' : 'false');
    }
}
