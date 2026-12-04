<?php

declare(strict_types=1);

namespace App\Services;

use PDO;
use App\Core\Config;
use App\Models\CustomerAccountRepository;

/**
 * Which price column the signed-in customer pays by. It comes from the session's customer and the record of that
 * customer, never from the request. With no sign-in, or with customer accounts off, it is level 1.
 */
final class CustomerPriceLevel
{
    public static function current(Config $config, PDO $database): int
    {
        if (!CustomerAccounts::enabled($config)) {
            return 1;
        }
        $customer = CustomerSession::open($config)->customer();

        return $customer === null ? 1 : (new CustomerAccountRepository($database, $config->demo()))->priceLevel($customer['id']);
    }
}
