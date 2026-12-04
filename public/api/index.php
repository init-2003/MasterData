<?php

declare(strict_types=1);

use Monolog\Handler\StreamHandler;
use Monolog\Logger;
use App\Core\Api;
use App\Core\Config;
use Symfony\Component\Lock\Exception\InvalidArgumentException as LockInvalidArgumentException;

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$root = dirname(__DIR__, 2);
$autoload = $root . '/backend/vendor/autoload.php';
if (!is_file($autoload)) {
    http_response_code(503);
    echo '{"error":"service_unavailable"}';
    exit;
}
require $autoload;

$logger = null;
try {
    $config = new Config($root);
    $logger = new Logger('api', [new StreamHandler($config->runtime() . '/app.log', filePermission: 0600, useLocking: true)]);
    (new Api($config))->dispatch();
} catch (Throwable $error) {
    $context = ['type' => $error::class, 'code' => $error->getCode()];
    if ($error instanceof LockInvalidArgumentException) {
        $context['lock_error'] = $error->getMessage();
    }
    // The server's own words for a failed query, so that the cause can be found. Only the part after the
    // driver's prefix is kept, and no values the customer typed, no connection details.
    if ($error instanceof PDOException && is_array($error->errorInfo)) {
        $context['sql_error'] = $error->errorInfo[1] ?? null;
        $message = (string) ($error->errorInfo[2] ?? '');
        $mark = strrpos($message, '[SQL Server]');
        if ($mark !== false) {
            $context['sql_message'] = substr(trim(substr($message, $mark + 12)), 0, 300);
        }
    }
    try {
        $logger?->error('API request failed', $context);
    } catch (Throwable) {
        error_log('API logging failed');
    }
    Api::fail(503, 'service_unavailable');
}
