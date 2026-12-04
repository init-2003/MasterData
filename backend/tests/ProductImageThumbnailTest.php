<?php

declare(strict_types=1);

use App\Core\Config;
use App\Services\ProductImageThumbnail;

it('validates allowed thumbnail widths and rejects arbitrary values', function () {
    expect(ProductImageThumbnail::parseWidth(null))->toBeNull()
        ->and(ProductImageThumbnail::parseWidth(''))->toBeNull()
        ->and(ProductImageThumbnail::parseWidth('160'))->toBe(160)
        ->and(ProductImageThumbnail::parseWidth('480'))->toBe(480)
        ->and(ProductImageThumbnail::parseWidth('960'))->toBe(960);

    expect(fn () => ProductImageThumbnail::parseWidth('250'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => ProductImageThumbnail::parseWidth('abc'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => ProductImageThumbnail::parseWidth('0'))->toThrow(InvalidArgumentException::class);
});

it('generates, caches, refreshes, and purges downscaled WebP thumbnails', function () {
    if (!function_exists('imagecreatetruecolor') || !function_exists('imagewebp')) {
        $this->markTestSkipped('GD WebP support is required.');
    }

    $root = sys_get_temp_dir() . '/sptc-thumb-test-' . bin2hex(random_bytes(8));
    mkdir($root, 0700, true);
    $previousMode = $_ENV['APP_MODE'] ?? null;
    $_ENV['APP_MODE'] = 'demo';

    try {
        $source = $root . '/large.png';
        $img = imagecreatetruecolor(1200, 900);
        expect($img)->not->toBeFalse();
        imagefill($img, 0, 0, imagecolorallocate($img, 30, 120, 200));
        imagepng($img, $source);

        $thumbs = new ProductImageThumbnail(new Config($root));
        $first = $thumbs->resolve($source, 'image/png', 480);

        expect($first['mime'])->toBe('image/webp')
            ->and($first['path'])->not->toBe($source)
            ->and(is_file($first['path']))->toBeTrue();

        $size = getimagesize($first['path']);
        expect($size)->not->toBeFalse()
            ->and($size[0])->toBe(480)
            ->and($size[1])->toBe(360);

        // Second call returns the exact cached file.
        $second = $thumbs->resolve($source, 'image/png', 480);
        expect($second['path'])->toBe($first['path']);

        // Updating the source invalidates the old cache and generates a new file.
        touch($source, time() + 10);
        $refreshed = $thumbs->resolve($source, 'image/png', 480);
        expect($refreshed['path'])->not->toBe($first['path'])
            ->and(is_file($first['path']))->toBeFalse()
            ->and(is_file($refreshed['path']))->toBeTrue();

        // Purging removes all cached thumbnails for the source image.
        $thumbs->purge($source);
        expect(is_file($refreshed['path']))->toBeFalse();
    } finally {
        if ($previousMode === null) unset($_ENV['APP_MODE']);
        else $_ENV['APP_MODE'] = $previousMode;
        $iterator = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST,
        );
        foreach ($iterator as $file) {
            if ($file->isDir()) @rmdir($file->getPathname());
            else @unlink($file->getPathname());
        }
        @rmdir($root);
    }
});
