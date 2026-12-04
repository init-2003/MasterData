<?php

declare(strict_types=1);

namespace App\Models;

use App\Core\Config;
use App\Services\ProductImage;

use PDO;
use RuntimeException;

/**
 * @phpstan-type CartProduct array{id: string, code: string, name: string|null, brand: string|null, category: string|null, unit: string|null, price: string|null, image1: string|null, image2: string|null}
 */
final class ProductRepository
{
    public const PAGE_SIZE = 50;
    public const MAX_PAGE_SIZE = 500;
    public const DEFAULT_MAX_IMAGE_URL_LENGTH = 200;
    public const MAX_URL_CAP = 2048;
    public const SORTS = ['code', 'name', 'price'];
    public const SORT_DIRECTIONS = ['asc', 'desc'];

    /** @var array<int, array{maxLength: int, utf16: bool}> */
    private array $imageColumnSpecs = [];

    /** The most a note of any kind may hold. */
    public const NOTE_LIMIT = 4000;

    /** Supported customer price levels (Sale_Price1 to Sale_Price4). */
    public const PRICE_LEVELS = [1, 2, 3, 4];

    /** The price level, 1 to 4, whose column the public reads give as the price. Level 1 is the price the admin edits by default. */
    private int $priceLevel = 1;

    public function __construct(private readonly PDO $database, private readonly Config $config)
    {
    }

    /** @return array{items: list<array<string, string|null>>, page: int, pageSize: int, total: int, totalPages: int} */
    public function search(string $search, int $page, string $type = '', string $selectedUnit = '', int $pageSize = self::PAGE_SIZE, string $sort = 'code', string $direction = 'asc', bool $withImages = false): array
    {
        $demo = $this->config->demo();
        $table = $demo ? '[products]' : $this->configuredTable();
        $id = $this->column('ID', 'id', true);
        $code = $this->column('CODE', 'code', true);
        $name = $this->column('NAME', 'name', true);
        $barcode = $this->column('BARCODE', 'barcode');
        $category = $this->column('CATEGORY', 'category');
        $unit = $this->column('UNIT', 'unit');
        $price = $this->column('PRICE', 'price');
        $cast = $demo ? 'TEXT' : 'NVARCHAR(4000)';
        $filters = [];
        $pattern = '%' . self::escapeLike($search) . '%';
        if ($search !== '') {
            foreach (array_filter([$code, $name, $barcode]) as $column) {
                $filters[] = "CAST({$column} AS {$cast}) LIKE ? ESCAPE '!'";
            }
        }

        $clauses = $filters === [] ? [] : ['(' . implode(' OR ', $filters) . ')'];
        $parameters = array_fill(0, count($filters), $pattern);
        if ($type !== '') {
            if ($category === null) throw new RuntimeException('Product category is not configured');
            $clauses[] = "LTRIM(RTRIM({$category})) = ?";
            $parameters[] = $type;
        }
        if ($selectedUnit !== '') {
            if ($unit === null) throw new RuntimeException('Product unit is not configured');
            $clauses[] = "LTRIM(RTRIM({$unit})) = ?";
            $parameters[] = $selectedUnit;
        }
        $where = $clauses === [] ? '' : ' WHERE ' . implode(' AND ', $clauses);
        $size = min(max(1, $pageSize), self::MAX_PAGE_SIZE);
        $count = $demo ? 'COUNT(*)' : 'COUNT_BIG(*)';
        $countQuery = $this->database->prepare("SELECT {$count} FROM {$table}{$where}");
        $countQuery->execute($parameters);
        $total = (int) $countQuery->fetchColumn();
        $pages = max(1, (int) ceil($total / $size));
        $page = min(max(1, $page), $pages);
        $offset = ($page - 1) * $size;
        $pagination = $demo ? "LIMIT {$size} OFFSET {$offset}" : "OFFSET {$offset} ROWS FETCH NEXT {$size} ROWS ONLY";
        // The three required columns are never null: column() throws when one is missing.
        $order = $this->sortOrder($sort, $direction, (string) $id, (string) $code, (string) $name, $price);
        $barcode ??= 'NULL';
        $category ??= 'NULL';
        $unit ??= 'NULL';
        if ($price !== null && !$demo) {
            $price = "CAST({$price} AS DECIMAL(19, 4))";
        }
        $price = $price === null ? 'NULL' : "CAST({$price} AS {$cast})";

        $imageColumns = $withImages
            ? ', ' . ($demo ? '[image1]' : '[Trade_Image1]') . ' AS [image1], ' . ($demo ? '[image2]' : '[Trade_Image2]') . ' AS [image2]'
            : '';
        $select = "SELECT {$id} AS [id], {$code} AS [code], {$name} AS [name], {$barcode} AS [barcode], {$category} AS [category], {$unit} AS [unit], {$price} AS [price]{$imageColumns}";
        $itemsQuery = $this->database->prepare("{$select} FROM {$table}{$where} ORDER BY {$order} {$pagination}");
        $itemsQuery->execute($parameters);
        $items = [];
        /** @var array<string, scalar|null> $row */
        foreach ($itemsQuery->fetchAll() as $row) {
            $items[] = array_map(static fn (string|int|float|bool|null $value): ?string => $value === null ? null : trim((string) $value), $row);
        }

        return ['items' => $items, 'page' => $page, 'pageSize' => $size, 'total' => $total, 'totalPages' => $pages];
    }

    /**
     * ORDER BY text for the admin list. Only fixed words and configured column names go into it.
     * Equal names or prices fall back to the code, so a product never repeats or goes missing between pages.
     */
    private function sortOrder(string $sort, string $direction, string $id, string $code, string $name, ?string $price): string
    {
        if (!in_array($sort, self::SORTS, true) || !in_array($direction, self::SORT_DIRECTIONS, true)) {
            throw new RuntimeException('Unknown product sort');
        }
        $way = $direction === 'desc' ? ' DESC' : '';
        // SQL Server rejects the same column twice in ORDER BY.
        $byCode = static fn (string $way): string => $id === $code ? $id . $way : "{$code}{$way}, {$id}{$way}";
        if ($sort === 'name') {
            return "LTRIM(RTRIM({$name})){$way}, " . $byCode('');
        }
        if ($sort === 'price' && $price !== null) {
            // The demo stores prices as text. Products without a price stay last in both directions.
            $number = $this->config->demo() ? "CAST({$price} AS REAL)" : "CAST({$price} AS DECIMAL(19, 4))";

            return "CASE WHEN {$price} IS NULL THEN 1 ELSE 0 END, {$number}{$way}, " . $byCode('');
        }

        return $byCode($way);
    }

    /**
     * Storefront search. The two flags serve the product rows and leave the default result unchanged.
     *
     * @param bool $imagesFirst Lists products that have a saved image before the others.
     * @param bool $excludeLowPrice Leaves out products priced 1 baht or less, which are placeholder entries.
     * @return array{
     *     items: list<array{id: string|null, code: string|null, name: string|null, brand: string|null, category: string|null, unit: string|null, price: string|null, image1: string|null, image2: string|null}>,
     *     page: int,
     *     pageSize: int,
     *     total: int,
     *     totalPages: int,
     * }
     */
    public function publicSearch(string $search, int $page, string $type = '', string $selectedUnit = '', int $pageSize = 24, bool $imagesFirst = false, bool $excludeLowPrice = false): array
    {
        $demo = $this->config->demo();
        $table = $demo ? '[products]' : $this->configuredTable();
        $id = $this->column('ID', 'id', true);
        $code = $this->column('CODE', 'code', true);
        $name = $this->column('NAME', 'name', true);
        $barcode = $this->column('BARCODE', 'barcode');
        $category = $this->column('CATEGORY', 'category');
        $unit = $this->column('UNIT', 'unit');
        $price = $this->priceColumn();
        $brand = $this->column('BRAND', 'brand') ?? 'NULL';
        $image1 = $demo ? '[image1]' : '[Trade_Image1]';
        $image2 = $demo ? '[image2]' : '[Trade_Image2]';
        $cast = $demo ? 'TEXT' : 'NVARCHAR(4000)';
        $filters = [];
        $pattern = '%' . self::escapeLike($search) . '%';
        if ($search !== '') {
            foreach (array_filter([$code, $name, $barcode]) as $column) {
                $filters[] = "CAST({$column} AS {$cast}) LIKE ? ESCAPE '!'";
            }
        }

        $clauses = $filters === [] ? [] : ['(' . implode(' OR ', $filters) . ')'];
        $parameters = array_fill(0, count($filters), $pattern);
        if ($type !== '') {
            if ($category === null) throw new RuntimeException('Product category is not configured');
            $clauses[] = "LTRIM(RTRIM({$category})) = ?";
            $parameters[] = $type;
        }
        if ($selectedUnit !== '') {
            if ($unit === null) throw new RuntimeException('Product unit is not configured');
            $clauses[] = "LTRIM(RTRIM({$unit})) = ?";
            $parameters[] = $selectedUnit;
        }
        if ($excludeLowPrice) {
            if ($price === null) throw new RuntimeException('Product price is not configured');
            $clauses[] = $demo ? "CAST({$price} AS REAL) > 1" : "CAST({$price} AS DECIMAL(19, 4)) > 1";
        }
        $where = $clauses === [] ? '' : ' WHERE ' . implode(' AND ', $clauses);
        $size = min(max(1, $pageSize), 60);
        $count = $demo ? 'COUNT(*)' : 'COUNT_BIG(*)';
        $countQuery = $this->database->prepare("SELECT {$count} FROM {$table}{$where}");
        $countQuery->execute($parameters);
        $total = (int) $countQuery->fetchColumn();
        $pages = max(1, (int) ceil($total / $size));
        $page = min(max(1, $page), $pages);
        $offset = ($page - 1) * $size;
        $pagination = $demo ? "LIMIT {$size} OFFSET {$offset}" : "OFFSET {$offset} ROWS FETCH NEXT {$size} ROWS ONLY";
        $category ??= 'NULL';
        $unit ??= 'NULL';
        if ($price !== null && !$demo) {
            $price = "CAST({$price} AS DECIMAL(19, 4))";
        }
        $price = $price === null ? 'NULL' : "CAST({$price} AS {$cast})";

        $select = "SELECT {$id} AS [id], {$code} AS [code], {$name} AS [name], {$brand} AS [brand], {$category} AS [category], {$unit} AS [unit], {$price} AS [price], {$image1} AS [image1], {$image2} AS [image2]";
        $order = $id === $code ? $id : "{$code}, {$id}";
        if ($imagesFirst) {
            $order = "CASE WHEN NULLIF(LTRIM(RTRIM({$image1})), '') IS NULL AND NULLIF(LTRIM(RTRIM({$image2})), '') IS NULL THEN 1 ELSE 0 END, {$order}";
        }
        $itemsQuery = $this->database->prepare("{$select} FROM {$table}{$where} ORDER BY {$order} {$pagination}");
        $itemsQuery->execute($parameters);
        $items = [];
        /** @var array<string, scalar|null> $row */
        foreach ($itemsQuery->fetchAll() as $row) {
            $norm = static fn (string|int|float|bool|null $value): ?string => $value === null || trim((string) $value) === '' ? null : trim((string) $value);
            $items[] = [
                'id' => $norm($row['id'] ?? null),
                'code' => $norm($row['code'] ?? null),
                'name' => $norm($row['name'] ?? null),
                'brand' => $norm($row['brand'] ?? null),
                'category' => $norm($row['category'] ?? null),
                'unit' => $norm($row['unit'] ?? null),
                'price' => $norm($row['price'] ?? null),
                'image1' => $norm($row['image1'] ?? null),
                'image2' => $norm($row['image2'] ?? null),
            ];
        }

        return ['items' => $items, 'page' => $page, 'pageSize' => $size, 'total' => $total, 'totalPages' => $pages];
    }

    /**
     * @return array{id: string, code: string, name: string|null, brand: string|null, category: string|null, unit: string|null, price: string|null, note: string|null, shortNote: string|null, image1: string|null, image2: string|null}|null
     */
    public function publicItem(string $idValue): ?array
    {
        $demo = $this->config->demo();
        $table = $demo ? '[products]' : $this->configuredTable();
        $id = $this->column('ID', 'id', true);
        $code = $this->column('CODE', 'code', true);
        $name = $this->column('NAME', 'name', true);
        $category = $this->column('CATEGORY', 'category') ?? 'NULL';
        $unit = $this->column('UNIT', 'unit') ?? 'NULL';
        $price = $this->priceColumn();
        $cast = $demo ? 'TEXT' : 'NVARCHAR(4000)';
        if ($price !== null && !$demo) {
            $price = "CAST({$price} AS DECIMAL(19, 4))";
        }
        $price = $price === null ? 'NULL' : "CAST({$price} AS {$cast})";
        $note = $demo ? '[note]' : 'CAST([Trade_Note] AS NVARCHAR(MAX))';
        $shortNote = $demo ? '[short_note]' : 'CAST([Trade_Note_Sort] AS NVARCHAR(MAX))';
        $image1 = $demo ? '[image1]' : '[Trade_Image1]';
        $image2 = $demo ? '[image2]' : '[Trade_Image2]';
        $brand = $this->column('BRAND', 'brand') ?? 'NULL';
        $query = $this->database->prepare(
            "SELECT {$id} AS [id], {$code} AS [code], {$name} AS [name], {$brand} AS [brand], {$category} AS [category], {$unit} AS [unit], {$price} AS [price], {$note} AS [note], {$shortNote} AS [shortNote], {$image1} AS [image1], {$image2} AS [image2]
            FROM {$table} WHERE {$id} = ?"
        );
        $query->execute([$idValue]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        if (!is_array($row)) return null;
        $norm = static fn (mixed $value): ?string => !is_scalar($value) || trim((string) $value) === '' ? null : trim((string) $value);

        return [
            'id' => trim((string) $row['id']),
            'code' => trim((string) $row['code']),
            'name' => $norm($row['name'] ?? null),
            'brand' => $norm($row['brand'] ?? null),
            'category' => $norm($row['category'] ?? null),
            'unit' => $norm($row['unit'] ?? null),
            'price' => $norm($row['price'] ?? null),
            'note' => isset($row['note']) && is_string($row['note']) && $row['note'] !== '' ? $row['note'] : null,
            'shortNote' => isset($row['shortNote']) && is_string($row['shortNote']) && $row['shortNote'] !== '' ? $row['shortNote'] : null,
            'image1' => $norm($row['image1'] ?? null),
            'image2' => $norm($row['image2'] ?? null),
        ];
    }

    /**
     * What the cart and orders need for the listed products. Unknown IDs are left out.
     *
     * @param list<string> $ids
     * @return array<array-key, CartProduct> By product ID.
     */
    public function cartProducts(array $ids): array
    {
        if ($ids === []) return [];
        $demo = $this->config->demo();
        $table = $demo ? '[products]' : $this->configuredTable();
        $id = $this->column('ID', 'id', true);
        $code = $this->column('CODE', 'code', true);
        $name = $this->column('NAME', 'name', true);
        $category = $this->column('CATEGORY', 'category') ?? 'NULL';
        $unit = $this->column('UNIT', 'unit') ?? 'NULL';
        $price = $this->priceColumn();
        if ($price !== null && !$demo) {
            $price = "CAST({$price} AS DECIMAL(19, 4))";
        }
        $price = $price === null ? 'NULL' : 'CAST(' . $price . ' AS ' . ($demo ? 'TEXT' : 'NVARCHAR(4000)') . ')';
        $brand = $this->column('BRAND', 'brand') ?? 'NULL';
        $image1 = $demo ? '[image1]' : '[Trade_Image1]';
        $image2 = $demo ? '[image2]' : '[Trade_Image2]';
        $placeholders = implode(', ', array_fill(0, count($ids), '?'));
        $query = $this->database->prepare("SELECT {$id} AS [id], {$code} AS [code], {$name} AS [name], {$brand} AS [brand], {$category} AS [category], {$unit} AS [unit], {$price} AS [price], {$image1} AS [image1], {$image2} AS [image2]
            FROM {$table} WHERE {$id} IN ({$placeholders})");
        $query->execute($ids);
        $norm = static fn (mixed $value): ?string => !is_scalar($value) || trim((string) $value) === '' ? null : trim((string) $value);
        $products = [];
        foreach ($query->fetchAll(PDO::FETCH_ASSOC) as $row) {
            if (!is_array($row)) continue;
            $productId = trim((string) $row['id']);
            $products[$productId] = [
                'id' => $productId,
                'code' => trim((string) $row['code']),
                'name' => $norm($row['name'] ?? null),
                'brand' => $norm($row['brand'] ?? null),
                'category' => $norm($row['category'] ?? null),
                'unit' => $norm($row['unit'] ?? null),
                'price' => $norm($row['price'] ?? null),
                'image1' => $norm($row['image1'] ?? null),
                'image2' => $norm($row['image2'] ?? null),
            ];
        }

        return $products;
    }

    public static function escapeLike(string $value): string
    {
        return strtr($value, ['!' => '!!', '%' => '!%', '_' => '!_', '[' => '![']);
    }

    /** @return list<string> */
    public function types(): array
    {
        return $this->referenceNames('[types]', '[dbo].[Type]', '[Type_Name]');
    }

    /**
     * Product types with how many products belong to each, plus the catalog total.
     *
     * @return array{types: list<string>, typeCounts: list<array{name: string, count: int}>, totalProducts: int}
     */
    public function typeSummary(): array
    {
        $types = $this->types();
        $demo = $this->config->demo();
        $table = $demo ? '[products]' : $this->configuredTable();
        $count = $demo ? 'COUNT(*)' : 'COUNT_BIG(*)';
        $totalQuery = $this->database->query("SELECT {$count} FROM {$table}");
        if ($totalQuery === false) throw new RuntimeException('Unable to count products');
        $totalProducts = (int) $totalQuery->fetchColumn();

        $countsByKey = [];
        $category = $this->column('CATEGORY', 'category');
        if ($category !== null) {
            $groupQuery = $this->database->query(
                "SELECT LTRIM(RTRIM({$category})) AS [name], {$count} AS [total]
                FROM {$table}
                WHERE {$category} IS NOT NULL AND LTRIM(RTRIM({$category})) <> ''
                GROUP BY LTRIM(RTRIM({$category}))"
            );
            if ($groupQuery === false) throw new RuntimeException('Unable to count product types');
            foreach ($groupQuery->fetchAll(PDO::FETCH_ASSOC) as $row) {
                if (!is_array($row) || !is_string($row['name'] ?? null) || $row['name'] === '') continue;
                $key = mb_strtolower($row['name'], 'UTF-8');
                $countsByKey[$key] = ($countsByKey[$key] ?? 0) + (int) ($row['total'] ?? 0);
            }
        }

        $typeCounts = [];
        foreach ($types as $name) {
            $typeCounts[] = [
                'name' => $name,
                'count' => $countsByKey[mb_strtolower($name, 'UTF-8')] ?? 0,
            ];
        }

        return [
            'types' => $types,
            'typeCounts' => $typeCounts,
            'totalProducts' => $totalProducts,
        ];
    }

    /** @return list<string> */
    public function units(): array
    {
        return $this->referenceNames('[units]', '[dbo].[Unit]', '[Unit_Name]');
    }

    /** @return list<string> */
    private function referenceNames(string $demoTable, string $productionTable, string $productionColumn): array
    {
        $table = $this->config->demo() ? $demoTable : $productionTable;
        $column = $this->config->demo() ? '[name]' : $productionColumn;
        $query = $this->database->query("SELECT DISTINCT LTRIM(RTRIM({$column})) AS [name] FROM {$table} WHERE {$column} IS NOT NULL AND LTRIM(RTRIM({$column})) <> '' ORDER BY [name]");
        if ($query === false) throw new RuntimeException('Unable to load product filters');
        $names = [];
        foreach ($query->fetchAll(PDO::FETCH_COLUMN) as $name) {
            if (is_string($name)) $names[] = $name;
        }
        return $names;
    }

    public function exists(string $id): bool
    {
        $table = $this->config->demo() ? '[products]' : $this->configuredTable();
        $column = $this->column('ID', 'id', true);
        $query = $this->database->prepare("SELECT 1 FROM {$table} WHERE {$column} = ?");
        $query->execute([$id]);
        return $query->fetchColumn() !== false;
    }

    /** @return array{code:string,image1:string|null,image2:string|null}|null */
    public function imageState(string $id): ?array
    {
        $table = $this->config->demo() ? '[products]' : $this->configuredTable();
        $idColumn = $this->column('ID', 'id', true);
        $codeColumn = $this->column('CODE', 'code', true);
        $first = $this->config->demo() ? '[image1]' : '[Trade_Image1]';
        $second = $this->config->demo() ? '[image2]' : '[Trade_Image2]';
        $query = $this->database->prepare("SELECT {$codeColumn} AS [code], {$first} AS [image1], {$second} AS [image2] FROM {$table} WHERE {$idColumn} = ?");
        $query->execute([$id]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        if (!is_array($row)) return null;
        $code = trim((string) $row['code']);
        $unique = $this->database->prepare("SELECT COUNT(*) FROM {$table} WHERE {$codeColumn} = ?");
        $unique->execute([$code]);
        if ((int) $unique->fetchColumn() !== 1) throw new RuntimeException('Product code is not unique');
        return ['code' => $code, 'image1' => $row['image1'] === null || $row['image1'] === '' ? null : (string) $row['image1'], 'image2' => $row['image2'] === null || $row['image2'] === '' ? null : (string) $row['image2']];
    }

    /** @return array{maxLength: int, utf16: bool} */
    public function imageColumnSpec(int $slot): array
    {
        if (!in_array($slot, [1, 2], true)) throw new RuntimeException('Invalid image slot');
        if (isset($this->imageColumnSpecs[$slot])) {
            return $this->imageColumnSpecs[$slot];
        }
        if ($this->config->demo()) {
            return $this->imageColumnSpecs[$slot] = ['maxLength' => self::DEFAULT_MAX_IMAGE_URL_LENGTH, 'utf16' => false];
        }

        $schema = $this->config->value('DB_PRODUCT_SCHEMA', 'dbo');
        $table = $this->config->value('DB_PRODUCT_TABLE', 'Trade');
        $column = 'Trade_Image' . $slot;
        $query = $this->database->prepare(
            'SELECT DATA_TYPE, CHARACTER_MAXIMUM_LENGTH
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?'
        );
        $query->execute([$schema, $table, $column]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        if (is_array($row)) {
            $dataType = strtolower((string) ($row['DATA_TYPE'] ?? 'varchar'));
            $utf16 = in_array($dataType, ['nvarchar', 'nchar'], true);
            $rawLength = isset($row['CHARACTER_MAXIMUM_LENGTH']) ? (int) $row['CHARACTER_MAXIMUM_LENGTH'] : 0;
            if ($rawLength === -1) {
                return $this->imageColumnSpecs[$slot] = ['maxLength' => self::MAX_URL_CAP, 'utf16' => $utf16];
            }
            if ($rawLength > 0) {
                return $this->imageColumnSpecs[$slot] = ['maxLength' => min($rawLength, self::MAX_URL_CAP), 'utf16' => $utf16];
            }
        }

        $fallback = $this->database->prepare('SELECT COL_LENGTH(?, ?)');
        $fallback->execute([$schema . '.' . $table, $column]);
        $bytes = $fallback->fetchColumn();
        if (is_numeric($bytes)) {
            $byteLength = (int) $bytes;
            if ($byteLength === -1) {
                return $this->imageColumnSpecs[$slot] = ['maxLength' => self::MAX_URL_CAP, 'utf16' => false];
            }
            if ($byteLength > 0) {
                return $this->imageColumnSpecs[$slot] = ['maxLength' => min($byteLength, self::MAX_URL_CAP), 'utf16' => false];
            }
        }

        return $this->imageColumnSpecs[$slot] = ['maxLength' => self::DEFAULT_MAX_IMAGE_URL_LENGTH, 'utf16' => false];
    }

    /**
     * @param list<string>|null $candidates
     * @return array{code:string,slot:int}|null
     */
    public function findImagePath(string $path, ?array $candidates = null): ?array
    {
        $table = $this->config->demo() ? '[products]' : $this->configuredTable();
        $codeColumn = $this->column('CODE', 'code', true);
        $first = $this->config->demo() ? '[image1]' : '[Trade_Image1]';
        $second = $this->config->demo() ? '[image2]' : '[Trade_Image2]';
        $values = $candidates ?? [ProductImage::shortPath($path), ProductImage::oldPath($path)];
        $values = array_values(array_unique(array_filter($values, static fn (string $v): bool => $v !== '')));
        if ($values === []) return null;
        $placeholders = implode(', ', array_fill(0, count($values), '?'));
        $query = $this->database->prepare("SELECT {$codeColumn} AS [code], {$first} AS [image1], {$second} AS [image2] FROM {$table} WHERE {$first} IN ({$placeholders}) OR {$second} IN ({$placeholders})");
        $query->execute([...$values, ...$values]);
        foreach ($query->fetchAll(PDO::FETCH_ASSOC) as $row) {
            if (!is_array($row) || !is_string($row['code'] ?? null)) continue;
            if (in_array($row['image1'] ?? null, $values, true)) return ['code' => trim($row['code']), 'slot' => 1];
            if (in_array($row['image2'] ?? null, $values, true)) return ['code' => trim($row['code']), 'slot' => 2];
        }
        return null;
    }

    /**
     * The public image check. The first part of the path is the product's folder, so read that product's row
     * by its code (the primary key in the real table) instead of searching both image columns of every row.
     * A file can only be served from its own product's folder, so no other row could make the answer yes.
     *
     * @param list<string> $candidates
     * @return array{code:string,slot:int}|null
     */
    public function findImageInProductFolder(string $path, array $candidates): ?array
    {
        $short = ProductImage::shortPath($path);
        $slash = strpos($short, '/');
        if ($slash === false || $slash === 0) return null;
        $folder = substr($short, 0, $slash);
        $code = rawurldecode($folder);
        try {
            if (ProductImage::folder($code) !== $folder) return null;
        } catch (\InvalidArgumentException) {
            return null;
        }
        $values = array_values(array_unique(array_filter($candidates, static fn (string $v): bool => $v !== '')));
        if ($values === []) return null;
        $table = $this->config->demo() ? '[products]' : $this->configuredTable();
        $codeColumn = $this->column('CODE', 'code', true);
        $first = $this->config->demo() ? '[image1]' : '[Trade_Image1]';
        $second = $this->config->demo() ? '[image2]' : '[Trade_Image2]';
        $query = $this->database->prepare("SELECT {$codeColumn} AS [code], {$first} AS [image1], {$second} AS [image2] FROM {$table} WHERE {$codeColumn} = ?");
        $query->execute([$code]);
        foreach ($query->fetchAll(PDO::FETCH_ASSOC) as $row) {
            if (!is_array($row) || !is_string($row['code'] ?? null) || trim($row['code']) !== $code) continue;
            if (in_array($row['image1'] ?? null, $values, true)) return ['code' => $code, 'slot' => 1];
            if (in_array($row['image2'] ?? null, $values, true)) return ['code' => $code, 'slot' => 2];
        }
        return null;
    }

    public function updateImage(string $id, string $code, int $slot, ?string $expected, ?string $path): bool
    {
        $table = $this->config->demo() ? '[products]' : $this->configuredTable();
        $idColumn = $this->column('ID', 'id', true);
        $codeColumn = $this->column('CODE', 'code', true);
        if (!in_array($slot, [1, 2], true)) throw new RuntimeException('Invalid image slot');
        $column = $this->config->demo() ? '[image' . $slot . ']' : '[Trade_Image' . $slot . ']';
        $condition = $expected === null ? "({$column} IS NULL OR {$column} = '')" : "{$column} = ?";
        $query = $this->database->prepare("UPDATE {$table} SET {$column} = ? WHERE {$idColumn} = ? AND {$codeColumn} = ? AND {$condition}");
        $params = [$path, $id, $code];
        if ($expected !== null) $params[] = $expected;
        $query->execute($params);
        return $query->rowCount() === 1;
    }

    /** @return array{note: string|null}|null */
    public function note(string $id, bool $short = false): ?array
    {
        $table = $this->config->demo() ? '[products]' : $this->configuredTable();
        $idColumn = $this->column('ID', 'id', true);
        $column = $this->config->demo() ? ($short ? '[short_note]' : '[note]') : ($short ? 'CAST([Trade_Note_Sort] AS NVARCHAR(MAX))' : 'CAST([Trade_Note] AS NVARCHAR(MAX))');
        $query = $this->database->prepare("SELECT {$column} AS [note] FROM {$table} WHERE {$idColumn} = ?");
        $query->execute([$id]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        return is_array($row) ? ['note' => $row['note'] === null ? null : (string) $row['note']] : null;
    }

    /**
     * How many characters the short note may have: the size of its own column, since a longer text
     * cannot be saved. The size is read from the database, which may differ between installations.
     */
    public function shortNoteLimit(): int
    {
        if ($this->config->demo()) return 255;
        $query = $this->database->prepare('SELECT CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?');
        $query->execute([$this->config->value('DB_PRODUCT_SCHEMA', 'dbo'), $this->config->value('DB_PRODUCT_TABLE', 'Trade'), 'Trade_Note_Sort']);
        $length = (int) $query->fetchColumn();
        // -1 is a column with no size limit; nothing found is the usual 255.
        if ($length === -1) return self::NOTE_LIMIT;

        return $length > 0 ? min($length, self::NOTE_LIMIT) : 255;
    }

    public function updateNote(string $id, ?string $expected, string $note, bool $short = false): bool
    {
        $demo = $this->config->demo();
        $table = $demo ? '[products]' : $this->configuredTable();
        $idColumn = $this->column('ID', 'id', true);
        $column = $demo ? ($short ? '[short_note]' : '[note]') : ($short ? '[Trade_Note_Sort]' : '[Trade_Note]');
        $condition = $expected === null ? "{$column} IS NULL" : ($demo ? "{$column} = ?" : "CAST({$column} AS NVARCHAR(MAX)) COLLATE Latin1_General_100_BIN2 = CAST(? AS NVARCHAR(MAX)) COLLATE Latin1_General_100_BIN2 AND DATALENGTH(CAST({$column} AS NVARCHAR(MAX))) = DATALENGTH(CAST(? AS NVARCHAR(MAX)))");
        $parameters = [$note, $id];
        if ($expected !== null) { $parameters[] = $expected; if (!$demo) $parameters[] = $expected; }
        $query = $this->database->prepare("UPDATE {$table} SET {$column} = ? WHERE {$idColumn} = ? AND {$condition}");
        $query->execute($parameters);
        return $query->rowCount() === 1;
    }

    public function hasMultiLevelPrices(): bool
    {
        if ($this->config->demo()) {
            return true;
        }
        $column = $this->column('PRICE', 'price');

        return $column !== null && strcasecmp($column, '[Sale_Price1]') === 0;
    }

    /**
     * Reads the prices of one product across levels 1 to 4 (or level 1 alone when the configured price column
     * is not Sale_Price1). Returns null when the product does not exist.
     *
     * @return array<int, string|null>|null
     */
    public function prices(string $id): ?array
    {
        $demo = $this->config->demo();
        $table = $demo ? '[products]' : $this->configuredTable();
        $idColumn = $this->column('ID', 'id', true);
        $levels = $this->hasMultiLevelPrices() ? self::PRICE_LEVELS : [1];
        $cast = $demo ? 'TEXT' : 'NVARCHAR(4000)';
        $selects = [];
        foreach ($levels as $level) {
            $column = $this->forPriceLevel($level)->priceColumn();
            if ($column === null) {
                $selects[] = "NULL AS [p{$level}]";
                continue;
            }
            $expr = $demo ? "CAST({$column} AS {$cast})" : "CAST(CAST({$column} AS DECIMAL(19, 4)) AS {$cast})";
            $selects[] = "{$expr} AS [p{$level}]";
        }
        $query = $this->database->prepare('SELECT ' . implode(', ', $selects) . " FROM {$table} WHERE {$idColumn} = ?");
        $query->execute([$id]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        if (!is_array($row)) {
            return null;
        }
        $prices = [];
        foreach ($levels as $level) {
            $raw = $row['p' . $level] ?? null;
            $prices[$level] = !is_scalar($raw) || trim((string) $raw) === '' ? null : trim((string) $raw);
        }

        return $prices;
    }

    /** Whether the price column for this level accepts NULL in SQL Server (always true in demo SQLite). */
    public function priceColumnNullable(int $level): bool
    {
        if ($this->config->demo()) {
            return true;
        }
        $column = $this->forPriceLevel($level)->priceColumn();
        if ($column === null) {
            return true;
        }
        $rawName = trim($column, '[]');
        $query = $this->database->prepare(
            'SELECT IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?'
        );
        $query->execute([
            $this->config->value('DB_PRODUCT_SCHEMA', 'dbo'),
            $this->config->value('DB_PRODUCT_TABLE', 'Trade'),
            $rawName,
        ]);
        $nullable = $query->fetchColumn();

        return is_string($nullable) && strcasecmp(trim($nullable), 'YES') === 0;
    }

    public function updatePrice(string $id, ?string $expected, ?string $price): bool
    {
        $demo = $this->config->demo();
        $table = $demo ? '[products]' : $this->configuredTable();
        $idColumn = $this->column('ID', 'id', true);
        $priceColumn = $this->priceColumn();
        if ($priceColumn === null) {
            throw new RuntimeException('Missing configuration: DB_PRODUCT_PRICE');
        }
        $condition = $expected === null
            ? ($demo ? "({$priceColumn} IS NULL OR {$priceColumn} = '')" : "{$priceColumn} IS NULL")
            : ($demo ? "{$priceColumn} = ?" : "CAST({$priceColumn} AS DECIMAL(19, 4)) = CAST(? AS DECIMAL(19, 4))");
        $query = $this->database->prepare("UPDATE {$table} SET {$priceColumn} = ? WHERE {$idColumn} = ? AND {$condition}");
        $parameters = [$price, $id];
        if ($expected !== null) $parameters[] = $expected;
        $query->execute($parameters);
        return $query->rowCount() === 1;
    }

    /** The same repository reading the prices of another level. A level out of range is level 1. */
    public function forPriceLevel(int $level): self
    {
        $copy = clone $this;
        $copy->priceLevel = $level >= 1 && $level <= 4 ? $level : 1;

        return $copy;
    }

    /**
     * The column that holds the price at this level: Sale_Price1 to Sale_Price4 (price, price2 to price4 in the demo).
     * A price column set to something other than Sale_Price1 has no levels and is used as it is. The name is built from
     * a number between 1 and 4 and nothing else.
     */
    private function priceColumn(): ?string
    {
        $column = $this->column('PRICE', 'price');
        if ($column === null || $this->priceLevel === 1) {
            return $column;
        }
        if ($this->config->demo()) {
            return '[price' . $this->priceLevel . ']';
        }

        return strcasecmp($column, '[Sale_Price1]') === 0 ? '[Sale_Price' . $this->priceLevel . ']' : $column;
    }

    private function column(string $setting, string $demoColumn, bool $required = false): ?string
    {
        $key = 'DB_PRODUCT_' . $setting;
        $defaults = ['ID' => 'Trade_Id', 'CODE' => 'Trade_Id', 'NAME' => 'Trade_Name', 'BARCODE' => '', 'CATEGORY' => 'Type_Name', 'UNIT' => 'Unit_Name', 'PRICE' => 'Sale_Price1', 'BRAND' => 'Brand_NAME'];
        $name = $this->config->demo() ? $demoColumn : $this->config->value($key, $defaults[$setting] ?? '');
        if ($required && $name === '') throw new RuntimeException('Missing configuration: ' . $key);

        return $name === '' ? null : self::identifier($name);
    }

    private function configuredTable(): string
    {
        $schema = $this->config->value('DB_PRODUCT_SCHEMA', 'dbo');
        $table = $this->config->value('DB_PRODUCT_TABLE', 'Trade');
        if ($schema === '' || $table === '') throw new RuntimeException('Missing product table configuration');
        return self::identifier($schema) . '.' . self::identifier($table);
    }

    private static function identifier(string $name): string
    {
        if (mb_strlen($name) > 128 || preg_match('/[\x00-\x1F]/', $name)) {
            throw new RuntimeException('Invalid SQL identifier');
        }

        return '[' . str_replace(']', ']]', $name) . ']';
    }
}
