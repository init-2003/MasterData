<?php

declare(strict_types=1);

use App\Core\Config;
use App\Services\CompanyInfo;

// Reads the shop details from a .env of its own in a folder of its own, so that the .env of the project does not
// reach the test, and puts the settings back as they were.
function withCompany(array $values, callable $check): void
{
    $keys = ['COMPANY_NAME', 'COMPANY_ADDRESS', 'COMPANY_TAX_ID', 'COMPANY_PHONE'];
    $before = [];
    foreach ($keys as $key) {
        $before[$key] = [$_ENV[$key] ?? null, $_SERVER[$key] ?? null, getenv($key, true)];
        unset($_ENV[$key], $_SERVER[$key]);
        putenv($key);
    }
    $folder = sys_get_temp_dir() . '/company-info-' . bin2hex(random_bytes(4));
    mkdir($folder);
    file_put_contents($folder . '/.env', implode("\n", array_map(static fn ($key, $value) => $key . "='" . $value . "'", array_keys($values), $values)) . "\n");
    try {
        $check(new Config($folder));
    } finally {
        unlink($folder . '/.env');
        rmdir($folder);
        foreach ($keys as $key) {
            unset($_ENV[$key], $_SERVER[$key]);
            putenv($key);
            [$env, $server, $process] = $before[$key];
            if ($env !== null) $_ENV[$key] = $env;
            if ($server !== null) $_SERVER[$key] = $server;
            if ($process !== false) putenv($key . '=' . $process);
        }
    }
}

it('gives the shop details that are set, trimmed and cut to their size', function () {
    withCompany(['COMPANY_NAME' => '  Example Co.  ', 'COMPANY_PHONE' => '000-0000'], function (Config $config) {
        expect(CompanyInfo::read($config))->toBe(['name' => 'Example Co.', 'address' => '', 'taxId' => '', 'phone' => '000-0000']);
    });
    withCompany(['COMPANY_ADDRESS' => str_repeat('a', 600)], function (Config $config) {
        expect(strlen(CompanyInfo::read($config)['address']))->toBe(500);
    });
});

it('gives nothing when no detail of the shop is set', function () {
    withCompany([], function (Config $config) {
        expect(CompanyInfo::read($config))->toBeNull();
    });
});
