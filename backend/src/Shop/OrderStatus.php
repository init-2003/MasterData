<?php

declare(strict_types=1);

namespace App\Shop;

/** Thai names for Doc_Sts, following the reference shop. Other codes keep the name saved with the order. */
final class OrderStatus
{
    public static function label(string $status, string $saved): string
    {
        return match (true) {
            $status === '3' => 'ออกใบเสร็จแล้ว',
            $status === '4' => 'ยกเลิก',
            $status === '2' => 'ส่งเตรียมใบเสร็จ',
            // The shop takes no payment here, so an order other programs left waiting for it reads as in progress.
            in_array($status, ['', '0', '1'], true) => 'กำลังดำเนินการ',
            default => $saved !== '' ? $saved : 'กำลังดำเนินการ',
        };
    }
}
