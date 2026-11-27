<?php

declare(strict_types=1);

use Sptc\MasterData\Services\PublicImageResponse;

it('builds a quoted ETag from the file time and size', function () {
    expect(PublicImageResponse::etag(255, 16))->toBe('"ff-10"');
});

it('matches an If-None-Match header against the current ETag', function (string $header, bool $matches) {
    expect(PublicImageResponse::matches($header, '"ff-10"'))->toBe($matches);
})->with([
    'same value' => ['"ff-10"', true],
    'weak value' => ['W/"ff-10"', true],
    'value in a list' => ['"aa-1", W/"ff-10"', true],
    'wildcard' => ['*', true],
    'other value' => ['"ff-11"', false],
    'unquoted value' => ['ff-10', false],
    'empty header' => ['', false],
]);

it('changes the ETag when a different image reuses a file name', function () {
    $path = (string) tempnam(sys_get_temp_dir(), 'etag-');
    $read = static function () use ($path): string {
        clearstatcache(true, $path);
        return PublicImageResponse::etag((int) filemtime($path), (int) filesize($path));
    };
    try {
        file_put_contents($path, 'first');
        touch($path, 1_700_000_000);
        $first = $read();

        // Same size, saved later.
        file_put_contents($path, 'other');
        touch($path, 1_700_000_001);
        $later = $read();

        // Same time, different size.
        file_put_contents($path, 'longer image');
        touch($path, 1_700_000_000);

        expect($later)->not->toBe($first)
            ->and($read())->not->toBe($first);
    } finally {
        unlink($path);
    }
});
