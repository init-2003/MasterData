<?php

declare(strict_types=1);

namespace App\Shop;

use App\Core\Config;
use DateTimeImmutable;
use RuntimeException;
use Symfony\Component\Cache\Adapter\FilesystemAdapter;

/** One revocable, read-only link per customer order. Keep only a hash of its random verifier. */
final readonly class OrderShare
{
    public const TTL = 86400;

    private FilesystemAdapter $cache;

    public function __construct(Config $config)
    {
        $this->cache = new FilesystemAdapter('purchase-order-links', self::TTL, $config->runtime());
    }

    /** @return array{user: string, code: string, expiresAt: int} */
    public function create(string $branch, string $owner, string $id, string $user): array
    {
        $key = self::key($branch, $owner, $id);
        $secret = bin2hex(random_bytes(32));
        $expiresAt = time() + self::TTL;
        $item = $this->cache->getItem($key);
        $item->set(['branch' => $branch, 'owner' => $owner, 'id' => $id, 'user' => $user, 'hash' => hash('sha256', $secret)])
            ->expiresAt(new DateTimeImmutable('@' . $expiresAt));
        if (!$this->cache->save($item)) {
            throw new RuntimeException('Unable to save order link');
        }

        return ['user' => $user, 'code' => $key . $secret, 'expiresAt' => $expiresAt];
    }

    public function revoke(string $branch, string $owner, string $id): void
    {
        if (!$this->cache->deleteItem(self::key($branch, $owner, $id))) {
            throw new RuntimeException('Unable to revoke order link');
        }
    }

    public function owner(string $branch, string $id, string $user, #[\SensitiveParameter] string $code): ?string
    {
        if (preg_match('/\A[0-9a-f]{128}\z/', $code) !== 1) {
            return null;
        }
        $key = substr($code, 0, 64);
        $entry = $this->cache->getItem($key)->get();
        if (!is_array($entry) || !is_string($entry['owner'] ?? null) || ($entry['id'] ?? null) !== $id
            || ($entry['user'] ?? null) !== $user || !is_string($entry['hash'] ?? null)
            || !hash_equals($entry['hash'], hash('sha256', substr($code, 64)))) {
            return null;
        }

        // Links issued before branch metadata was stored used a branch-bound cache key.
        $sameBranch = isset($entry['branch']) ? $entry['branch'] === $branch : hash_equals(self::key($branch, $entry['owner'], $id), $key);

        return $sameBranch ? $entry['owner'] : null;
    }

    private static function key(string $branch, string $owner, string $id): string
    {
        return hash('sha256', json_encode([$branch, $owner, $id], JSON_THROW_ON_ERROR));
    }
}
