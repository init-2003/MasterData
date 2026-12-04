<?php

declare(strict_types=1);

namespace App\Controllers\Customer;

use App\Core\Api;

/** Reads a small JSON request body, with the same checks as the admin sign-in. */
final class JsonBody
{
    /** @return array<mixed> */
    public static function read(int $maxBytes): array
    {
        $contentType = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
        if ($contentType !== 'application/json') {
            Api::fail(415, 'invalid_content_type');
        }
        $raw = file_get_contents('php://input', length: max(0, $maxBytes) + 1);
        if ($raw === false || strlen($raw) > $maxBytes) {
            Api::fail(413, 'invalid_input');
        }
        $body = json_decode($raw, true, 8);
        if (!is_array($body)) {
            Api::fail(422, 'invalid_input');
        }

        return $body;
    }
}
