<?php

declare(strict_types=1);

use App\Core\Config;
use App\Services\Login;
use App\Models\ProductRepository;
use App\Services\ProductImage;
use App\Models\UserRepository;

it('reads certificate trust settings safely', function () {
    $config = new Config(dirname(__DIR__, 2));
    foreach (['true' => true, 'TRUE' => true, '1' => true, 'false' => false, '0' => false, 'invalid' => false] as $value => $expected) {
        $_ENV['SPTC_TEST_BOOLEAN'] = (string) $value;
        expect($config->boolean('SPTC_TEST_BOOLEAN'))->toBe($expected);
    }
    unset($_ENV['SPTC_TEST_BOOLEAN']);
});

it('validates credentials consistently for setup and login', function () {
    expect(Login::valid('admin.local', 'correct password'))->toBeTrue()
        ->and(Login::valid('ผู้ใช้งาน', 'กขค'))->toBeTrue()
        ->and(Login::valid('', 'correct password'))->toBeFalse()
        ->and(Login::valid('admin.local', ''))->toBeFalse()
        ->and(Login::valid('admin.local', str_repeat('ก', 51)))->toBeFalse()
        ->and(Login::valid('admin.local', "password\0value"))->toBeFalse();
});

it('verifies only active users and persists a password hash', function () {
    $db = testDatabase();
    $users = new UserRepository($db, true);
    $db->prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')->execute(['store.operator', password_hash('correct password', PASSWORD_DEFAULT)]);
    expect($db->query('SELECT password_hash FROM users')->fetchColumn())->not->toBe('correct password')
        ->and($users->verify('STORE.OPERATOR', 'correct password'))->toBe(['username' => 'store.operator'])
        ->and($users->verify('store.operator', 'wrong password'))->toBeNull()
        ->and($users->verify('unknown.user', 'correct password'))->toBeNull();
    $db->exec('UPDATE users SET is_active = 0');
    expect($users->verify('store.operator', 'correct password'))->toBeNull();
});

it('finds Thai names and literal wildcards, and paginates deterministically', function () {
    $db = testDatabase();
    $previousMode = $_ENV['APP_MODE'] ?? null;
    $_ENV['APP_MODE'] = 'demo';
    try {
        $products = new ProductRepository($db, new Config(dirname(__DIR__, 2)));
        $insert = $db->prepare('INSERT INTO products (code, name, barcode, category, unit, price) VALUES (?, ?, ?, ?, ?, ?)');
        for ($index = 1; $index <= 16; $index++) {
            $insert->execute([sprintf('P-%02d', $index), 'สินค้าตัวอย่าง', '885' . $index, 'ประเภท', 'ชิ้น', '15.50']);
        }
        $insert->execute(['A_%[!', 'พิเศษ', '9999', null, null, null]);
        $db->exec("INSERT INTO types (name) VALUES ('ประเภท'), ('ไม่มีสินค้า')");
        $db->exec("INSERT INTO units (name) VALUES ('ชิ้น'), ('ไม่มีสินค้า')");

        expect($products->search('สินค้าตัวอย่าง', 1)['total'])->toBe(16)
            ->and($products->search('', 1)['pageSize'])->toBe(50)
            ->and($products->search('_%[!', 1)['total'])->toBe(1)
            ->and($products->search('9999', 1)['items'][0]['code'])->toBe('A_%[!')
            ->and($products->search('', 1, '', '', 15)['items'])->toHaveCount(15)
            ->and($products->search('', 9, '', '', 15)['page'])->toBe(2)
            ->and($products->search('', 2, '', '', 15)['items'])->toHaveCount(2)
            ->and($products->search('ไม่พบ', 1)['total'])->toBe(0)
            ->and($products->types())->toContain('ประเภท', 'ไม่มีสินค้า')
            ->and($products->typeSummary())->toBe([
                'types' => ['ประเภท', 'ไม่มีสินค้า'],
                'typeCounts' => [
                    ['name' => 'ประเภท', 'count' => 16],
                    ['name' => 'ไม่มีสินค้า', 'count' => 0],
                ],
                'totalProducts' => 17,
            ])
            ->and($products->units())->toContain('ชิ้น', 'ไม่มีสินค้า')
            ->and($products->search('สินค้าตัวอย่าง', 2, 'ประเภท', '', 15)['items'])->toHaveCount(1)
            ->and($products->search('พิเศษ', 1, 'ประเภท')['total'])->toBe(0)
            ->and($products->search('', 1, 'ไม่มีสินค้า')['total'])->toBe(0)
            ->and($products->search('สินค้าตัวอย่าง', 2, 'ประเภท', 'ชิ้น', 15)['items'])->toHaveCount(1)
            ->and($products->search('', 1, '', 'ไม่มีสินค้า')['total'])->toBe(0);
    } finally {
        if ($previousMode === null) {
            unset($_ENV['APP_MODE']);
        } else {
            $_ENV['APP_MODE'] = $previousMode;
        }
    }
});

it('sorts the admin list by code, name or price across pages, keeping missing prices last', function () {
    $db = testDatabase();
    $insert = $db->prepare('INSERT INTO products (code, name, price) VALUES (?, ?, ?)');
    // Prices are text in the demo, so 100 must still sort after 20. Two products share a name and a price.
    foreach ([['A3', 'กล่อง', '100.00'], ['A1', 'ขวด', '20.00'], ['A5', 'คีม', null], ['A4', 'กล่อง', '20.00'], ['A2', 'งา', '9.50']] as $row) {
        $insert->execute($row);
    }
    $previousMode = $_ENV['APP_MODE'] ?? null;
    $_ENV['APP_MODE'] = 'demo';
    try {
        $products = new ProductRepository($db, new Config(dirname(__DIR__, 2)));
        $codes = static fn (string $sort, string $direction, int $page = 1, int $size = 50): array => array_column($products->search('', $page, '', '', $size, $sort, $direction)['items'], 'code');
        $paged = static fn (string $sort, string $direction): array => array_merge($codes($sort, $direction, 1, 2), $codes($sort, $direction, 2, 2), $codes($sort, $direction, 3, 2));

        expect(array_column($products->search('', 1)['items'], 'code'))->toBe(['A1', 'A2', 'A3', 'A4', 'A5'])
            ->and($codes('code', 'desc'))->toBe(['A5', 'A4', 'A3', 'A2', 'A1'])
            ->and($codes('name', 'asc'))->toBe(['A3', 'A4', 'A1', 'A5', 'A2'])
            ->and($codes('name', 'desc'))->toBe(['A2', 'A5', 'A1', 'A3', 'A4'])
            ->and($codes('price', 'asc'))->toBe(['A2', 'A1', 'A4', 'A3', 'A5'])
            ->and($codes('price', 'desc'))->toBe(['A3', 'A1', 'A4', 'A2', 'A5'])
            ->and($paged('price', 'asc'))->toBe($codes('price', 'asc'))
            ->and($paged('name', 'desc'))->toBe($codes('name', 'desc'));

        expect(fn () => $products->search('', 1, '', '', 50, 'price; DROP TABLE products', 'asc'))->toThrow(RuntimeException::class)
            ->and(fn () => $products->search('', 1, '', '', 50, 'code', 'sideways'))->toThrow(RuntimeException::class);
    } finally {
        if ($previousMode === null) {
            unset($_ENV['APP_MODE']);
        } else {
            $_ENV['APP_MODE'] = $previousMode;
        }
    }
});

it('updates only the price and rejects stale values', function () {
    $db = testDatabase();
    $db->exec("INSERT INTO products (code, name, price) VALUES ('P1', 'สินค้า', '15.50')");
    $previousMode = $_ENV['APP_MODE'] ?? null;
    $_ENV['APP_MODE'] = 'demo';
    try {
        $products = new ProductRepository($db, new Config(dirname(__DIR__, 2)));
        expect($products->updatePrice('1', '15.50', '19.25'))->toBeTrue()
            ->and($products->updatePrice('1', '15.50', '20.00'))->toBeFalse()
            ->and($db->query('SELECT price FROM products')->fetchColumn())->toBe('19.25')
            ->and($db->query('SELECT name FROM products')->fetchColumn())->toBe('สินค้า')
            ->and($products->updateImage('1', 'P1', 1, null, 'first.png'))->toBeTrue()
            ->and($products->updateImage('1', 'P1', 2, null, 'second.png'))->toBeTrue()
            ->and($products->updateImage('1', 'P1', 1, null, 'stale.png'))->toBeFalse()
            ->and($products->updateImage('1', 'wrong', 1, 'first.png', 'stale.png'))->toBeFalse()
            ->and($products->findImagePath('first.png'))->toBe(['code' => 'P1', 'slot' => 1])
            ->and($products->findImagePath('storage/product-images/first.png'))->toBe(['code' => 'P1', 'slot' => 1])
            ->and($products->findImagePath('second.png'))->toBe(['code' => 'P1', 'slot' => 2])
            ->and($products->findImagePath('unknown.png'))->toBeNull()
            ->and($products->imageState('1'))->toBe(['code' => 'P1', 'image1' => 'first.png', 'image2' => 'second.png']);
    } finally {
        if ($previousMode === null) unset($_ENV['APP_MODE']);
        else $_ENV['APP_MODE'] = $previousMode;
    }
});

it('reads and updates prices across customer levels 1 to 4 with conflict checks and nullable level 2-4 clearing', function () {
    $db = testDatabase();
    $db->exec("INSERT INTO products (code, name, price, price2, price3, price4) VALUES ('P1', 'สินค้า', '100.00', '90.00', NULL, '75.00')");
    $previousMode = $_ENV['APP_MODE'] ?? null;
    $_ENV['APP_MODE'] = 'demo';
    try {
        $products = new ProductRepository($db, new Config(dirname(__DIR__, 2)));
        expect($products->hasMultiLevelPrices())->toBeTrue()
            ->and($products->prices('1'))->toBe([1 => '100.00', 2 => '90.00', 3 => null, 4 => '75.00'])
            ->and($products->prices('999'))->toBeNull();

        // Update level 2 and reject stale level 2 value without touching other levels.
        expect($products->forPriceLevel(2)->updatePrice('1', '90.00', '88.50'))->toBeTrue()
            ->and($products->forPriceLevel(2)->updatePrice('1', '90.00', '85.00'))->toBeFalse();
        // Set previously null level 3, and clear level 4 back to null.
        expect($products->forPriceLevel(3)->updatePrice('1', null, '80.00'))->toBeTrue()
            ->and($products->forPriceLevel(4)->updatePrice('1', '75.00', null))->toBeTrue();

        expect($products->prices('1'))->toBe([1 => '100.00', 2 => '88.50', 3 => '80.00', 4 => null]);
    } finally {
        if ($previousMode === null) unset($_ENV['APP_MODE']);
        else $_ENV['APP_MODE'] = $previousMode;
    }
});

it('reads and updates short notes without overwriting concurrent changes or the full note', function () {
    $db = testDatabase();
    $db->exec("INSERT INTO products (code, name, note) VALUES ('P1', 'สินค้า', 'คำอธิบายเต็ม')");
    $previousMode = $_ENV['APP_MODE'] ?? null;
    $_ENV['APP_MODE'] = 'demo';
    try {
        $products = new ProductRepository($db, new Config(dirname(__DIR__, 2)));
        expect($products->note('1', true))->toBe(['note' => null])
            ->and($products->updateNote('1', null, 'ข้อความสั้น', true))->toBeTrue()
            ->and($products->updateNote('1', null, 'ข้อมูลเก่า', true))->toBeFalse()
            ->and($products->note('1', true))->toBe(['note' => 'ข้อความสั้น'])
            ->and($products->note('1'))->toBe(['note' => 'คำอธิบายเต็ม']);
    } finally {
        if ($previousMode === null) unset($_ENV['APP_MODE']);
        else $_ENV['APP_MODE'] = $previousMode;
    }
});

it('validates images and preserves the previous image when replacement is invalid', function () {
    $root = sys_get_temp_dir() . '/sptc-image-' . bin2hex(random_bytes(8));
    mkdir($root, 0700, true);
    $source = $root . '/source.png';
    $bad = $root . '/bad.png';
    $image = imagecreatetruecolor(2, 2);
    imagepng($image, $source);
    file_put_contents($bad, 'not an image');
    $previous = $_ENV['APP_MODE'] ?? null;
    $_ENV['APP_MODE'] = 'demo';
    try {
        $storage = new ProductImage(new Config($root));
        expect(ProductImage::folder('011003.'))->toBe('011003%2E')
            ->and(ProductImage::folder('011003%2E'))->toBe('011003%252E')
            ->and(ProductImage::folder('../product'))->toBe('..%2Fproduct');
        $relative = $storage->save('011003.', 1, $source, 'tile.jpg');
        $path = $storage->path('011003.', 1, $relative);
        expect($relative)->toBe('011003%2E/tile.png')
            ->and($storage->path('011003.', 1, 'storage/product-images/' . $relative))->toBe($path);
        $second = $storage->save('011003.', 2, $source, 'tile.png');
        $secondPath = $storage->path('011003.', 2, $second);
        expect($second)->toBe('011003%2E/tile-1.png');
        $third = $storage->save('011003.', 2, $source, 'TILE.webp');
        $thirdPath = $storage->path('011003.', 2, $third);
        expect($third)->toBe('011003%2E/TILE-2.png');

        $jpegSource = $root . '/photo.jpg';
        imagejpeg($image, $jpegSource);
        $jpegRelative = $storage->save('011003.', 1, $jpegSource, 'banner.jpeg');
        $jpegPath = $storage->path('011003.', 1, $jpegRelative);
        expect($jpegRelative)->toBe('011003%2E/banner.jpeg')
            ->and($storage->filenameMediaType('banner.jpeg'))->toBe('image/jpeg');

        $avifSource = $root . '/photo.avif';
        $wideImage = imagecreatetruecolor(5000, 16);
        expect(imageavif($wideImage, $avifSource))->toBeTrue();
        $avifRelative = $storage->save('011003.', 1, $avifSource, 'campaign.png');
        $avifPath = $storage->path('011003.', 1, $avifRelative);
        expect($avifRelative)->toBe('011003%2E/campaign.avif')
            ->and($storage->filenameMediaType('campaign.avif'))->toBe('image/avif')
            ->and(getimagesize($avifPath)[0])->toBe(5000)
            ->and(getimagesize($avifPath)['mime'])->toBe('image/avif')
            ->and(imagecreatefromavif($avifPath))->toBeInstanceOf(GdImage::class);

        $original = file_get_contents($path);
        expect($original)->not->toBeFalse();
        expect(fn () => $storage->save('011003.', 1, $bad, 'bad.png'))->toThrow(InvalidArgumentException::class);
        expect(fn () => $storage->path('011003.', 2, '011003%2E/../.env'))->toThrow(InvalidArgumentException::class);
        expect(file_get_contents($path))->toBe($original);
    } finally {
        if ($previous === null) unset($_ENV['APP_MODE']); else $_ENV['APP_MODE'] = $previous;
        if (isset($path) && is_file($path)) unlink($path);
        if (isset($secondPath) && is_file($secondPath)) unlink($secondPath);
        if (isset($thirdPath) && is_file($thirdPath)) unlink($thirdPath);
        if (isset($jpegPath) && is_file($jpegPath)) unlink($jpegPath);
        if (isset($avifPath) && is_file($avifPath)) unlink($avifPath);
        if (isset($avifSource) && is_file($avifSource)) unlink($avifSource);
        if (isset($jpegSource) && is_file($jpegSource)) unlink($jpegSource);
        if (is_file($root . '/var/demo/product-images/011003%2E/.upload.lock')) unlink($root . '/var/demo/product-images/011003%2E/.upload.lock');
        if (is_dir($root . '/var/demo/product-images/011003%2E')) rmdir($root . '/var/demo/product-images/011003%2E');
        if (is_dir($root . '/var/demo/product-images')) rmdir($root . '/var/demo/product-images');
        if (is_dir($root . '/var/demo')) rmdir($root . '/var/demo');
        if (is_dir($root . '/var')) rmdir($root . '/var');
        unlink($source);
        unlink($bad);
        rmdir($root);
    }
});

function testDatabase(): PDO
{
    $db = new PDO('sqlite::memory:', options: [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $db->exec(file_get_contents(dirname(__DIR__, 2) . '/database/demo.sql'));

    return $db;
}
