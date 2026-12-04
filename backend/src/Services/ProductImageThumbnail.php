<?php

declare(strict_types=1);

namespace App\Services;

use InvalidArgumentException;
use App\Core\Config;

/**
 * Generates and caches downscaled WebP thumbnails for managed product images on disk.
 * Callers must authorize access to the source image first; thumbnails never bypass database checks.
 */
final readonly class ProductImageThumbnail
{
    /** @var list<int> */
    public const ALLOWED_WIDTHS = [160, 480, 960];

    private const MAX_SIDE = 8192;
    private const MAX_PIXELS = 36_000_000;
    private const SMALL_FILE_THRESHOLD = 61_440;
    private const WEBP_QUALITY = 82;

    public function __construct(private Config $config)
    {
    }

    public static function parseWidth(mixed $raw): ?int
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        if (!is_string($raw) || preg_match('/\A\d+\z/', $raw) !== 1) {
            throw new InvalidArgumentException('Invalid thumbnail width');
        }
        $width = (int) $raw;
        if (!in_array($width, self::ALLOWED_WIDTHS, true)) {
            throw new InvalidArgumentException('Unsupported thumbnail width');
        }

        return $width;
    }

    /** @return array{path: string, mime: string} */
    public function resolve(string $sourcePath, string $sourceMime, int $maxSide): array
    {
        $fallback = ['path' => $sourcePath, 'mime' => $sourceMime];
        if (!in_array($maxSide, self::ALLOWED_WIDTHS, true)
            || !function_exists('imagecreatefromstring')
            || !function_exists('imagewebp')
            || is_link($sourcePath)
            || !is_file($sourcePath)) {
            return $fallback;
        }

        $stat = @stat($sourcePath);
        if ($stat === false) {
            return $fallback;
        }
        $mtime = (int) $stat['mtime'];
        $size = (int) $stat['size'];
        if ($size <= 0) {
            return $fallback;
        }

        $cacheDir = $this->cacheDirectory();
        $prefix = $this->cachePrefix($sourcePath);
        $target = sprintf('%s/%s-%d-%x-%x.webp', $cacheDir, $prefix, $maxSide, $mtime, $size);
        if (!is_link($target) && is_file($target)) {
            return ['path' => $target, 'mime' => 'image/webp'];
        }

        $info = @getimagesize($sourcePath);
        if ($info === false) {
            return $fallback;
        }
        $srcWidth = (int) $info[0];
        $srcHeight = (int) $info[1];
        if ($srcWidth < 1 || $srcHeight < 1 || $srcWidth > self::MAX_SIDE || $srcHeight > self::MAX_SIDE || $srcWidth * $srcHeight > self::MAX_PIXELS) {
            return $fallback;
        }

        $longest = max($srcWidth, $srcHeight);
        if ($longest <= $maxSide && $size <= self::SMALL_FILE_THRESHOLD && $sourceMime !== 'image/png') {
            return $fallback;
        }

        $bytes = @file_get_contents($sourcePath);
        if ($bytes === false) {
            return $fallback;
        }
        $source = @imagecreatefromstring($bytes);
        if ($source === false) {
            return $fallback;
        }

        $scale = $longest > $maxSide ? $maxSide / $longest : 1.0;
        $dstWidth = max(1, (int) round($srcWidth * $scale));
        $dstHeight = max(1, (int) round($srcHeight * $scale));
        $canvas = imagecreatetruecolor($dstWidth, $dstHeight);
        if ($canvas === false) {
            return $fallback;
        }

        imagealphablending($canvas, false);
        imagesavealpha($canvas, true);
        $transparent = imagecolorallocatealpha($canvas, 0, 0, 0, 127);
        if ($transparent !== false) {
            imagefilledrectangle($canvas, 0, 0, $dstWidth, $dstHeight, $transparent);
        }
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, $dstWidth, $dstHeight, $srcWidth, $srcHeight);

        $temporary = @tempnam($cacheDir, 'thumb-');
        if ($temporary === false) {
            return $fallback;
        }

        try {
            $encoded = @imagewebp($canvas, $temporary, self::WEBP_QUALITY);
            $thumbSize = $encoded ? @filesize($temporary) : false;
            if (!$encoded || $thumbSize === false || $thumbSize === 0) {
                return $fallback;
            }
            if ($longest <= $maxSide && $thumbSize >= $size) {
                return $fallback;
            }

            $this->removeMatching(sprintf('%s/%s-%d-*.webp', $cacheDir, $prefix, $maxSide), $target);
            if (!@rename($temporary, $target)) {
                if (!is_link($target) && is_file($target)) {
                    return ['path' => $target, 'mime' => 'image/webp'];
                }
                if (!@copy($temporary, $target)) {
                    return $fallback;
                }
            }

            return ['path' => $target, 'mime' => 'image/webp'];
        } finally {
            if (is_file($temporary)) {
                @unlink($temporary);
            }
        }
    }

    public function purge(string $sourcePath): void
    {
        $cacheDir = $this->config->runtime() . '/product-thumbs';
        if (!is_dir($cacheDir)) {
            return;
        }
        $this->removeMatching(sprintf('%s/%s-*.webp', $cacheDir, $this->cachePrefix($sourcePath)));
    }

    private function cacheDirectory(): string
    {
        $directory = $this->config->runtime() . '/product-thumbs';
        if (!is_dir($directory) && !@mkdir($directory, 0700, true) && !is_dir($directory)) {
            throw new \RuntimeException('Unable to create thumbnail cache directory');
        }

        return $directory;
    }

    private function cachePrefix(string $sourcePath): string
    {
        $normalized = str_replace('\\', '/', $sourcePath);
        $real = realpath($sourcePath);

        return hash('sha256', $real !== false ? str_replace('\\', '/', $real) : $normalized);
    }

    private function removeMatching(string $pattern, ?string $keep = null): void
    {
        $matches = @glob($pattern);
        if (!is_array($matches)) {
            return;
        }
        foreach ($matches as $candidate) {
            if ($keep !== null && $candidate === $keep) {
                continue;
            }
            if (!is_link($candidate) && is_file($candidate)) {
                @unlink($candidate);
            }
        }
    }
}
