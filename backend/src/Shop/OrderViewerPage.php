<?php

declare(strict_types=1);

namespace App\Shop;

use App\Core\Api;
use App\Core\Config;

/** Serves the compiled customer document on the API origin, after the document has been authorized. */
final readonly class OrderViewerPage
{
    public function __construct(private Config $config)
    {
    }

    /** @param array<string, mixed> $document */
    public function show(array $document): never
    {
        $template = @file_get_contents($this->config->root . '/public/customer/index.html');
        $mount = '<div id="root">';
        if ($template === false || !str_contains($template, $mount)) {
            Api::fail(503, 'service_unavailable');
        }
        $data = htmlspecialchars(
            json_encode($document, JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR),
            ENT_QUOTES | ENT_SUBSTITUTE,
            'UTF-8',
        );
        header('Content-Type: text/html; charset=utf-8');
        header('X-Frame-Options: DENY');
        echo str_replace(
            [$mount, 'name="referrer" content="same-origin"'],
            ['<div id="root" data-purchase-order="' . $data . '">', 'name="referrer" content="no-referrer"'],
            $template,
        );
        exit;
    }

    public function asset(string $name, string $extension): never
    {
        $path = $this->config->root . '/public/customer/assets/' . $name;
        if (!is_file($path) || !is_readable($path)) {
            Api::fail(404, 'not_found');
        }
        $type = match ($extension) {
            'js' => 'text/javascript',
            'css' => 'text/css',
            'jpg' => 'image/jpeg',
            'png' => 'image/png',
            'svg' => 'image/svg+xml',
            'woff2' => 'font/woff2',
            default => Api::fail(404, 'not_found'),
        };
        header('Content-Type: ' . $type);
        if ($extension === 'woff2') {
            header('Cache-Control: public, max-age=31536000, immutable');
        }
        readfile($path);
        exit;
    }
}
