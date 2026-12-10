<?php

declare(strict_types=1);

namespace App\Models;

use PDO;
use Throwable;

/** Customer sign-in and details from dbo.Customer. The only write is the customer's own delivery details. */
final readonly class CustomerAccountRepository
{
    public function __construct(private PDO $database, private bool $demo)
    {
    }

    /**
     * The name is Cus_User or the customer code. The password must equal Cus_SPass exactly.
     *
     * @return array{id: string, name: string}|null
     */
    public function verify(string $username, #[\SensitiveParameter] string $password): ?array
    {
        $table = $this->demo ? 'Customer' : 'dbo.Customer';
        $query = $this->database->prepare("SELECT Customer_Id AS id, Customer_Name AS name, Customer_Contact AS contact, Cus_User AS cus_user, Cus_SPass AS secret
            FROM {$table} WHERE Cus_User = ? OR Customer_Id = ?");
        $query->execute([$username, $username]);
        /** @var list<array<string, string|null>> $rows */
        $rows = $query->fetchAll(PDO::FETCH_ASSOC);
        // A row whose Cus_User matches wins over one that only shares the customer code.
        $wanted = mb_strtolower($username, 'UTF-8');
        $other = static fn (array $row): int => (int) (mb_strtolower(trim((string) $row['cus_user']), 'UTF-8') !== $wanted);
        usort($rows, static fn (array $a, array $b): int => $other($a) <=> $other($b));
        $row = $rows[0] ?? null;
        // Compare even without a match, so a missing account does not answer faster.
        $stored = $row === null ? str_repeat('-', 60) : rtrim((string) $row['secret']);
        if (!hash_equals($stored, $password) || $row === null || $stored === '') {
            return null;
        }

        // The name shown to the customer: the business name, or the contact person where the business has none.
        $name = trim((string) $row['name']);

        return ['id' => trim((string) $row['id']), 'name' => $name !== '' ? $name : trim((string) $row['contact'])];
    }

    public function username(string $customerId): string
    {
        $table = $this->demo ? 'Customer' : 'dbo.Customer';
        $query = $this->database->prepare("SELECT Cus_User FROM {$table} WHERE Customer_Id = ?");
        $query->execute([$customerId]);
        $username = trim((string) $query->fetchColumn());

        return $username === '' ? $customerId : $username;
    }

    /**
     * The price level of this customer, 1 to 4, from Customer_Lavel (1 retail, 2 wholesale 1, 3 wholesale 2, 4 special). It
     * is read from the record each time, so a change of level shows at once. Any other value, or no record, is level 1.
     */
    public function priceLevel(string $customerId): int
    {
        $level = $this->levelCode($customerId);

        return in_array($level, ['2', '3', '4'], true) ? (int) $level : 1;
    }

    /** The code in Customer_Lavel, as the promotion images of a level name it, or null when the customer has none. */
    public function levelCode(string $customerId): ?string
    {
        $table = $this->demo ? 'Customer' : 'dbo.Customer';
        $query = $this->database->prepare("SELECT Customer_Lavel FROM {$table} WHERE Customer_Id = ?");
        $query->execute([$customerId]);
        $level = trim((string) $query->fetchColumn());

        return $level === '' ? null : $level;
    }

    /**
     * What the customer's own account pages show. The revision covers the fields they may change.
     *
     * @return array{customerId: string, businessName: string, contact: string, fax: string, tax: string, branch: string, type: string, revision: string}|null
     */
    public function details(string $customerId): ?array
    {
        $table = $this->demo ? 'Customer' : 'dbo.Customer';
        $query = $this->database->prepare("SELECT Customer_Id AS id, Customer_Name AS name, Customer_Contact AS contact,
            Customer_Fax AS fax, Customer_Tax AS tax, Customer_Branch AS branch, Customer_Type AS type FROM {$table} WHERE Customer_Id = ?");
        $query->execute([$customerId]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        $delivery = $this->delivery($customerId);
        if (!is_array($row) || $delivery === null) {
            return null;
        }
        $text = static fn (string $key): string => trim((string) ($row[$key] ?? ''));

        return [
            'customerId' => $text('id'),
            'businessName' => $text('name'),
            'contact' => $text('contact'),
            'fax' => $text('fax'),
            'tax' => $text('tax'),
            'branch' => $text('branch'),
            'type' => $text('type'),
            'revision' => self::revision($delivery),
        ];
    }

    /**
     * Saves the recipient, phone, address and postal code, only while they are still what the customer
     * saw. The business name and tax details are not changed here.
     *
     * @param array{name: string, tel: string, address: string, zip: string} $changes
     */
    public function updateDelivery(string $customerId, string $revision, array $changes): bool
    {
        $current = $this->delivery($customerId);
        if ($current === null || !hash_equals(self::revision($current), $revision)) {
            return false;
        }
        $table = $this->demo ? 'Customer' : 'dbo.Customer';
        $this->database->beginTransaction();
        try {
            // The old values are checked again by the update itself, in case they change in between.
            $query = $this->database->prepare("UPDATE {$table}
                SET Customer_Contact = ?, Customer_Tel = ?, Customer_Address = ?, Customer_Zip = ?
                WHERE Customer_Id = ? AND COALESCE(Customer_Contact, '') = ? AND COALESCE(Customer_Tel, '') = ?
                    AND COALESCE(Customer_Address, '') = ? AND COALESCE(Customer_Zip, '') = ?");
            $query->execute([$changes['name'], $changes['tel'], $changes['address'], $changes['zip'], $customerId, ...$current]);
            if ($query->rowCount() !== 1) {
                $this->database->rollBack();

                return false;
            }
            $this->database->commit();

            return true;
        } catch (Throwable $error) {
            if ($this->database->inTransaction()) {
                $this->database->rollBack();
            }
            throw $error;
        }
    }

    /** @return list<string>|null Contact, phone, address and postal code as stored. */
    private function delivery(string $customerId): ?array
    {
        $table = $this->demo ? 'Customer' : 'dbo.Customer';
        $query = $this->database->prepare("SELECT Customer_Contact, Customer_Tel, Customer_Address, Customer_Zip
            FROM {$table} WHERE Customer_Id = ?");
        $query->execute([$customerId]);
        $row = $query->fetch(PDO::FETCH_NUM);

        return is_array($row) ? array_map(static fn (mixed $value): string => (string) $value, $row) : null;
    }

    /** @param list<string> $delivery */
    private static function revision(array $delivery): string
    {
        return hash('sha256', json_encode($delivery, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE));
    }

    /** @return array{name: string, tel: string, address: string, zip: string, email: string}|null */
    public function profile(string $customerId): ?array
    {
        $table = $this->demo ? 'Customer' : 'dbo.Customer';
        $query = $this->database->prepare("SELECT Customer_Name AS name, Customer_Contact AS contact, Customer_Tel AS tel,
            Customer_Address AS address, Customer_Zip AS zip, Customer_Email AS email FROM {$table} WHERE Customer_Id = ?");
        $query->execute([$customerId]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        if (!is_array($row)) {
            return null;
        }
        $text = static fn (string $key): string => trim((string) ($row[$key] ?? ''));

        return [
            'name' => $text('contact') !== '' ? $text('contact') : $text('name'),
            'tel' => $text('tel'),
            'address' => $text('address'),
            'zip' => $text('zip'),
            'email' => $text('email'),
        ];
    }
}
