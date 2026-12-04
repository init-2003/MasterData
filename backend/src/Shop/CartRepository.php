<?php

declare(strict_types=1);

namespace App\Shop;

use PDO;
use App\Models\ProductRepository;
use Throwable;

/**
 * A customer's cart: lines in Fnt_Detail_online under the document number ORDautorun, with no header.
 * Lines whose product is not in this shop's product table are never shown, changed or removed.
 *
 * @phpstan-import-type CartProduct from ProductRepository
 * @phpstan-type CartLine array{rows: list<int>, qty: int}
 */
final readonly class CartRepository
{
    public const CART_DOCUMENT = 'ORDautorun';
    public const MAX_LINES = 100;
    public const MAX_QUANTITY = 999;

    public function __construct(
        private PDO $database,
        private ProductRepository $products,
        private bool $demo,
        private string $branch,
    ) {
    }

    /**
     * Cart lines by product ID, in the order they were saved. Call inside a transaction with $lock
     * to keep other requests of the same customer waiting until it ends.
     *
     * @return array<string, CartLine>
     */
    public function lines(string $customerId, bool $lock = false): array
    {
        if ($lock) {
            $this->lockCustomer($customerId);
        }
        $table = $this->demo ? 'Fnt_Detail_online' : 'dbo.Fnt_Detail_online';
        $query = $this->database->prepare("SELECT ID_NO AS row_id, Trade_Id AS product, Qty AS qty FROM {$table}
            WHERE Branch_Id = ? AND Fn_Doc_No = ? AND Customer_Id = ? ORDER BY ID_NO");
        $query->execute([$this->branch, self::CART_DOCUMENT, $customerId]);
        $lines = [];
        foreach ($query->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $id = trim((string) $row['product']);
            $lines[$id] ??= ['rows' => [], 'qty' => 0];
            $lines[$id]['rows'][] = (int) $row['row_id'];
            $lines[$id]['qty'] += (int) round((float) $row['qty']);
        }

        return $lines;
    }

    /**
     * A lock named after the customer, held until the transaction ends. Unlike table lock hints it
     * never holds up other customers or other programs. The demo database needs none.
     */
    private function lockCustomer(string $customerId): void
    {
        if ($this->demo) {
            return;
        }
        $query = $this->database->prepare("SET NOCOUNT ON; DECLARE @result int;
            EXEC @result = sp_getapplock @Resource = ?, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
            SELECT @result");
        $query->execute(['sptc-cart:' . $this->branch . ':' . mb_strtoupper($customerId)]);
        $result = $query->fetchColumn();
        $query->closeCursor();
        if (!is_numeric($result) || (int) $result < 0) {
            throw new ShopException('cart_busy');
        }
    }

    /**
     * Fingerprint of the customer's known cart lines in order. Lines belonging to products outside
     * this shop are ignored, just as when the cart is shown or ordered.
     *
     * @param array<array-key, CartLine> $lines
     * @param array<array-key, CartProduct> $products
     */
    public static function revision(array $lines, array $products): string
    {
        $canonical = [];
        foreach ($lines as $id => $line) {
            if (isset($products[$id])) {
                $canonical[] = ['id' => (string) $id, 'qty' => $line['qty']];
            }
        }

        return hash('sha256', json_encode($canonical, JSON_THROW_ON_ERROR));
    }

    /**
     * Writes the whole cart, as the reference shop does: the old lines are replaced by the new ones.
     * When $expectedRevision is given, refuses with cart_changed if another tab or device changed the cart first.
     * Names, units and prices come from the product table, never from the browser.
     *
     * @param array<array-key, int> $quantities Quantity by product code, in cart order.
     */
    public function replace(string $customerId, array $quantities, ?string $expectedRevision = null): void
    {
        $this->database->beginTransaction();
        try {
            $current = $this->lines($customerId, lock: true);
            $ids = array_values(array_unique(array_map('strval', [...array_keys($current), ...array_keys($quantities)])));
            $products = $this->products->cartProducts($ids);
            if ($expectedRevision !== null && !hash_equals(self::revision($current, $products), $expectedRevision)) {
                throw new ShopException('cart_changed');
            }
            $remove = [];
            foreach ($current as $id => $line) {
                if (isset($products[$id])) {
                    array_push($remove, ...$line['rows']);
                }
            }
            $this->deleteRows($customerId, $remove);
            $now = ShopClock::now();
            foreach ($quantities as $id => $qty) {
                $product = $products[$id] ?? null;
                // A product that lost its price may stay in the cart, but cannot be added.
                if ($product === null || (!self::orderable($product) && !isset($current[$id]))) {
                    throw new ShopException('product_unavailable');
                }
                $this->insert($customerId, self::CART_DOCUMENT, $now, $product, $qty);
            }
            $this->database->commit();
        } catch (Throwable $error) {
            if ($this->database->inTransaction()) {
                $this->database->rollBack();
            }
            throw $error;
        }
    }

    /** @param CartProduct $product */
    public static function orderable(array $product): bool
    {
        return Money::satang($product['price']) > 0;
    }

    /** @param CartProduct $product */
    public function insert(string $customerId, string $document, string $now, array $product, int $qty): void
    {
        $table = $this->demo ? 'Fnt_Detail_online' : 'dbo.Fnt_Detail_online';
        $query = $this->database->prepare("INSERT INTO {$table}
            (Branch_Id, Fn_Doc_No, Fn_Doc_Date, Customer_Id, Trade_Id, Trade_Name, Qty, Unit_Name, Type_Name,
             Cost_Price, Sale_Price, Pb_User, Pb_Now, orderby, Type_Free, fn_deposit_D)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'CUS', '0', 0)");
        $query->execute([
            $this->branch, $document, $now, $customerId, $product['id'], $product['name'] ?? '', $qty,
            mb_substr($product['unit'] ?? '', 0, 35), mb_substr($product['category'] ?? '', 0, 100),
            Money::text(Money::satang($product['price'])), $customerId, $now,
        ]);
    }

    /** @param list<int> $rows */
    public function deleteRows(string $customerId, array $rows): void
    {
        $table = $this->demo ? 'Fnt_Detail_online' : 'dbo.Fnt_Detail_online';
        $query = $this->database->prepare("DELETE FROM {$table}
            WHERE ID_NO = ? AND Branch_Id = ? AND Fn_Doc_No = ? AND Customer_Id = ?");
        foreach ($rows as $row) {
            $query->execute([$row, $this->branch, self::CART_DOCUMENT, $customerId]);
        }
    }
}
