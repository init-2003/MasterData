<?php

declare(strict_types=1);

namespace App\Shop;

/**
 * Checks cart and order request bodies. Anything out of shape gives null.
 * Text limits are the sizes of the columns that store them.
 *
 * @phpstan-import-type OrderDetails from OrderRepository
 */
final class ShopInput
{
    /**
     * @param array<mixed> $body {items: [{id, qty}]}
     * @return array<array-key, int>|null Quantity by product ID, in cart order.
     */
    public static function cart(array $body): ?array
    {
        $items = self::items($body['items'] ?? null);

        return $items === null ? null : array_map(static fn (array $item): int => $item['qty'], $items);
    }

    /**
     * Cart save body with an optional revision from the last cart read, to refuse stale overwrites.
     *
     * @param array<mixed> $body {items: [{id, qty}], expectedRevision?: string}
     * @return array{items: array<array-key, int>, expectedRevision: string|null}|null
     */
    public static function cartSave(array $body): ?array
    {
        $items = self::cart($body);
        if ($items === null) {
            return null;
        }
        $expected = $body['expectedRevision'] ?? null;
        if ($expected !== null && (!is_string($expected) || preg_match('/\A[a-f0-9]{64}\z/', $expected) !== 1)) {
            return null;
        }

        return ['items' => $items, 'expectedRevision' => $expected];
    }

    /**
     * @param array<mixed> $body {paymentMethod, name, tel, address, zip, email, remark, items: [{id, qty, price}]}
     * @return array{items: array<array-key, array{qty: int, price: string}>, details: OrderDetails}|null
     */
    public static function order(array $body): ?array
    {
        $items = self::items($body['items'] ?? null);
        $method = $body['paymentMethod'] ?? null;
        $name = self::text($body['name'] ?? null, 255);
        $tel = self::text($body['tel'] ?? null, 255);
        $address = self::text($body['address'] ?? null, 255, multiline: true);
        $zip = self::text($body['zip'] ?? '', 5);
        $email = self::text($body['email'] ?? '', 100);
        $remark = self::text($body['remark'] ?? '', 150, multiline: true);
        if ($items === null || $items === [] || ($method !== 'M' && $method !== 'T')
            || $name === null || $name === '' || $tel === null || $tel === '' || $address === null || $address === ''
            || $zip === null || $email === null || $remark === null) {
            return null;
        }
        $expected = [];
        foreach ($items as $id => $item) {
            if ($item['price'] === null) {
                return null;
            }
            $expected[$id] = ['qty' => $item['qty'], 'price' => $item['price']];
        }

        return [
            'items' => $expected,
            'details' => [
                'paymentMethod' => $method, 'name' => $name, 'tel' => $tel, 'address' => $address,
                'zip' => $zip, 'email' => $email, 'remark' => $remark,
            ],
        ];
    }

    /**
     * The delivery details a customer saves to their account. The master table keeps the address on
     * one line, as other programs print it.
     *
     * @param array<mixed> $body {revision, name, tel, address, zip}
     * @return array{revision: string, changes: array{name: string, tel: string, address: string, zip: string}}|null
     */
    public static function address(array $body): ?array
    {
        $revision = $body['revision'] ?? null;
        $name = self::text($body['name'] ?? null, 200);
        $tel = self::text($body['tel'] ?? null, 255);
        $address = $body['address'] ?? null;
        $address = self::text(is_string($address) ? preg_replace('/\s*[\r\n]+\s*/', ' ', $address) : null, 255);
        $zip = self::text($body['zip'] ?? '', 5);
        if (!is_string($revision) || preg_match('/\A[a-f0-9]{64}\z/', $revision) !== 1
            || $name === null || $name === '' || $tel === null || $tel === '' || $address === null || $address === '' || $zip === null) {
            return null;
        }

        return ['revision' => $revision, 'changes' => ['name' => $name, 'tel' => $tel, 'address' => $address, 'zip' => $zip]];
    }

    /** @return array<array-key, array{qty: int, price: string|null}>|null */
    private static function items(mixed $items): ?array
    {
        if (!is_array($items) || !array_is_list($items) || count($items) > CartRepository::MAX_LINES) {
            return null;
        }
        $result = [];
        foreach ($items as $item) {
            if (!is_array($item)) {
                return null;
            }
            $id = self::text($item['id'] ?? null, 128);
            $qty = $item['qty'] ?? null;
            $price = $item['price'] ?? null;
            if ($id === null || $id === '' || isset($result[$id]) || !is_int($qty) || $qty < 1 || $qty > CartRepository::MAX_QUANTITY
                || ($price !== null && (!is_string($price) || preg_match('/\A\d{1,12}(\.\d{1,4})?\z/', $price) !== 1))) {
                return null;
            }
            $result[$id] = ['qty' => $qty, 'price' => $price];
        }

        return $result;
    }

    private static function text(mixed $value, int $maxLength, bool $multiline = false): ?string
    {
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
            return null;
        }
        $value = trim($multiline ? str_replace("\r\n", "\n", $value) : $value);
        $control = $multiline ? '/[\x00-\x09\x0B-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/';
        // SQL Server counts nvarchar length in UTF-16 units.
        $length = intdiv(strlen(mb_convert_encoding($value, 'UTF-16LE', 'UTF-8')), 2);

        return $length > $maxLength || preg_match($control, $value) === 1 ? null : $value;
    }
}
