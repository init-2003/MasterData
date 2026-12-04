<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\Api;
use App\Services\Session;

final class Csrf
{
    public static function verify(Session $session): void
    {
        self::verifyToken($session->csrf());
    }

    public static function verifyToken(string $expected): void
    {
        $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($token) || !hash_equals($expected, $token)) {
            Api::fail(403, 'csrf_invalid');
        }
    }
}
