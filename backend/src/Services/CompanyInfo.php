<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Config;

/**
 * Who the shop is, for the printed order and the foot of the shop's pages. Nothing is kept in the code; each part is
 * set in the .env, and with none set there is nothing to show.
 */
final class CompanyInfo
{
    /** @return array{name: string, address: string, taxId: string, phone: string}|null */
    public static function read(Config $config): ?array
    {
        $company = [
            'name' => mb_substr(trim($config->value('COMPANY_NAME')), 0, 200),
            'address' => mb_substr(trim($config->value('COMPANY_ADDRESS')), 0, 500),
            'taxId' => mb_substr(trim($config->value('COMPANY_TAX_ID')), 0, 50),
            'phone' => mb_substr(trim($config->value('COMPANY_PHONE')), 0, 100),
        ];

        return implode('', $company) === '' ? null : $company;
    }
}
