<?php

declare(strict_types=1);

namespace App\Shop;

use PDO;
use App\Models\ProductRepository;
use Throwable;

/**
 * Placed orders in Fnt_Header_online and Fnt_Detail_online, with the delivery details in Customer_online.
 * Every read is limited to one customer.
 *
 * @phpstan-type OrderDetails array{paymentMethod: 'M'|'T', name: string, tel: string, address: string, zip: string, email: string, remark: string}
 * @phpstan-type OrderSummary array{id: string, date: string, status: string, statusName: string, payment: string, total: string, itemCount: int, firstItem: string, shipTo: string}
 */
final readonly class OrderRepository
{
    public function __construct(
        private PDO $database,
        private ProductRepository $products,
        private CartRepository $cart,
        private bool $demo,
        private string $branch,
    ) {
    }

    /**
     * Turns the whole cart into an order in one transaction. The request must list the cart exactly as
     * it is, with the prices the customer saw. A repeated request finds the cart already used and fails,
     * so one cart cannot become two orders.
     *
     * @param array<array-key, array{qty: int, price: string}> $expected By product code.
     * @param OrderDetails $details
     * @return array{id: string, total: string}
     */
    public function place(string $customerId, array $expected, array $details): array
    {
        $this->database->beginTransaction();
        try {
            $lines = $this->cart->lines($customerId, lock: true);
            $products = $this->products->cartProducts(array_map('strval', array_keys($lines)));
            // Lines of unknown products stay in the cart untouched.
            $lines = array_intersect_key($lines, $products);
            if ($lines === [] || count($lines) !== count($expected)) {
                throw new ShopException('cart_changed');
            }
            $total = 0;
            foreach ($lines as $id => $line) {
                if (($expected[$id]['qty'] ?? null) !== $line['qty']) {
                    throw new ShopException('cart_changed');
                }
                $product = $products[$id];
                if (!CartRepository::orderable($product)) {
                    throw new ShopException('product_unavailable');
                }
                if (Money::satang($product['price']) !== Money::satang($expected[$id]['price'])) {
                    throw new ShopException('price_changed');
                }
                $total += Money::satang($product['price']) * $line['qty'];
            }

            $number = $this->nextNumber();
            $now = ShopClock::now();
            $this->insertHeader($customerId, $number, $now, Money::text($total), $details);
            $used = [];
            foreach ($lines as $id => $line) {
                $this->cart->insert($customerId, $number, $now, $products[$id], $line['qty']);
                array_push($used, ...$line['rows']);
            }
            $this->insertDelivery($customerId, $number, $now, $details);
            $this->cart->deleteRows($customerId, $used);
            $this->database->commit();

            return ['id' => $number, 'total' => Money::text($total)];
        } catch (Throwable $error) {
            if ($this->database->inTransaction()) {
                $this->database->rollBack();
            }
            throw $error;
        }
    }

    /**
     * The next order number from PBM_CTRL: ORD, the Thai year and 6 digits. Other programs have saved
     * numbers past the counter, so it also moves past every number already in the online tables.
     * Locking the counter row makes concurrent orders take turns.
     */
    private function nextNumber(): string
    {
        $prefix = $this->demo ? '' : 'dbo.';
        $lock = $this->demo ? '' : ' WITH (UPDLOCK, HOLDLOCK)';
        $query = $this->database->prepare("SELECT PB_RUN_NO AS number, PB_RUN_YR AS year FROM {$prefix}PBM_CTRL{$lock}
            WHERE PB_RUN_CD = 'ORD' AND Branch_ID = ?");
        $query->execute([$this->branch]);
        $counter = $query->fetch(PDO::FETCH_ASSOC);
        if (!is_array($counter)) {
            throw new ShopException('order_number_unavailable', 503);
        }
        $year = ShopClock::thaiYear();
        $next = trim((string) $counter['year']) === $year ? max(1, (int) $counter['number']) : 1;
        // Numbers of one year have equal length, so the largest text is the largest number.
        foreach (['Fnt_Header_online', 'Fnt_Detail_online'] as $table) {
            $highest = $this->database->prepare("SELECT MAX(Fn_Doc_No) FROM {$prefix}{$table} WHERE Fn_Doc_No LIKE ?");
            $highest->execute(['ORD' . $year . '______']);
            $used = substr(trim((string) $highest->fetchColumn()), -6);
            if (ctype_digit($used)) {
                $next = max($next, (int) $used + 1);
            }
        }
        if ($next > 999999) {
            throw new ShopException('order_number_unavailable', 503);
        }
        $update = $this->database->prepare("UPDATE {$prefix}PBM_CTRL SET PB_RUN_NO = ?, PB_RUN_YR = ?, PB_RUN_DATE = ?
            WHERE PB_RUN_CD = 'ORD' AND Branch_ID = ?");
        $update->execute([$next + 1, $year, ShopClock::now(), $this->branch]);

        return sprintf('ORD%s%06d', $year, $next);
    }

    /** @param OrderDetails $details */
    private function insertHeader(string $customerId, string $number, string $now, string $total, array $details): void
    {
        $table = $this->demo ? 'Fnt_Header_online' : 'dbo.Fnt_Header_online';
        // Cash on delivery starts in progress; a bank transfer waits for payment.
        $status = $details['paymentMethod'] === 'M' ? '0' : '1';
        $query = $this->database->prepare("INSERT INTO {$table}
            (Branch_Id, Fn_Doc_No, Fn_Doc_Date, Doc_Sts, Doc_Sts_Name, Customer_Id, Fn_Total, Fn_Amount, Fn_Total_Cash,
             money_sts, money_sts_name, QR_REF, FILE_NAME_PIC, confirm_at, orderbyH, Pb_User, Pb_Now, Fn_Remark, fn_deposit_H)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, 'CUS', ?, ?, ?, 0)");
        $query->execute([
            $this->branch, $number, $now, $status, OrderStatus::label($status, $details['paymentMethod'], ''), $customerId,
            $total, $total, $total, $details['paymentMethod'], self::paymentName($details['paymentMethod']),
            $now, $customerId, $now, mb_substr($details['remark'], 0, 150),
        ]);
    }

    /** @param OrderDetails $details */
    private function insertDelivery(string $customerId, string $number, string $now, array $details): void
    {
        $table = $this->demo ? 'Customer_online' : 'dbo.Customer_online';
        $query = $this->database->prepare("INSERT INTO {$table}
            (Customer_Id, Customer_Name, Customer_Tel, Customer_Address, Customer_Zip, Customer_Email, Customer_Remark,
             Sts, Pb_User, Pb_Now, Fn_Doc_No)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $query->execute([
            $customerId, $details['name'], $details['tel'], $details['address'], $details['zip'], $details['email'],
            mb_substr($details['remark'], 0, 200), self::paymentName($details['paymentMethod']), $customerId, $now, $number,
        ]);
    }

    private static function paymentName(string $method): string
    {
        return $method === 'M' ? 'เก็บเงินปลายทาง' : 'โอนผ่านบัญชี';
    }

    /** @return list<OrderSummary> */
    public function history(string $customerId): array
    {
        $prefix = $this->demo ? '' : 'dbo.';
        $top = $this->demo ? '' : 'TOP (50) ';
        $tail = $this->demo ? ' LIMIT 50' : '';
        $own = "FROM {$prefix}Fnt_Detail_online d WHERE d.Fn_Doc_No = h.Fn_Doc_No AND d.Customer_Id = h.Customer_Id AND d.Branch_Id = h.Branch_Id";
        $ship = "FROM {$prefix}Customer_online c WHERE c.Fn_Doc_No = h.Fn_Doc_No AND c.Customer_Id = h.Customer_Id";
        $query = $this->database->prepare("SELECT {$top}h.Fn_Doc_No AS id, h.Fn_Doc_Date AS date, h.Doc_Sts AS status,
                h.Doc_Sts_Name AS status_name, h.money_sts AS payment, h.Fn_Total AS total,
                (SELECT COUNT(*) {$own}) AS item_count, (SELECT MIN(d.Trade_Name) {$own}) AS first_item,
                (SELECT MIN(c.Customer_Name) {$ship}) AS ship_name
            FROM {$prefix}Fnt_Header_online h
            WHERE h.Branch_Id = ? AND h.Customer_Id = ? AND h.Fn_Doc_No <> ?
            ORDER BY h.Fn_Doc_Date DESC, h.Fn_Doc_No DESC{$tail}");
        $query->execute([$this->branch, $customerId, CartRepository::CART_DOCUMENT]);

        return array_values(array_map(self::summary(...), $query->fetchAll(PDO::FETCH_ASSOC)));
    }

    /**
     * One order of this customer, or null. Another customer's number reads as not found.
     *
     * @return array{id: string, date: string, status: string, statusName: string, payment: string, total: string, remark: string, items: list<array{id: string, name: string, qty: float, unit: string, price: string, total: string}>, delivery: array<string, string>|null}|null
     */
    public function find(string $customerId, string $number): ?array
    {
        if (strcasecmp($number, CartRepository::CART_DOCUMENT) === 0) {
            return null;
        }
        $prefix = $this->demo ? '' : 'dbo.';
        $query = $this->database->prepare("SELECT Fn_Doc_No AS id, Fn_Doc_Date AS date, Doc_Sts AS status, Doc_Sts_Name AS status_name,
                money_sts AS payment, Fn_Total AS total, Fn_Remark AS remark
            FROM {$prefix}Fnt_Header_online WHERE Branch_Id = ? AND Customer_Id = ? AND Fn_Doc_No = ?");
        $query->execute([$this->branch, $customerId, $number]);
        $header = $query->fetch(PDO::FETCH_ASSOC);
        if (!is_array($header)) {
            return null;
        }
        $lines = $this->database->prepare("SELECT Trade_Id AS product, Trade_Name AS name, Qty AS qty, Unit_Name AS unit, Sale_Price AS price
            FROM {$prefix}Fnt_Detail_online WHERE Branch_Id = ? AND Customer_Id = ? AND Fn_Doc_No = ? ORDER BY ID_NO");
        $lines->execute([$this->branch, $customerId, $number]);
        $items = [];
        foreach ($lines->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $qty = (float) $row['qty'];
            $items[] = [
                'id' => trim((string) $row['product']),
                'name' => trim((string) $row['name']),
                'qty' => $qty,
                'unit' => trim((string) $row['unit']),
                'price' => Money::text(Money::satang($row['price'])),
                'total' => Money::text((int) round(Money::satang($row['price']) * $qty)),
            ];
        }
        $delivery = $this->database->prepare("SELECT Customer_Name AS name, Customer_Tel AS tel, Customer_Address AS address,
                Customer_Zip AS zip, Customer_Email AS email
            FROM {$prefix}Customer_online WHERE Customer_Id = ? AND Fn_Doc_No = ?");
        $delivery->execute([$customerId, $number]);
        $address = $delivery->fetch(PDO::FETCH_ASSOC);
        $summary = self::summary($header);
        unset($summary['itemCount'], $summary['firstItem'], $summary['shipTo']);

        return $summary + [
            'remark' => trim((string) $header['remark']),
            'items' => $items,
            'delivery' => is_array($address) ? array_map(static fn (mixed $value): string => trim((string) $value), $address) : null,
        ];
    }

    /**
     * @param array<string, mixed> $row
     * @return OrderSummary
     */
    private static function summary(array $row): array
    {
        $status = trim((string) $row['status']);
        $payment = trim((string) $row['payment']);

        return [
            'id' => trim((string) $row['id']),
            'date' => str_replace(' ', 'T', substr(trim((string) $row['date']), 0, 19)),
            'status' => $status,
            'statusName' => OrderStatus::label($status, $payment, trim((string) $row['status_name'])),
            'payment' => $payment,
            'total' => Money::text(Money::satang($row['total'])),
            'itemCount' => (int) ($row['item_count'] ?? 0),
            'firstItem' => trim((string) ($row['first_item'] ?? '')),
            'shipTo' => trim((string) ($row['ship_name'] ?? '')),
        ];
    }
}
