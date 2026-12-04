<?php

declare(strict_types=1);

use App\Core\Config;
use App\Models\WebsiteImageRepository;
use App\Services\ProductImage;
use App\Services\WebsiteImageCleanup;
use App\Services\WebsiteImageUrl;

it('removes a stored website image only when no row of any menu uses it', function () {
    $root = sys_get_temp_dir() . '/sptc-web-cleanup-' . bin2hex(random_bytes(8));
    $storage = $root . '/var/demo/website-images';
    foreach (['carousel', 'promo-sale', 'promotion-level'] as $folder) mkdir($storage . '/' . $folder, 0700, true);
    $envKeys = ['APP_MODE', 'APP_HTTPS', 'APP_PUBLIC_ORIGIN', 'APP_BASE_PATH'];
    $previous = [];
    foreach ($envKeys as $key) $previous[$key] = $_ENV[$key] ?? null;

    try {
        $_ENV['APP_MODE'] = 'demo';
        $_ENV['APP_HTTPS'] = 'false';
        $_ENV['APP_PUBLIC_ORIGIN'] = 'http://shop.localhost';
        $_ENV['APP_BASE_PATH'] = '';
        $config = new Config($root);
        $images = new ProductImage($config, 'website-images');
        $urls = new WebsiteImageUrl($config, $images);
        $db = new PDO('sqlite::memory:', options: [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
        $db->exec((string) file_get_contents(dirname(__DIR__, 2) . '/database/demo.sql'));
        $cleanup = new WebsiteImageCleanup($db, true, $images, $urls);
        $file = static function (string $collection, string $name) use ($storage): string {
            $path = $storage . '/' . $collection . '/' . $name;
            file_put_contents($path, 'image');
            return $path;
        };

        // Nothing refers to the file any more.
        $unused = $file('carousel', 'โปร 1.png');
        $cleanup->removeIfUnused('carousel', (string) $urls->managedPublicUrl('carousel', 'โปร 1.png'));
        expect(is_file($unused))->toBeFalse();

        // Every address form kept by another row, hidden rows and other menus included, keeps the file.
        $kept = $file('carousel', 'โปร 2.png');
        $address = (string) $urls->managedPublicUrl('carousel', 'โปร 2.png');
        $references = [
            $address,
            strtoupper(substr($address, 0, 4)) . substr($address, 4),
            'website-images/carousel/โปร 2.png',
            'http://old.example.com/website-images/carousel/' . rawurlencode('โปร 2.png') . '?v=1',
            (string) $urls->legacyQueryPublicUrl('carousel', 'โปร 2.png'),
        ];
        $sale = WebsiteImageRepository::for($db, true, 'promo-sale');
        foreach ($references as $reference) {
            $sale->add('ใช้ภาพเดียวกัน', 0, $reference);
            $cleanup->removeIfUnused('carousel', $address);
            expect(is_file($kept))->toBeTrue();
            $db->exec('DELETE FROM Web_Promo_Sale');
        }

        // A similar name or the same name in another menu's folder does not keep it.
        $sale->add('ชื่อคล้าย', 1, 'http://shop.localhost/website-images/promo-sale/' . rawurlencode('โปร 2.png'));
        $sale->add('ชื่อคล้าย', 1, $address . '.jpg');
        $cleanup->removeIfUnused('carousel', $address);
        expect(is_file($kept))->toBeFalse();

        // A file-name row of the earlier promotion system uses the file in its own folder.
        $bare = $file('promotion-level', 'level.png');
        $levelAddress = (string) $urls->managedPublicUrl('promotion-level', 'level.png');
        WebsiteImageRepository::for($db, true, 'promotion-level')->add('', 0, 'level.png', null, ['code' => '2', 'name' => 'ขายส่ง 1']);
        $cleanup->removeIfUnused('promotion-level', $levelAddress);
        expect(is_file($bare))->toBeTrue();
        $db->exec('DELETE FROM Web_Promotion_Level');
        $cleanup->removeIfUnused('promotion-level', 'level.png');
        expect(is_file($bare))->toBeFalse();

        // External links and another menu's address never remove a local file.
        $local = $file('promo-sale', 'same.png');
        $cleanup->removeIfUnused('promo-sale', 'https://cdn.example.com/same.png');
        $cleanup->removeIfUnused('promo-sale', (string) $urls->managedPublicUrl('carousel', 'same.png'));
        expect(is_file($local))->toBeTrue();

        // When the check cannot finish, the file stays and the saved change is not turned into an error.
        $db->exec('DROP TABLE Web_Promo_Sale');
        $log = (string) ini_set('error_log', $root . '/error.log');
        try {
            $cleanup->removeIfUnused('promo-sale', (string) $urls->managedPublicUrl('promo-sale', 'same.png'));
        } finally {
            ini_set('error_log', $log);
        }
        expect(is_file($local))->toBeTrue();
    } finally {
        foreach ($previous as $key => $value) {
            if ($value === null) unset($_ENV[$key]);
            else $_ENV[$key] = $value;
        }
        $entries = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($entries as $entry) $entry->isDir() ? rmdir($entry->getPathname()) : unlink($entry->getPathname());
        rmdir($root);
    }
});
