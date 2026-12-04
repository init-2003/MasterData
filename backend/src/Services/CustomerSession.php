<?php

declare(strict_types=1);

namespace App\Services;

use RuntimeException;
use App\Core\Config;

/** The storefront session. It has its own cookie, folder and path, apart from the admin session. */
final class CustomerSession
{
    private const IDLE_SECONDS = 28800;

    private static ?self $current = null;

    private function __construct()
    {
    }

    /** One session per request: the router and the controller share it. */
    public static function open(Config $config, string $cookiePath = '/customer'): self
    {
        if (self::$current !== null) {
            return self::$current;
        }
        $directory = $config->runtime() . '/customer-sessions';
        if (!is_dir($directory) && !@mkdir($directory, 0700, true) && !is_dir($directory)) {
            throw new RuntimeException('Unable to create session directory');
        }
        $policy = Session::cookiePolicy($config);
        session_name('SPTCSHOP');
        session_save_path($directory);
        if (!session_start([
            'use_strict_mode' => true,
            'use_only_cookies' => true,
            'cookie_httponly' => true,
            'cookie_secure' => $policy['secure'],
            'cookie_samesite' => $policy['samesite'],
            'cookie_path' => $cookiePath,
            'gc_maxlifetime' => self::IDLE_SECONDS,
        ])) {
            throw new RuntimeException('Unable to start session');
        }
        $session = new self();
        $now = time();
        $seen = $_SESSION['seen'] ?? $now;
        if (!is_int($seen) || $now - $seen >= self::IDLE_SECONDS) {
            $session->replace();
        }
        $_SESSION['seen'] = $now;

        return self::$current = $session;
    }

    public function csrf(): string
    {
        $token = $_SESSION['csrf'] ?? null;
        if (!is_string($token)) {
            $token = bin2hex(random_bytes(32));
            $_SESSION['csrf'] = $token;
        }

        return $token;
    }

    /** @return array{id: string, name: string}|null */
    public function customer(): ?array
    {
        $customer = $_SESSION['customer'] ?? null;
        if (!is_array($customer) || !is_string($customer['id'] ?? null) || !is_string($customer['name'] ?? null)) {
            return null;
        }

        return ['id' => $customer['id'], 'name' => $customer['name']];
    }

    /**
     * Signing in or out always starts a new session ID.
     *
     * @param array{id: string, name: string}|null $customer
     */
    public function replace(?array $customer = null): void
    {
        $_SESSION = ['seen' => time()];
        if (!session_regenerate_id(true)) {
            throw new RuntimeException('Unable to regenerate session');
        }
        if ($customer !== null) {
            $_SESSION['customer'] = $customer;
        }
    }

    /** Saves and unlocks, so parallel reads from one browser do not wait for each other. */
    public function release(): void
    {
        session_write_close();
    }
}
