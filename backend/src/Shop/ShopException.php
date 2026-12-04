<?php

declare(strict_types=1);

namespace App\Shop;

use RuntimeException;

/** A cart or order request that cannot be carried out. The message is the API error code. */
final class ShopException extends RuntimeException
{
    public function __construct(string $errorCode, public readonly int $status = 409)
    {
        parent::__construct($errorCode);
    }
}
