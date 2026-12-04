<?php

declare(strict_types=1);

use App\Controllers\Customer\StorefrontController;
use App\Core\Config;
use App\Services\PublicImageResponse;
use App\Services\StorefrontCache;

it('caches storefront collections until invalidated, disabled, or settings change', function () {
    $root = sys_get_temp_dir() . '/sptc-sf-cache-' . bin2hex(random_bytes(8));
    mkdir($root, 0700, true);
    $saved = [
        'APP_MODE' => $_ENV['APP_MODE'] ?? null,
        'STOREFRONT_CACHE_TTL' => $_ENV['STOREFRONT_CACHE_TTL'] ?? null,
        'APP_PUBLIC_ORIGIN' => $_ENV['APP_PUBLIC_ORIGIN'] ?? null,
    ];
    try {
        $_ENV['APP_MODE'] = 'demo';
        $_ENV['STOREFRONT_CACHE_TTL'] = '30';
        $_ENV['APP_PUBLIC_ORIGIN'] = 'https://api.example.com';
        $config = new Config($root);
        $cache = new StorefrontCache($config);

        $calls = 0;
        $loader = static function () use (&$calls): array {
            $calls++;

            return [
                'carousel' => [['id' => (string) $calls, 'title' => 'สไลด์', 'position' => 1, 'imageUrl' => 'https://api.example.com/website-images/carousel/a.png', 'linkUrl' => null]],
                'promoBanner' => [],
                'promoSale' => [],
                'promoLevels' => ['2' => [['id' => '9', 'title' => 'ส่ง', 'position' => 1, 'imageUrl' => 'https://api.example.com/website-images/promotion-level/b.png', 'linkUrl' => null]]],
            ];
        };

        $first = $cache->remember($loader);
        $second = $cache->remember($loader);
        expect($calls)->toBe(1)
            ->and($second)->toBe($first);

        // Admin image mutation invalidates immediately.
        $cache->invalidate();
        $third = $cache->remember($loader);
        expect($calls)->toBe(2)
            ->and($third['carousel'][0]['id'])->toBe('2');

        // Origin change invalidates via fingerprint.
        $_ENV['APP_PUBLIC_ORIGIN'] = 'https://cdn.example.com';
        $fourth = $cache->remember($loader);
        expect($calls)->toBe(3)
            ->and($fourth['carousel'][0]['id'])->toBe('3');

        // TTL=0 bypasses cache completely.
        $_ENV['STOREFRONT_CACHE_TTL'] = '0';
        expect($cache->ttl())->toBe(0);
        $cache->remember($loader);
        $cache->remember($loader);
        expect($calls)->toBe(5);
    } finally {
        foreach ($saved as $key => $value) {
            if ($value === null) {
                unset($_ENV[$key]);
            } else {
                $_ENV[$key] = $value;
            }
        }
        $cacheFile = $root . '/var/demo/storefront-cache.json';
        if (is_file($cacheFile)) {
            @unlink($cacheFile);
        }
        @rmdir($root . '/var/demo');
        @rmdir($root . '/var');
        @rmdir($root);
    }
});

it('builds a deterministic storefront ETag compatible with weak If-None-Match matching', function () {
    $etagA = StorefrontController::etag('{"carousel":[]}');
    $etagB = StorefrontController::etag('{"carousel":[{"id":"1"}]}');

    expect($etagA)->toMatch('/^"[a-f0-9]{64}"$/')
        ->and($etagA)->not->toBe($etagB)
        ->and(PublicImageResponse::matches($etagA, $etagA))->toBeTrue()
        ->and(PublicImageResponse::matches('W/' . $etagA, $etagA))->toBeTrue()
        ->and(PublicImageResponse::matches($etagB, $etagA))->toBeFalse();
});
