<?php

declare(strict_types=1);

namespace App\Controllers\Customer;

use PDO;
use App\Core\Api;
use App\Core\Config;
use App\Core\Database;
use App\Models\ProductRepository;
use App\Services\CompanyInfo;
use App\Services\CustomerPriceLevel;
use App\Services\CustomerSession;
use App\Services\ProductImage;
use App\Services\ProductImageUrl;
use App\Shop\CartRepository;
use App\Shop\Money;
use App\Shop\OrderRepository;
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
        $number = $_GET['id'] ?? null;
        if (!is_string($number) || preg_match('/\A[A-Za-z0-9-]{1,20}\z/', $number) !== 1) {
            Api::fail(422, 'invalid_input');
        }
        $database = Database::connect($this->config);
        $order = $this->ordersOf($database)->find($this->customerId(), $number) ?? Api::fail(404, 'order_not_found');
        $order['items'] = $this->pictured($order['items'], $this->pictures($database, $order['items']));
        // The seller's details for the printed order, from the .env. The page needs a sign-in as the order does.
        $order['company'] = CompanyInfo::read($this->config);
        Api::respond($order);
    }

    private function customerId(): string
    {
        $customer = CustomerSession::open($this->config)->customer() ?? Api::fail(401, 'login_required');

        return $customer['id'];
    }

    private function carts(PDO $database): CartRepository
    {
        return new CartRepository($database, $this->products($database), $this->config->demo(), $this->branch());
    }

    /** The products with the prices of the signed-in customer's level: what is shown, put in the cart and ordered. */
    private function products(PDO $database): ProductRepository
    {
        return (new ProductRepository($database, $this->config))->forPriceLevel(CustomerPriceLevel::current($this->config, $database));
    }

    private function ordersOf(PDO $database): OrderRepository
    {
        $products = $this->products($database);

        return new OrderRepository($database, $products, $this->carts($database), $this->config->demo(), $this->branch());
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
