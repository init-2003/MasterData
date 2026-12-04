<?php

declare(strict_types=1);

use App\Core\Config;
use App\Models\CustomerAccountRepository;
use App\Models\ProductRepository;
use App\Services\CustomerAccounts;
use App\Shop\CartRepository;
use App\Shop\OrderRepository;
use App\Shop\OrderStatus;
use App\Shop\ShopClock;
use App\Shop\ShopException;
use App\Shop\ShopInput;

/** An in-memory demo shop with two customers and three products; the third has no price. */
function testShop(): array
{
    $_ENV['APP_MODE'] = 'demo';
    $db = new PDO('sqlite::memory:', options: [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $db->exec((string) file_get_contents(dirname(__DIR__, 2) . '/database/demo.sql'));
    $db->exec("INSERT INTO products (id, code, name, category, unit, price) VALUES
        (1, 'P-1', 'ค้อน', 'เครื่องมือ', 'ด้าม', '120.50'), (2, 'P-2', 'ตะปู', 'วัสดุ', 'กล่อง', '35.25'), (3, 'P-3', 'ยังไม่ตั้งราคา', null, null, null)");
    $db->exec("INSERT INTO Customer (Customer_Id, Customer_Name, Customer_Contact, Customer_Tel, Customer_Address, Cus_User, Cus_SPass) VALUES
        ('C-1', 'ร้านหนึ่ง', 'คุณหนึ่ง', '0000000001', 'ที่อยู่หนึ่ง', 'shop.one', 'Secret-One'),
        ('C-2', 'ร้านสอง', null, null, null, 'C-2', 'Secret-Two'),
        ('C-3', 'ไม่มีรหัสผ่าน', null, null, null, 'C-3', null)");
    $db->exec("INSERT INTO PBM_CTRL (Branch_ID, PB_RUN_CD, PB_RUN_NO) VALUES ('001', 'ORD', 1)");
    $products = new ProductRepository($db, new Config(dirname(__DIR__, 2)));
    $cart = new CartRepository($db, $products, true, '001');

    return [$db, $cart, new OrderRepository($db, $products, $cart, true, '001')];
}

/** @return array{paymentMethod: 'M'|'T', name: string, tel: string, address: string, zip: string, email: string, remark: string} */
function testDelivery(string $payment = 'M'): array
{
    return ['paymentMethod' => $payment === 'M' ? 'M' : 'T', 'name' => 'ผู้รับ', 'tel' => '0000000009', 'address' => 'ที่อยู่จัดส่ง', 'zip' => '10000', 'email' => '', 'remark' => 'ฝากไว้หน้าร้าน'];
}

function shopError(callable $work): string
{
    try {
        $work();
    } catch (ShopException $error) {
        return $error->getMessage();
    }

    return '';
}

// Another test may have made a Config read the project's own .env, which leaves its values in the
// process. These switches are what this file sets itself, so it starts and ends without them.
function clearShopSwitches(): void
{
    foreach (['APP_MODE', 'CUSTOMER_ACCOUNTS', 'CUSTOMER_PROFILE_EDIT'] as $name) {
        unset($_ENV[$name], $_SERVER[$name]);
        putenv($name);
    }
}

beforeEach(function () { clearShopSwitches(); });
afterEach(function () { clearShopSwitches(); });

it('keeps customer accounts off outside demo mode until they are turned on', function () {
    $root = sys_get_temp_dir() . '/sptc-accounts-' . bin2hex(random_bytes(8));
    mkdir($root, 0700, true);
    try {
        $config = new Config($root);
        $_ENV['APP_MODE'] = 'production';
        expect(CustomerAccounts::enabled($config))->toBeFalse();
        $_ENV['CUSTOMER_ACCOUNTS'] = 'true';
        expect(CustomerAccounts::enabled($config))->toBeTrue()
            // Changing customer details needs its own switch.
            ->and(CustomerAccounts::profileEdit($config))->toBeFalse();
        $_ENV['CUSTOMER_PROFILE_EDIT'] = 'true';
        expect(CustomerAccounts::profileEdit($config))->toBeTrue();
        $_ENV['CUSTOMER_ACCOUNTS'] = 'false';
        expect(CustomerAccounts::profileEdit($config))->toBeFalse();
        unset($_ENV['CUSTOMER_PROFILE_EDIT']);
        $_ENV['APP_MODE'] = 'demo';
        unset($_ENV['CUSTOMER_ACCOUNTS']);
        expect(CustomerAccounts::enabled($config))->toBeTrue();
    } finally {
        rmdir($root);
    }
});

it('signs a customer in by user name or customer code with the exact password', function () {
    [$db] = testShop();
    $accounts = new CustomerAccountRepository($db, true);
    $one = ['id' => 'C-1', 'name' => 'ร้านหนึ่ง'];
    expect($accounts->verify('shop.one', 'Secret-One'))->toBe($one)
        ->and($accounts->verify('C-1', 'Secret-One'))->toBe($one)
        ->and($accounts->verify('shop.one', 'secret-one'))->toBeNull()
        ->and($accounts->verify('shop.one', 'Secret-Two'))->toBeNull()
        ->and($accounts->verify('C-3', ' '))->toBeNull()
        ->and($accounts->verify('0000000001', 'Secret-One'))->toBeNull()
        ->and($accounts->verify("' OR 1=1 --", 'Secret-One'))->toBeNull()
        ->and($accounts->profile('C-1'))->toBe(['name' => 'คุณหนึ่ง', 'tel' => '0000000001', 'address' => 'ที่อยู่หนึ่ง', 'zip' => '', 'email' => ''])
        ->and($accounts->profile('C-2')['name'])->toBe('ร้านสอง');
});

it('saves only the delivery details, and only while they are unchanged', function () {
    [$db] = testShop();
    $accounts = new CustomerAccountRepository($db, true);
    $before = $accounts->details('C-1');
    $changes = ['name' => 'ผู้รับใหม่', 'tel' => '0000000002', 'address' => 'ที่อยู่ใหม่', 'zip' => '20000'];

    expect($before)->toMatchArray(['customerId' => 'C-1', 'businessName' => 'ร้านหนึ่ง', 'contact' => 'คุณหนึ่ง'])
        ->and($accounts->updateDelivery('C-1', str_repeat('0', 64), $changes))->toBeFalse()
        ->and($accounts->updateDelivery('C-1', $before['revision'], $changes))->toBeTrue()
        // The old revision no longer matches.
        ->and($accounts->updateDelivery('C-1', $before['revision'], $changes))->toBeFalse()
        ->and($accounts->profile('C-1'))->toMatchArray(['name' => 'ผู้รับใหม่', 'tel' => '0000000002', 'address' => 'ที่อยู่ใหม่', 'zip' => '20000'])
        ->and($accounts->details('C-1')['businessName'])->toBe('ร้านหนึ่ง')
        ->and($accounts->profile('C-2')['address'])->toBe('');
    // A customer with no saved details yet can add them.
    expect($accounts->updateDelivery('C-2', $accounts->details('C-2')['revision'], $changes))->toBeTrue();

    $input = ['revision' => $before['revision'], ...$changes, 'address' => "บรรทัดหนึ่ง\r\n บรรทัดสอง"];
    expect(ShopInput::address($input)['changes']['address'])->toBe('บรรทัดหนึ่ง บรรทัดสอง');
    foreach (['revision' => 'x', 'name' => str_repeat('ก', 201), 'tel' => ' ', 'address' => '', 'zip' => '123456'] as $key => $bad) {
        expect(ShopInput::address([...$input, $key => $bad]))->toBeNull();
    }
});

it('saves the whole cart with prices from the product table and keeps lines it does not know', function () {
    [$db, $cart] = testShop();
    // A line another program saved, for a product this shop does not have.
    $db->exec("INSERT INTO Fnt_Detail_online (Branch_Id, Fn_Doc_No, Customer_Id, Trade_Id, Qty) VALUES ('001', 'ORDautorun', 'C-1', 'OTHER-APP', 4)");

    $cart->replace('C-1', ['1' => 2, '2' => 5]);
    $cart->replace('C-2', ['2' => 1]);
    $cart->replace('C-1', ['2' => 3]);

    $rows = $db->query("SELECT Customer_Id, Trade_Id, Qty, Sale_Price, Trade_Name FROM Fnt_Detail_online ORDER BY ID_NO")->fetchAll();
    expect(array_map(static fn (array $row): array => [$row['Customer_Id'], $row['Trade_Id'], (int) $row['Qty']], $rows))
        ->toBe([['C-1', 'OTHER-APP', 4], ['C-2', '2', 1], ['C-1', '2', 3]])
        ->and($rows[2]['Sale_Price'])->toBe('35.25')
        ->and($rows[2]['Trade_Name'])->toBe('ตะปู');

    $cart->replace('C-1', []);
    expect(array_keys($cart->lines('C-1')))->toBe(['OTHER-APP']);
});

it('rejects a stale cart revision so two tabs cannot silently overwrite each other', function () {
    [$db, $cart] = testShop();
    $products = new ProductRepository($db, new Config(dirname(__DIR__, 2)));
    $revisionOf = static function (string $customerId) use ($cart, $products): string {
        $lines = $cart->lines($customerId);

        return CartRepository::revision($lines, $products->cartProducts(array_map('strval', array_keys($lines))));
    };

    $emptyRev = $revisionOf('C-1');
    // Unknown external lines do not change the shop's cart revision.
    $db->exec("INSERT INTO Fnt_Detail_online (Branch_Id, Fn_Doc_No, Customer_Id, Trade_Id, Qty) VALUES ('001', 'ORDautorun', 'C-1', 'OTHER-APP', 3)");
    expect($revisionOf('C-1'))->toBe($emptyRev);

    // Tab A saves with the empty revision.
    $cart->replace('C-1', ['1' => 1], $emptyRev);
    $afterA = $revisionOf('C-1');
    expect($afterA)->not->toBe($emptyRev);

    // Tab B still holds the empty revision and tries to save product 2: refused, Tab A's cart is preserved.
    expect(shopError(fn () => $cart->replace('C-1', ['2' => 1], $emptyRev)))->toBe('cart_changed')
        ->and($cart->lines('C-1')[1]['qty'])->toBe(1)
        ->and(isset($cart->lines('C-1')[2]))->toBeFalse();

    // Tab B reloads the latest revision and saves both items cleanly.
    $cart->replace('C-1', ['1' => 1, '2' => 2], $afterA);
    expect($cart->lines('C-1')[2]['qty'])->toBe(2);

    // ShopInput::cartSave accepts an optional 64-hex expectedRevision and rejects malformed ones.
    $line = ['id' => '1', 'qty' => 1];
    expect(ShopInput::cartSave(['items' => [$line]]))->toBe(['items' => ['1' => 1], 'expectedRevision' => null])
        ->and(ShopInput::cartSave(['items' => [$line], 'expectedRevision' => $afterA]))->toBe(['items' => ['1' => 1], 'expectedRevision' => $afterA])
        ->and(ShopInput::cartSave(['items' => [$line], 'expectedRevision' => 'not-a-hash']))->toBeNull();
});

it('gives the cart each product\'s brand and type', function () {
    [$db] = testShop();
    $db->exec("UPDATE products SET brand = 'ตราตัวอย่าง' WHERE id = 1");
    $products = (new ProductRepository($db, new Config(dirname(__DIR__, 2))))->cartProducts(['1', '3']);
    expect($products[1])->toMatchArray(['brand' => 'ตราตัวอย่าง', 'category' => 'เครื่องมือ'])
        ->and($products[3]['brand'])->toBeNull();
});

it('rejects unknown and unpriced products and leaves the cart as it was', function () {
    [, $cart] = testShop();
    $cart->replace('C-1', ['1' => 1]);
    expect(shopError(fn () => $cart->replace('C-1', ['1' => 2, '999' => 1])))->toBe('product_unavailable')
        ->and(shopError(fn () => $cart->replace('C-1', ['3' => 1])))->toBe('product_unavailable')
        ->and($cart->lines('C-1')[1]['qty'])->toBe(1);
});

it('turns the cart into one order with its delivery details', function () {
    [$db, $cart, $orders] = testShop();
    $cart->replace('C-1', ['1' => 2, '2' => 3]);
    $expected = [1 => ['qty' => 2, 'price' => '120.5'], 2 => ['qty' => 3, 'price' => '35.25']];

    $placed = $orders->place('C-1', $expected, testDelivery('M'));

    $number = 'ORD' . ShopClock::thaiYear() . '000001';
    expect($placed)->toBe(['id' => $number, 'total' => '346.75'])
        ->and($cart->lines('C-1'))->toBe([])
        // The same request again finds an empty cart.
        ->and(shopError(fn () => $orders->place('C-1', $expected, testDelivery('M'))))->toBe('cart_changed')
        ->and((int) $db->query('SELECT COUNT(*) FROM Fnt_Header_online')->fetchColumn())->toBe(1)
        ->and((int) $db->query('SELECT PB_RUN_NO FROM PBM_CTRL')->fetchColumn())->toBe(2);

    $order = $orders->find('C-1', $number);
    expect($order['statusName'])->toBe('กำลังดำเนินการ')
        ->and($order['status'])->toBe('0')
        ->and($order['total'])->toBe('346.75')
        ->and(array_column($order['items'], 'total'))->toBe(['241.00', '105.75'])
        ->and($order['delivery']['address'])->toBe('ที่อยู่จัดส่ง')
        ->and($order['remark'])->toBe('ฝากไว้หน้าร้าน');
});

it('refuses an order when the cart or a price no longer matches what the customer saw', function () {
    [$db, $cart, $orders] = testShop();
    $cart->replace('C-1', ['1' => 2]);
    $place = fn (array $expected) => shopError(fn () => $orders->place('C-1', $expected, testDelivery('T')));

    expect($place([1 => ['qty' => 1, 'price' => '120.50']]))->toBe('cart_changed')
        ->and($place([2 => ['qty' => 2, 'price' => '35.25']]))->toBe('cart_changed')
        ->and($place([1 => ['qty' => 2, 'price' => '1.00']]))->toBe('price_changed');
    $db->exec("UPDATE products SET price = '0' WHERE id = 1");
    expect($place([1 => ['qty' => 2, 'price' => '120.50']]))->toBe('product_unavailable')
        ->and((int) $db->query('SELECT COUNT(*) FROM Fnt_Header_online')->fetchColumn())->toBe(0)
        ->and((int) $db->query('SELECT PB_RUN_NO FROM PBM_CTRL')->fetchColumn())->toBe(1)
        ->and($cart->lines('C-1')[1]['qty'])->toBe(2);
});

it('moves past order numbers already used and restarts the counter in a new year', function () {
    [$db, $cart, $orders] = testShop();
    $year = ShopClock::thaiYear();
    $db->exec("UPDATE PBM_CTRL SET PB_RUN_NO = 5, PB_RUN_YR = '{$year}'");
    $db->exec("INSERT INTO Fnt_Detail_online (Branch_Id, Fn_Doc_No, Customer_Id, Trade_Id, Qty) VALUES ('001', 'ORD{$year}001364', 'C-9', 'X', 1)");
    $cart->replace('C-1', ['2' => 1]);
    expect($orders->place('C-1', [2 => ['qty' => 1, 'price' => '35.25']], testDelivery('T'))['id'])->toBe("ORD{$year}001365");

    $db->exec("DELETE FROM Fnt_Detail_online; DELETE FROM Fnt_Header_online; UPDATE PBM_CTRL SET PB_RUN_NO = 900, PB_RUN_YR = '00'");
    $cart->replace('C-1', ['2' => 1]);
    expect($orders->place('C-1', [2 => ['qty' => 1, 'price' => '35.25']], testDelivery('T'))['id'])->toBe("ORD{$year}000001");

    $db->exec('DELETE FROM PBM_CTRL');
    $cart->replace('C-1', ['2' => 1]);
    expect(shopError(fn () => $orders->place('C-1', [2 => ['qty' => 1, 'price' => '35.25']], testDelivery('T'))))->toBe('order_number_unavailable')
        ->and($cart->lines('C-1'))->toHaveCount(1);
});

it('shows each customer only their own orders', function () {
    [, $cart, $orders] = testShop();
    $cart->replace('C-1', ['1' => 1]);
    $cart->replace('C-2', ['2' => 2]);
    $mine = $orders->place('C-1', [1 => ['qty' => 1, 'price' => '120.50']], testDelivery('T'));
    $theirs = $orders->place('C-2', [2 => ['qty' => 2, 'price' => '35.25']], testDelivery('M'));
    $cart->replace('C-1', ['2' => 1]);

    expect(array_column($orders->history('C-1'), 'id'))->toBe([$mine['id']])
        ->and($orders->history('C-1')[0])->toMatchArray(['statusName' => 'รอชำระ', 'itemCount' => 1, 'firstItem' => 'ค้อน', 'total' => '120.50', 'shipTo' => 'ผู้รับ'])
        ->and($orders->find('C-1', $theirs['id']))->toBeNull()
        ->and($orders->find('C-1', 'ORDautorun'))->toBeNull();
});

it('names order statuses', function () {
    expect(OrderStatus::label('1', 'T', ''))->toBe('รอชำระ')
        ->and(OrderStatus::label('1', 'M', ''))->toBe('กำลังดำเนินการ')
        ->and(OrderStatus::label('0', 'T', ''))->toBe('กำลังดำเนินการ')
        ->and(OrderStatus::label('2', 'T', ''))->toBe('ส่งเตรียมใบเสร็จ')
        ->and(OrderStatus::label('3', 'M', ''))->toBe('ออกใบเสร็จแล้ว')
        ->and(OrderStatus::label('4', 'T', ''))->toBe('ยกเลิก')
        ->and(OrderStatus::label('9', 'T', 'จัดส่งแล้ว'))->toBe('จัดส่งแล้ว');
});

it('accepts only well formed cart and order requests', function () {
    $line = ['id' => 'P-1', 'qty' => 2, 'price' => '10.00'];
    $order = ['paymentMethod' => 'M', 'name' => ' ผู้รับ ', 'tel' => '000', 'address' => "บรรทัด 1\r\nบรรทัด 2", 'items' => [$line]];

    expect(ShopInput::cart(['items' => [$line]]))->toBe(['P-1' => 2])
        ->and(ShopInput::cart(['items' => []]))->toBe([])
        ->and(ShopInput::order($order)['details'])->toMatchArray(['name' => 'ผู้รับ', 'address' => "บรรทัด 1\nบรรทัด 2", 'zip' => '']);
    foreach ([[], ['items' => 'x'], ['items' => [$line, $line]], ['items' => [['id' => 'P-1', 'qty' => 0]]], ['items' => [['id' => 'P-1', 'qty' => 1000]]],
        ['items' => [['id' => 'P-1', 'qty' => '2']]], ['items' => [['id' => '', 'qty' => 1]]], ['items' => array_fill(0, 101, $line)]] as $body) {
        expect(ShopInput::cart($body))->toBeNull();
    }
    foreach (['paymentMethod' => 'X', 'name' => '  ', 'tel' => '', 'address' => str_repeat('ก', 256), 'zip' => '123456', 'remark' => str_repeat('ก', 151),
        'email' => "a\nb", 'items' => []] as $key => $bad) {
        expect(ShopInput::order([...$order, $key => $bad]))->toBeNull();
    }
    expect(ShopInput::order([...$order, 'items' => [['id' => 'P-1', 'qty' => 1]]]))->toBeNull();
});

it('reads the price of the level of the customer, and none where that level has none', function () {
    [$db, $cart] = testShop();
    $db->exec("UPDATE products SET price2 = '100.00', price3 = '90.00', price4 = '80.00' WHERE id = 1");
    $db->exec("UPDATE products SET price2 = '', price3 = '0' WHERE id = 2");
    $config = new Config(dirname(__DIR__, 2));
    $products = new ProductRepository($db, $config);
    $price = static fn (ProductRepository $repo, string $id): ?string => $repo->cartProducts([$id])[$id]['price'];

    // Level 1 is the price of the product, and an unknown level is level 1.
    expect($price($products, '1'))->toBe('120.50')
        ->and($price($products->forPriceLevel(1), '1'))->toBe('120.50')
        ->and($price($products->forPriceLevel(0), '1'))->toBe('120.50')
        ->and($price($products->forPriceLevel(9), '1'))->toBe('120.50')
        ->and($price($products->forPriceLevel(2), '1'))->toBe('100.00')
        ->and($price($products->forPriceLevel(3), '1'))->toBe('90.00')
        ->and($price($products->forPriceLevel(4), '1'))->toBe('80.00');
    // A level with no price for a product has none: it is not filled from the retail price.
    expect(CartRepository::orderable($products->forPriceLevel(2)->cartProducts(['2'])['2']))->toBeFalse()
        ->and(CartRepository::orderable($products->forPriceLevel(4)->cartProducts(['2'])['2']))->toBeFalse()
        ->and(CartRepository::orderable($products->forPriceLevel(1)->cartProducts(['2'])['2']))->toBeTrue();
    // The shown product and the filter on low prices follow the level too.
    expect($products->forPriceLevel(3)->publicItem('1')['price'])->toBe('90.00');
    $db->exec("UPDATE products SET price3 = '1.00' WHERE id = 1");
    $codes = static fn (array $result): array => array_column($result['items'], 'code');
    expect($codes($products->publicSearch('', 1, excludeLowPrice: true)))->toContain('P-1')
        ->and($codes($products->forPriceLevel(3)->publicSearch('', 1, excludeLowPrice: true)))->not->toContain('P-1');
});

it('takes the level of a customer from the record, and level 1 when there is none', function () {
    [$db] = testShop();
    $db->exec("UPDATE Customer SET Customer_Lavel = '3' WHERE Customer_Id = 'C-1'");
    $db->exec("UPDATE Customer SET Customer_Lavel = ' 2 ' WHERE Customer_Id = 'C-2'");
    $db->exec("UPDATE Customer SET Customer_Lavel = '7' WHERE Customer_Id = 'C-3'");
    $accounts = new CustomerAccountRepository($db, true);
    expect($accounts->priceLevel('C-1'))->toBe(3)
        ->and($accounts->priceLevel('C-2'))->toBe(2)
        ->and($accounts->priceLevel('C-3'))->toBe(1)
        ->and($accounts->priceLevel('C-404'))->toBe(1)
        // The promotion images of a level go by the code as it is written, trimmed.
        ->and($accounts->levelCode('C-2'))->toBe('2')
        ->and($accounts->levelCode('C-404'))->toBeNull();
});

it('puts the price of the level in the cart and in the order, and refuses the price of another level', function () {
    [$db, $cart, , $products] = (function () {
        [$db] = testShop();
        $db->exec("UPDATE products SET price2 = '100.00' WHERE id = 1");
        $products = (new ProductRepository($db, new Config(dirname(__DIR__, 2))))->forPriceLevel(2);
        $cart = new CartRepository($db, $products, true, '001');

        return [$db, $cart, new OrderRepository($db, $products, $cart, true, '001'), $products];
    })();
    $orders = new OrderRepository($db, $products, $cart, true, '001');
    $cart->replace('C-2', ['1' => 1]);
    // The wholesale customer saw 100.00; the retail price of 120.50 is not what the server has for this customer.
    expect(shopError(fn () => $orders->place('C-2', [1 => ['qty' => 1, 'price' => '120.50']], testDelivery('T'))))->toBe('price_changed');
    $placed = $orders->place('C-2', [1 => ['qty' => 1, 'price' => '100.00']], testDelivery('T'));
    expect($placed['total'])->toBe('100.00')
        ->and($orders->find('C-2', $placed['id'])['items'][0]['price'])->toBe('100.00');
});
