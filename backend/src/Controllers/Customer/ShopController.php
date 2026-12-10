<?php

declare(strict_types=1);

namespace App\Controllers\Customer;

use PDO;
use App\Core\Api;
use App\Core\Config;
use App\Core\Database;
use App\Models\ProductRepository;
use App\Models\CustomerAccountRepository;
use App\Services\CompanyInfo;
use App\Services\CustomerPriceLevel;
use App\Services\CustomerSession;
use App\Services\Login;
use App\Services\ProductImage;
use App\Services\ProductImageUrl;
use App\Shop\CartRepository;
use App\Shop\Money;
use App\Shop\OrderRepository;
use App\Shop\OrderShare;
use App\Shop\ShopException;
use App\Shop\ShopInput;

/**
 * The cart and orders of the signed-in customer. The customer code always comes from the session,
 * never from the request.
 */
final readonly class ShopController
{
    public function __construct(private Config $config)
    {
    }

    public function cart(): never
    {
        $database = Database::connect($this->config);
        Api::respond($this->cartResponse($database, $this->customerId()));
    }

    public function saveCart(): never
    {
        $input = ShopInput::cartSave(JsonBody::read(32768)) ?? Api::fail(422, 'invalid_input');
        $customer = $this->customerId();
        $database = Database::connect($this->config);
        $this->attempt(fn () => $this->carts($database)->replace($customer, $input['items'], $input['expectedRevision']));
        Api::respond($this->cartResponse($database, $customer));
    }

    public function placeOrder(): never
    {
        $order = ShopInput::order(JsonBody::read(65536)) ?? Api::fail(422, 'invalid_input');
        $customer = $this->customerId();
        $database = Database::connect($this->config);
        $placed = $this->attempt(fn () => $this->ordersOf($database)->place($customer, $order['items'], $order['details']));
        Api::respond($placed);
    }

    public function orders(): never
    {
        $database = Database::connect($this->config);
        Api::respond(['items' => $this->ordersOf($database)->history($this->customerId())]);
    }

    /**
     * The picture of each product in these order lines, by product code. They come from the product
     * table, as in the cart. A product that is gone has none.
     *
     * @param list<array{id: string}> $lines
     * @return array<string, string|null>
     */
    private function pictures(PDO $database, array $lines): array
    {
        $codes = array_values(array_unique(array_column($lines, 'id')));
        $products = $this->products($database)->cartProducts($codes);
        $urls = new ProductImageUrl($this->config, new ProductImage($this->config));
        $pictures = [];
        foreach ($products as $id => $product) {
            $pictures[(string) $id] = $urls->visitorUrl($product['code'], $product['image1']) ?? $urls->visitorUrl($product['code'], $product['image2']);
        }

        return $pictures;
    }

    /**
     * @param list<array{id: string, ...}> $lines
     * @param array<string, string|null> $pictures
     * @return list<array{id: string, image: string|null, ...}>
     */
    private function pictured(array $lines, array $pictures): array
    {
        return array_map(static fn (array $line): array => $line + ['image' => $pictures[$line['id']] ?? null], $lines);
    }

    public function order(): never
    {
        $number = self::orderNumber($_GET['id'] ?? null);
        $database = Database::connect($this->config);
        $order = $this->ordersOf($database)->find($this->customerId(), $number) ?? Api::fail(404, 'order_not_found');
        $order['items'] = $this->pictured($order['items'], $this->pictures($database, $order['items']));
        // The seller's details for the printed order, from the .env. The page needs a sign-in as the order does.
        $order['company'] = CompanyInfo::read($this->config);
        Api::respond($order);
    }

    public function shareOrder(): never
    {
        $number = self::orderNumber(JsonBody::read(1024)['id'] ?? null);
        $owner = $this->customerId();
        $database = Database::connect($this->config);
        $order = $this->ordersOf($database)->find($owner, $number) ?? Api::fail(404, 'order_not_found');
        // A cancelled order has no purchase order to share.
        if ($order['status'] === '4') {
            Api::fail(409, 'order_cancelled');
        }
        $accounts = new CustomerAccountRepository($database, $this->config->demo());
        $share = (new OrderShare($this->config))->create($this->branch(), $owner, $order['id'], $accounts->username($owner));
        Api::respond(['id' => $order['id']] + $share);
    }

    public function revokeOrderLink(): never
    {
        $number = self::orderNumber(JsonBody::read(1024)['id'] ?? null);
        $owner = $this->customerId();
        $database = Database::connect($this->config);
        $order = $this->ordersOf($database)->find($owner, $number) ?? Api::fail(404, 'order_not_found');
        (new OrderShare($this->config))->revoke($this->branch(), $owner, $order['id']);
        Api::respond(['revoked' => true]);
    }

    /** @return array{order: array<string, mixed>, buyer: array<string, string>|null} */
    public function orderViewerDocument(string $number, string $username, #[\SensitiveParameter] string $credential): array
    {
        if (preg_match('/\A[0-9a-f]{128}\z/', $credential) === 1) {
            return $this->documentFromCode($number, $username, $credential);
        }

        return $this->documentFromPassword($number, $username, $credential);
    }

    /** @return array{order: array<string, mixed>, buyer: array<string, string>|null} */
    private function documentFromPassword(string $number, string $username, #[\SensitiveParameter] string $password): array
    {
        $username = trim($username);
        if (!Login::valid($username, $password)) {
            Api::fail(404, 'order_link_unavailable');
        }
        $retry = Login::retryAfter($this->config, $username, (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'), 'customer_');
        if ($retry > 0) {
            header('Retry-After: ' . $retry);
            Api::fail(429, 'rate_limited');
        }
        $database = Database::connect($this->config);
        $accounts = new CustomerAccountRepository($database, $this->config->demo());
        $customer = $accounts->verify($username, $password) ?? Api::fail(404, 'order_link_unavailable');
        return $this->document($database, $customer['id'], $number);
    }

    public function openOrderLink(): never
    {
        $body = JsonBody::read(2048);
        $number = self::orderNumber($body['id'] ?? null);
        $user = $body['user'] ?? null;
        $code = $body['code'] ?? null;
        if (!is_string($user) || $user === '' || !is_string($code)) {
            Api::fail(404, 'order_link_unavailable');
        }
        CustomerSession::open($this->config)->release();
        Api::respond($this->documentFromCode($number, $user, $code));
    }

    /** @return array{order: array<string, mixed>, buyer: array<string, string>|null} */
    private function documentFromCode(string $number, string $user, #[\SensitiveParameter] string $code): array
    {
        $owner = (new OrderShare($this->config))->owner($this->branch(), $number, $user, $code)
            ?? Api::fail(404, 'order_link_unavailable');

        return $this->document(Database::connect($this->config), $owner, $number);
    }

    /** @return array{order: array<string, mixed>, buyer: array<string, string>|null} */
    private function document(PDO $database, string $owner, string $number): array
    {
        // Stored order amounts are independent of current prices. No storefront session is needed.
        $products = new ProductRepository($database, $this->config);
        $order = $this->ordersOf($database, $products)->find($owner, $number) ?? Api::fail(404, 'order_link_unavailable');
        // Links made before the order was cancelled stop working with it.
        if ($order['status'] === '4') {
            Api::fail(404, 'order_link_unavailable');
        }
        unset($order['status'], $order['statusName']);
        $order['company'] = CompanyInfo::read($this->config);
        $details = (new CustomerAccountRepository($database, $this->config->demo()))->details($owner);
        $buyer = $details === null ? null : array_intersect_key($details, array_flip(['businessName', 'tax', 'branch']));
        return ['order' => $order, 'buyer' => $buyer];
    }

    private static function orderNumber(mixed $number): string
    {
        if (!is_string($number) || preg_match('/\A[A-Za-z0-9-]{1,20}\z/', $number) !== 1) {
            Api::fail(422, 'invalid_input');
        }

        return $number;
    }

    private function customerId(): string
    {
        $customer = CustomerSession::open($this->config)->customer() ?? Api::fail(401, 'login_required');

        return $customer['id'];
    }

    private function carts(PDO $database, ?ProductRepository $products = null): CartRepository
    {
        return new CartRepository($database, $products ?? $this->products($database), $this->config->demo(), $this->branch());
    }

    /** The products with the prices of the signed-in customer's level: what is shown, put in the cart and ordered. */
    private function products(PDO $database): ProductRepository
    {
        return (new ProductRepository($database, $this->config))->forPriceLevel(CustomerPriceLevel::current($this->config, $database));
    }

    private function ordersOf(PDO $database, ?ProductRepository $products = null): OrderRepository
    {
        $products ??= $this->products($database);

        return new OrderRepository($database, $products, $this->carts($database, $products), $this->config->demo(), $this->branch());
    }

    private function branch(): string
    {
        return trim($this->config->value('SHOP_BRANCH_ID', '001'));
    }

    /**
     * @template T
     * @param callable(): T $work
     * @return T
     */
    private function attempt(callable $work): mixed
    {
        try {
            return $work();
        } catch (ShopException $error) {
            Api::fail($error->status, $error->getMessage());
        }
    }

    /** @return array{items: list<array<string, mixed>>, total: string, revision: string} */
    private function cartResponse(PDO $database, string $customerId): array
    {
        $lines = $this->carts($database)->lines($customerId);
        $products = $this->products($database)->cartProducts(array_map('strval', array_keys($lines)));
        $urls = new ProductImageUrl($this->config, new ProductImage($this->config));
        $items = [];
        $total = 0;
        foreach ($lines as $id => $line) {
            $product = $products[$id] ?? null;
            if ($product === null) {
                continue;
            }
            $orderable = CartRepository::orderable($product);
            if ($orderable) {
                $total += Money::satang($product['price']) * $line['qty'];
            }
            $items[] = [
                'id' => $product['id'],
                'name' => $product['name'],
                'brand' => $product['brand'],
                'category' => $product['category'],
                'unit' => $product['unit'],
                'price' => $orderable ? Money::text(Money::satang($product['price'])) : null,
                'qty' => $line['qty'],
                'image' => $urls->visitorUrl($product['code'], $product['image1']) ?? $urls->visitorUrl($product['code'], $product['image2']),
                'orderable' => $orderable,
            ];
        }

        return ['items' => $items, 'total' => Money::text($total), 'revision' => CartRepository::revision($lines, $products)];
    }
}
