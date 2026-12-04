<?php

declare(strict_types=1);

namespace App\Controllers\Customer;

use PDO;
use App\Core\Config;
use App\Core\Database;
use App\Models\CustomerAccountRepository;
use App\Models\WebsiteImageRepository;
use App\Services\CompanyInfo;
use App\Services\CustomerAccounts;
use App\Services\CustomerSession;
use App\Services\ProductImage;
use App\Services\PublicImageResponse;
use App\Services\StorefrontCache;
use App\Services\WebsiteImageUrl;

/**
 * @phpstan-import-type StorefrontItem from StorefrontCache
 * @phpstan-import-type StorefrontCollections from StorefrontCache
 */
final readonly class StorefrontController
{
    public function __construct(private Config $config)
    {
    }

    public function storefront(): never
    {
        $db = null;
        $connect = function () use (&$db): PDO {
            return $db ??= Database::connect($this->config);
        };

        $cache = new StorefrontCache($this->config);
        $collections = $cache->remember(fn (): array => $this->loadCollections($connect()));
        $level = $this->levelOfCustomer($connect);

        $payload = [
            'carousel' => $collections['carousel'],
            'promoBanner' => $collections['promoBanner'],
            'promoSale' => $collections['promoSale'],
            'promoLevel' => $level === '' ? [] : ($collections['promoLevels'][$level] ?? []),
            // The shop's name, address, tax number and phone for the foot of the pages, or null when none is set.
            'company' => CompanyInfo::read($this->config),
            'demo' => $this->config->demo(),
        ];

        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
        $etag = self::etag($json);
        header('Cache-Control: private, no-cache');
        header('Vary: Origin, Cookie');
        header('ETag: ' . $etag);
        $condition = $_SERVER['HTTP_IF_NONE_MATCH'] ?? null;
        if (is_string($condition) && PublicImageResponse::matches($condition, $etag)) {
            header_remove('Content-Type');
            http_response_code(304);
            exit;
        }
        http_response_code(200);
        echo $json;
        exit;
    }

    public static function etag(string $json): string
    {
        return '"' . hash('sha256', $json) . '"';
    }

    /** @return StorefrontCollections */
    private function loadCollections(PDO $db): array
    {
        $images = new ProductImage($this->config, 'website-images');
        $urls = new WebsiteImageUrl($this->config, $images);

        return [
            'carousel' => $this->collectionItems($db, $urls, 'carousel'),
            'promoBanner' => $this->collectionItems($db, $urls, 'promo-banner'),
            'promoSale' => $this->collectionItems($db, $urls, 'promo-sale'),
            'promoLevels' => $this->promotionLevelItems($db, $urls),
        ];
    }

    /**
     * The level code of the signed-in customer, whose promotion images are shown. With no customer, or with accounts off,
     * it is the empty string, which no image has, so nothing shows.
     *
     * @param callable(): PDO $connect
     */
    private function levelOfCustomer(callable $connect): string
    {
        if (!CustomerAccounts::enabled($this->config)) {
            return '';
        }
        $customer = CustomerSession::open($this->config)->customer();

        return $customer === null ? '' : ((new CustomerAccountRepository($connect(), $this->config->demo()))->levelCode($customer['id']) ?? '');
    }

    /**
     * @param key-of<WebsiteImageRepository::COLLECTIONS> $collection
     * @return list<StorefrontItem>
     */
    private function collectionItems(PDO $db, WebsiteImageUrl $urls, string $collection): array
    {
        $repo = WebsiteImageRepository::for($db, $this->config->demo(), $collection);
        $result = [];
        foreach ($repo->activeItems() as $item) {
            $mapped = $this->mapItem($urls, $collection, $item);
            if ($mapped !== null) {
                $result[] = $mapped;
            }
        }

        return $result;
    }

    /** @return array<string, list<StorefrontItem>> */
    private function promotionLevelItems(PDO $db, WebsiteImageUrl $urls): array
    {
        $repo = WebsiteImageRepository::for($db, $this->config->demo(), 'promotion-level');
        $grouped = [];
        foreach ($repo->activeItems() as $item) {
            $level = $item['level'] ?? null;
            if ($level === null || $level === '') {
                continue;
            }
            $mapped = $this->mapItem($urls, 'promotion-level', $item);
            if ($mapped !== null) {
                $grouped[$level][] = $mapped;
            }
        }

        return $grouped;
    }

    /**
     * @param key-of<WebsiteImageRepository::COLLECTIONS> $collection
     * @param array{id: string, title: string, position: int, path: string, linkUrl: string|null, ...} $item
     * @return StorefrontItem|null
     */
    private function mapItem(WebsiteImageUrl $urls, string $collection, array $item): ?array
    {
        $described = $urls->describe($collection, $item['path']);
        $imageUrl = $described['managedFilename'] !== null
            ? ($urls->managedPublicUrl($collection, $described['managedFilename']) ?? ('/website-images/' . $collection . '/' . rawurlencode($described['managedFilename'])))
            : $described['previewUrl'];
        if ($imageUrl === null) {
            return null;
        }

        return [
            'id' => $item['id'],
            'title' => $item['title'],
            'position' => $item['position'],
            'imageUrl' => $imageUrl,
            // Other systems can write these tables, so only a valid web address reaches customers.
            'linkUrl' => $item['linkUrl'] === null ? null : $urls->validateClickUrl($item['linkUrl'], PHP_INT_MAX, false)['url'],
        ];
    }
}
