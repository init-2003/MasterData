<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Config;
use Throwable;

/**
 * Short-lived server-side cache for active storefront image collections (carousel, welcome banner,
 * sale promotions, and promotion-level rows grouped by customer level). Invalidated immediately
 * whenever the Admin Console changes any website image, while still expiring shortly so external
 * database edits appear automatically.
 *
 * @phpstan-type StorefrontItem array{id: string, title: string, position: int, imageUrl: string, linkUrl: string|null}
 * @phpstan-type StorefrontCollections array{
 *     carousel: list<StorefrontItem>,
 *     promoBanner: list<StorefrontItem>,
 *     promoSale: list<StorefrontItem>,
 *     promoLevels: array<string, list<StorefrontItem>>,
 * }
 */
final readonly class StorefrontCache
{
    public const DEFAULT_TTL = 30;
    public const MAX_TTL = 3600;

    public function __construct(private Config $config)
    {
    }

    public function ttl(): int
    {
        $raw = trim($this->config->value('STOREFRONT_CACHE_TTL', (string) self::DEFAULT_TTL));
        if ($raw === '' || !ctype_digit($raw)) {
            return self::DEFAULT_TTL;
        }

        return min((int) $raw, self::MAX_TTL);
    }

    /**
     * @param callable(): StorefrontCollections $load
     * @return StorefrontCollections
     */
    public function remember(callable $load): array
    {
        $ttl = $this->ttl();
        if ($ttl <= 0) {
            return $load();
        }
        $fingerprint = $this->fingerprint();
        $cached = $this->read($ttl, $fingerprint);
        if ($cached !== null) {
            return $cached;
        }
        $fresh = $load();
        $this->write($fingerprint, $fresh);

        return $fresh;
    }

    public function invalidate(): void
    {
        try {
            $path = $this->path();
            if (is_file($path)) {
                @unlink($path);
            }
        } catch (Throwable) {
            // A failed cache clear never blocks saving website images.
        }
    }

    /** @return StorefrontCollections|null */
    private function read(int $ttl, string $fingerprint): ?array
    {
        try {
            $path = $this->path();
            if (!is_file($path) || is_link($path)) {
                return null;
            }
            $mtime = @filemtime($path);
            if ($mtime === false || (time() - $mtime) >= $ttl) {
                return null;
            }
            $raw = @file_get_contents($path);
            if (!is_string($raw) || $raw === '') {
                return null;
            }
            $decoded = json_decode($raw, true);
            if (!is_array($decoded) || ($decoded['fingerprint'] ?? null) !== $fingerprint || !is_array($decoded['data'] ?? null)) {
                return null;
            }
            /** @var StorefrontCollections $data */
            $data = $decoded['data'];

            return $data;
        } catch (Throwable) {
            return null;
        }
    }

    /** @param StorefrontCollections $data */
    private function write(string $fingerprint, array $data): void
    {
        try {
            $dir = $this->config->runtime();
            $tmp = @tempnam($dir, 'sf-');
            if ($tmp === false) {
                return;
            }
            $json = json_encode(['fingerprint' => $fingerprint, 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
            if (@file_put_contents($tmp, $json, LOCK_EX) === false) {
                @unlink($tmp);

                return;
            }
            @chmod($tmp, 0600);
            if (!@rename($tmp, $this->path())) {
                @unlink($tmp);
            }
        } catch (Throwable) {
            // Caching is an optimization; a write failure must not break storefront responses.
        }
    }

    private function path(): string
    {
        return $this->config->runtime() . '/storefront-cache.json';
    }

    private function fingerprint(): string
    {
        return hash('sha256', implode('|', [
            $this->config->demo() ? 'demo' : 'prod',
            $this->config->value('APP_PUBLIC_ORIGIN'),
            $this->config->value('APP_BASE_PATH'),
            $this->config->value('WEBSITE_ALLOWED_IMAGE_HOSTS'),
            $this->config->value('WEBSITE_LEGACY_IMAGE_BASE_URL'),
        ]));
    }
}
