<?php

declare(strict_types=1);

namespace App\Services;

use PDO;
use App\Models\WebsiteImageRepository;
use Throwable;

/** Removes an uploaded website image from storage once no row of any website image table uses it. */
final readonly class WebsiteImageCleanup
{
    public function __construct(
        private PDO $db,
        private bool $demo,
        private ProductImage $images,
        private WebsiteImageUrl $urls,
    ) {
    }

    /**
     * Call after the database change is saved. A failure never undoes that change; the file just stays in storage.
     *
     * @param string $stored The Image_Url value that the deleted or changed row had before.
     */
    public function removeIfUnused(string $collection, string $stored): void
    {
        // External links and values this system cannot map to its own storage have no file to remove.
        $filename = $this->urls->parseManagedFilename($collection, $stored);
        if ($filename === null) return;

        try {
            if ($this->isUsed($collection, $filename)) return;
            $path = $this->images->path($collection, 1, $collection . '/' . $filename);
            if (!is_link($path) && is_file($path) && !@unlink($path)) {
                error_log('Website image file could not be removed from ' . $collection);
            }
        } catch (Throwable $error) {
            error_log('Website image cleanup skipped for ' . $collection . ': ' . $error::class);
        }
    }

    /**
     * Deliberately broader than the public image check: any address form that names the file keeps it,
     * including another origin, another letter case and a link pasted into another menu.
     */
    private function isUsed(string $collection, string $filename): bool
    {
        $pattern = '~(?:\A|[/=])' . preg_quote($collection . '/' . $filename, '~') . '(?:\z|[?&#])~iu';
        $bareName = mb_strtolower($filename, 'UTF-8');
        foreach (array_keys(WebsiteImageRepository::COLLECTIONS) as $other) {
            foreach (WebsiteImageRepository::for($this->db, $this->demo, $other)->imageValues() as $value) {
                $value = trim($value);
                if (preg_match($pattern, $value) === 1 || preg_match($pattern, rawurldecode($value)) === 1) return true;
                // A bare file name only points into the storage folder of its own menu.
                if ($other === $collection && WebsiteImageUrl::hasBareFilenames($collection)
                    && mb_strtolower($value, 'UTF-8') === $bareName) return true;
            }
        }

        return false;
    }
}
