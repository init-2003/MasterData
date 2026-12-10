<?php

declare(strict_types=1);

use App\Controllers\Customer\AccountController;
use App\Controllers\Customer\PublicCatalogController;
use App\Controllers\Customer\ShopController;
use App\Controllers\Customer\StorefrontController;

// action => [HTTP method, controller, handler]. Controllers are created with (Config).
return [
    'storefront'      => ['GET', StorefrontController::class, 'storefront'],
    'catalog'         => ['GET', PublicCatalogController::class, 'catalog'],
    'catalog-filters' => ['GET', PublicCatalogController::class, 'filters'],
    'catalog-item'    => ['GET', PublicCatalogController::class, 'item'],
    // Customer sign-in, cart and orders. Core/Api.php decides who may call them.
    'session'         => ['GET', AccountController::class, 'sessionResponse'],
    'login'           => ['POST', AccountController::class, 'login'],
    'logout'          => ['POST', AccountController::class, 'logout'],
    'account'         => ['GET', AccountController::class, 'account'],
    'save-address'    => ['POST', AccountController::class, 'saveAddress'],
    'cart'            => ['GET', ShopController::class, 'cart'],
    'save-cart'       => ['POST', ShopController::class, 'saveCart'],
    'place-order'     => ['POST', ShopController::class, 'placeOrder'],
    'orders'          => ['GET', ShopController::class, 'orders'],
    'order'           => ['GET', ShopController::class, 'order'],
    'share-order'     => ['POST', ShopController::class, 'shareOrder'],
    'revoke-order-link' => ['POST', ShopController::class, 'revokeOrderLink'],
    'open-order-link' => ['POST', ShopController::class, 'openOrderLink'],
];
