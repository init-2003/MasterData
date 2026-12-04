<?php

declare(strict_types=1);

namespace App\Controllers\Customer;

use App\Core\Api;
use App\Core\Config;
use App\Core\Database;
use App\Models\ProductRepository;
use App\Services\CustomerPriceLevel;
use App\Services\ProductImage;
use App\Services\ProductImageUrl;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Validation;

final readonly class PublicCatalogController
{
    public function __construct(private Config $config)
    {
    }

    public function catalog(): never
    {
        $search = $_GET['q'] ?? '';
        $type = $_GET['type'] ?? '';
        $unit = $_GET['unit'] ?? '';
        $rawPage = $_GET['page'] ?? '1';
        $rawPageSize = $_GET['pageSize'] ?? '24';
        $sort = $_GET['sort'] ?? '';
        $excludeLowPrice = $_GET['excludeLowPrice'] ?? '0';
        if (!is_string($search) || !mb_check_encoding($search, 'UTF-8') || !is_string($type) || !mb_check_encoding($type, 'UTF-8')
            || !is_string($unit) || !mb_check_encoding($unit, 'UTF-8') || !is_string($rawPage) || !is_string($rawPageSize)
            || !in_array($sort, ['', 'images-first'], true) || !in_array($excludeLowPrice, ['0', '1'], true)) {
            Api::fail(422, 'invalid_input');
        }
        $search = trim($search);
        $type = trim($type);
        $unit = trim($unit);
        $page = filter_var($rawPage, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 1000000]]);
        $pageSize = filter_var($rawPageSize, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 60]]);
        if ($page === false || $pageSize === false || mb_strlen($type) > 255 || mb_strlen($unit) > 255
            || count(Validation::createValidator()->validate($search, new Assert\Length(max: 100))) > 0) {
            Api::fail(422, 'invalid_input');
        }

        $database = Database::connect($this->config);
        $repo = (new ProductRepository($database, $this->config))->forPriceLevel(CustomerPriceLevel::current($this->config, $database));
        $storage = new ProductImage($this->config);
        $urls = new ProductImageUrl($this->config, $storage);
        $result = $repo->publicSearch($search, $page, $type, $unit, $pageSize, $sort === 'images-first', $excludeLowPrice === '1');

        $items = [];
        foreach ($result['items'] as $row) {
            $code = $row['code'] ?? '';
            $images = array_values(array_filter([
                $urls->visitorUrl($code, $row['image1']),
                $urls->visitorUrl($code, $row['image2']),
            ]));
            $items[] = [
                'id' => $row['id'],
                'code' => $row['code'],
                'name' => $row['name'],
                'brand' => $row['brand'],
                'category' => $row['category'],
                'unit' => $row['unit'],
                'price' => $row['price'],
                'images' => $images,
            ];
        }

        Api::respond([
            'items' => $items,
            'page' => $result['page'],
            'pageSize' => $result['pageSize'],
            'total' => $result['total'],
            'totalPages' => $result['totalPages'],
        ]);
    }

    public function filters(): never
    {
        $repo = new ProductRepository(Database::connect($this->config), $this->config);
        $summary = $repo->typeSummary();
        Api::respond([
            'types' => $summary['types'],
            'typeCounts' => $summary['typeCounts'],
            'totalProducts' => $summary['totalProducts'],
            'units' => $repo->units(),
        ]);
    }

    public function item(): never
    {
        $id = $_GET['id'] ?? null;
        if (!is_string($id) || $id === '' || !mb_check_encoding($id, 'UTF-8') || mb_strlen($id) > 128) {
            Api::fail(422, 'invalid_input');
        }
        $database = Database::connect($this->config);
        $repo = (new ProductRepository($database, $this->config))->forPriceLevel(CustomerPriceLevel::current($this->config, $database));
        $item = $repo->publicItem($id);
        if ($item === null) {
            Api::fail(404, 'product_not_found');
        }
        $storage = new ProductImage($this->config);
        $urls = new ProductImageUrl($this->config, $storage);
        $images = array_values(array_filter([
            $urls->visitorUrl($item['code'], $item['image1']),
            $urls->visitorUrl($item['code'], $item['image2']),
        ]));

        Api::respond([
            'id' => $item['id'],
            'code' => $item['code'],
            'name' => $item['name'],
            'brand' => $item['brand'],
            'category' => $item['category'],
            'unit' => $item['unit'],
            'price' => $item['price'],
            'note' => $item['note'],
            'shortNote' => $item['shortNote'],
            'images' => $images,
        ]);
    }
}
