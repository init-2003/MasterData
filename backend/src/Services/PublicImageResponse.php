<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Api;

/**
 * Sends a public image that browsers may keep but must check again before every use.
 * A long cache lifetime is not safe: a deleted file name can be used again for a different image.
 * Call this only after the database has confirmed that the image is still public.
 */
final class PublicImageResponse
{
    public static function send(string $path, string $mime, string $notFoundError): never
    {
        $file = is_link($path) ? false : @fopen($path, 'rb');
        $stat = $file === false ? false : fstat($file);
        // Errors keep the Cache-Control: no-store set by the API entry point.
        if ($file === false || $stat === false) Api::fail(404, $notFoundError);
        $etag = self::etag($stat['mtime'], $stat['size']);
        header('Cache-Control: public, no-cache');
        header('ETag: ' . $etag);
        $condition = $_SERVER['HTTP_IF_NONE_MATCH'] ?? null;
        if (is_string($condition) && self::matches($condition, $etag)) {
            fclose($file);
            header_remove('Content-Type');
            http_response_code(304);
            exit;
        }
        header('Content-Type: ' . $mime);
        header('Content-Disposition: inline');
        header('Content-Length: ' . (string) $stat['size']);
        fpassthru($file);
        fclose($file);
        exit;
    }

    public static function etag(int $modifiedAt, int $size): string
    {
        return sprintf('"%x-%x"', $modifiedAt, $size);
    }

    /** Weak comparison of an If-None-Match header, as web servers may add W/ when they compress. */
    public static function matches(string $ifNoneMatch, string $etag): bool
    {
        foreach (explode(',', $ifNoneMatch) as $candidate) {
            $candidate = trim($candidate);
            if ($candidate === '*') return true;
            if (str_starts_with($candidate, 'W/')) $candidate = substr($candidate, 2);
            if ($candidate === $etag) return true;
        }
        return false;
    }
}
