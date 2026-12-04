<?php

declare(strict_types=1);

use App\Core\Config;
use App\Core\Database;
use App\Services\Login;

require dirname(__DIR__) . '/vendor/autoload.php';

$config = new Config(dirname(__DIR__, 2));
if (!$config->demo()) {
    fwrite(STDERR, "Set APP_MODE=demo to set a sample customer password.\n");
    exit(1);
}

$customer = trim($argv[1] ?? '');
$line = fgets(STDIN);
$password = $line === false ? '' : rtrim($line, "\r\n");
if (!Login::valid($customer, $password)) {
    fwrite(STDERR, "Usage: create-demo-customer.php <customer code> with a password on stdin (up to 50 characters).\n");
    exit(1);
}

$db = Database::connect($config);
$query = $db->prepare('UPDATE Customer SET Cus_User = Customer_Id, Cus_SPass = ? WHERE Customer_Id = ?');
$query->execute([$password, $customer]);
if ($query->rowCount() !== 1) {
    fwrite(STDERR, "Customer not found. Run seed-demo.php first.\n");
    exit(1);
}
fwrite(STDOUT, "Demo customer password set: {$customer}\n");
