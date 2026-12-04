<?php

declare(strict_types=1);

namespace App\Controllers\Customer;

use App\Core\Api;
use App\Core\Config;
use App\Core\Database;
use App\Models\CustomerAccountRepository;
use App\Services\CustomerAccounts;
use App\Services\CustomerSession;
use App\Services\Login;
use App\Shop\ShopInput;

final readonly class AccountController
{
    public function __construct(private Config $config)
    {
    }

    public function sessionResponse(): never
    {
        $session = CustomerAccounts::enabled($this->config) ? CustomerSession::open($this->config) : null;
        Api::respond([
            'enabled' => $session !== null,
            'customer' => $session?->customer(),
            // The router released a GET session already; the token was saved before that.
            'csrf' => $session?->csrf(),
            'demo' => $this->config->demo(),
        ]);
    }

    public function login(): never
    {
        $body = JsonBody::read(4096);
        $username = is_string($body['username'] ?? null) ? trim($body['username']) : '';
        $password = is_string($body['password'] ?? null) ? $body['password'] : '';
        if (!Login::valid($username, $password)) {
            Api::fail(422, 'invalid_input');
        }
        $retry = Login::retryAfter($this->config, $username, (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'), 'customer_');
        if ($retry > 0) {
            header('Retry-After: ' . $retry);
            Api::fail(429, 'rate_limited');
        }
        $accounts = new CustomerAccountRepository(Database::connect($this->config), $this->config->demo());
        $customer = $accounts->verify($username, $password);
        if ($customer === null) {
            Api::fail(401, 'invalid_credentials');
        }
        CustomerSession::open($this->config)->replace($customer);
        $this->sessionResponse();
    }

    public function logout(): never
    {
        CustomerSession::open($this->config)->replace();
        $this->sessionResponse();
    }

    /** The customer's own details, for the account pages and the order form. */
    public function account(): never
    {
        $id = $this->customerId();
        $this->respondAccount(new CustomerAccountRepository(Database::connect($this->config), $this->config->demo()), $id);
    }

    public function saveAddress(): never
    {
        if (!CustomerAccounts::profileEdit($this->config)) {
            Api::fail(403, 'profile_edit_disabled');
        }
        $input = ShopInput::address(JsonBody::read(4096)) ?? Api::fail(422, 'invalid_input');
        $id = $this->customerId();
        $accounts = new CustomerAccountRepository(Database::connect($this->config), $this->config->demo());
        if (!$accounts->updateDelivery($id, $input['revision'], $input['changes'])) {
            Api::fail(409, 'profile_changed');
        }
        $this->respondAccount($accounts, $id);
    }

    private function customerId(): string
    {
        $customer = CustomerSession::open($this->config)->customer() ?? Api::fail(401, 'login_required');

        return $customer['id'];
    }

    private function respondAccount(CustomerAccountRepository $accounts, string $id): never
    {
        $profile = $accounts->profile($id) ?? Api::fail(404, 'not_found');
        $details = $accounts->details($id) ?? Api::fail(404, 'not_found');
        Api::respond($profile + $details + ['editable' => CustomerAccounts::profileEdit($this->config)]);
    }
}
