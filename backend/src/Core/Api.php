<?php

declare(strict_types=1);

namespace App\Core;

use App\Controllers\Admin\ProductController;
use App\Controllers\Admin\WebsiteImageController;
use App\Controllers\Customer\ShopController;
use App\Middleware\Cors;
use App\Middleware\Csrf;
use App\Middleware\HostGuard;
use App\Services\CustomerSession;
use App\Services\ProductImage;
use App\Services\Session;
use App\Services\WebsiteImageUrl;
use App\Shop\OrderViewerPage;

final readonly class Api
{
    public function __construct(
        private Config $config,
    ) {
    }

    public function dispatch(): never
    {
        HostGuard::verify($this->config, 'api');
        $method = $_SERVER['REQUEST_METHOD'] ?? '';
        $basePath = (new WebsiteImageUrl($this->config, new ProductImage($this->config, 'website-images')))->basePath() ?? '';
        $routePath = $this->normalizedRequestPath($basePath);

        // 1. Public clean image URLs & legacy query-based public image URLs (no session, no cookies)
        if ($method === 'GET') {
            if (preg_match('~\A/website-images/([a-z0-9-]+)/([^/]+)\z~', $routePath, $match) === 1) {
                $_GET['website-image'] = $match[1] . '/' . rawurldecode($match[2]);
                WebsiteImageController::publicImage($this->config);
            }
            if (preg_match('~\A/product-images/([^/]+)/([^/]+)\z~', $routePath, $match) === 1) {
                $_GET['path'] = rawurldecode($match[1]) . '/' . rawurldecode($match[2]);
                ProductController::imageByPath($this->config);
            }
            if (in_array($routePath, ['/', '/index.php', '/api.php'], true)) {
                if (isset($_GET['path'])) {
                    ProductController::imageByPath($this->config);
                }
                if (isset($_GET['website-image'])) {
                    WebsiteImageController::publicImage($this->config);
                }
            }
        }

        // The bare API address only says that the service is up. It reads no session and no database.
        if ($method === 'GET' && $routePath === '/') {
            self::respond(['service' => 'API', 'status' => 'ok']);
        }

        if (preg_match('~\A/orders/(?:purchase-order-viewer/([A-Za-z0-9-]{1,20})|([A-Za-z0-9-]{1,20})/purchase-order-viewer)/?\z~', $routePath, $match, PREG_UNMATCHED_AS_NULL) === 1) {
            if ($method !== 'GET') {
                header('Allow: GET');
                self::fail(405, 'method_not_allowed');
            }
            // One of the two forms of the address matched, so one of the two groups holds the number.
            $this->showOrderLink((string) ($match[1] ?? $match[2]));
        }
        if ($method === 'GET' && preg_match('~\A/assets/([A-Za-z0-9_-]+\.(js|css|jpg|png|svg|woff2))\z~', $routePath, $match) === 1) {
            (new OrderViewerPage($this->config))->asset($match[1], $match[2]);
        }

        // 2. Customer API (/customer/<action>)
        if (str_starts_with($routePath, '/customer/')) {
            Cors::handle($this->config, 'customer', $method);
            $action = trim(substr($routePath, strlen('/customer/')), '/');
            $action = match ($action) {
                'catalog/filters' => 'catalog-filters',
                'catalog/item' => 'catalog-item',
                default => $action,
            };
            [$requiredMethod, $controller, $handler] = $this->route('customer', $action, $method);
            $this->guardCustomer($action, $requiredMethod, ($basePath === '' ? '' : $basePath) . '/customer');
            (new $controller($this->config))->$handler();
        }

        // 3. Admin API (/admin/<action>)
        if (str_starts_with($routePath, '/admin/')) {
            header('X-Robots-Tag: noindex, nofollow');
            Cors::handle($this->config, 'admin', $method);
            $action = trim(substr($routePath, strlen('/admin/')), '/');
            [$requiredMethod, $controller, $handler] = $this->route('admin', $action, $method);
            $session = new Session($this->config, ($basePath === '' ? '' : $basePath) . '/admin');
            if ($requiredMethod === 'POST') {
                Csrf::verify($session);
            }

            (new $controller($this->config, $session))->$handler();
        }

        self::fail(404, 'not_found');
    }

    private function showOrderLink(string $id): never
    {
        header('Referrer-Policy: no-referrer');
        header('X-Robots-Tag: noindex, nofollow');
        $user = $_GET['cususer'] ?? null;
        $credential = $_GET['cuspass'] ?? null;
        if (!is_string($user) || $user === '' || strlen($user) > 256
            || !is_string($credential) || $credential === '' || strlen($credential) > 256) {
            self::fail(404, 'order_link_unavailable');
        }
        $document = (new ShopController($this->config))->orderViewerDocument($id, $user, $credential);
        (new OrderViewerPage($this->config))->show($document);
    }

    /**
     * The shop is private. The shared-order action checks its own single-document credential.
     */
    private function guardCustomer(string $action, string $method, string $cookiePath): void
    {
        $session = CustomerSession::open($this->config, $cookiePath);
        $token = $session->csrf();
        if ($method === 'POST') {
            Csrf::verifyToken($token);
        }
        if (!in_array($action, ['session', 'login', 'logout', 'open-order-link'], true) && $session->customer() === null) {
            self::fail(401, 'login_required');
        }
        if ($method === 'GET') {
            $session->release();
        }
    }

    /**
     * Looks up an action and rejects unknown actions (404) and wrong HTTP methods (405).
     *
     * @param 'admin'|'customer' $scope
     * @return array{string, class-string, string}
     */
    private function route(string $scope, string $action, string $method): array
    {
        /** @var array<string, array{string, class-string, string}> $routes */
        $routes = require dirname(__DIR__, 2) . '/routes/' . $scope . '.php';
        $route = $routes[$action] ?? null;
        if ($route === null) {
            self::fail(404, 'not_found');
        }
        if ($method !== $route[0]) {
            header('Allow: ' . $route[0] . ', OPTIONS');
            self::fail(405, 'method_not_allowed');
        }
        return $route;
    }

    private function normalizedRequestPath(string $basePath): string
    {
        $raw = explode('?', (string) ($_SERVER['REQUEST_URI'] ?? '/'), 2)[0];
        if ($basePath !== '' && str_starts_with($raw, $basePath . '/')) {
            $raw = substr($raw, strlen($basePath));
        }
        return $raw === '' ? '/' : $raw;
    }

    public static function fail(int $status, string $code): never
    {
        self::respond(['error' => $code], $status);
    }

    /** @param array<string, mixed> $data */
    public static function respond(array $data, int $status = 200): never
    {
        http_response_code($status);
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
        exit;
    }
}
