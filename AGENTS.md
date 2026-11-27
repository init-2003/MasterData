# SPTC. Master Data

คู่มือสำหรับผู้ช่วยเขียนโค้ดและผู้พัฒนา อ้างอิงจากโค้ดปัจจุบัน ถ้าเอกสารกับโค้ดไม่ตรงกัน ให้ถือโค้ดเป็นหลักแล้วแก้เอกสาร

- อ่าน [design.md](design.md) ก่อนแก้หน้าจอ
- ดูวิธีติดตั้ง ตั้งค่า และ deploy ใน [README.md](README.md)

## ขอบเขตระบบ

ระบบมี 2 เว็บ และ API กลาง 1 ชุด หน้าจอและข้อความถึงผู้ใช้เป็นภาษาไทย

| ส่วน | ทำอะไรได้ |
| --- | --- |
| **Admin Console** (ต้อง Login) | ดูและค้นหาสินค้า แก้ราคาขาย คำอธิบาย คำอธิบายโดยย่อ และรูปสินค้า 2 ช่อง จัดการภาพเว็บไซต์ 4 เมนู |
| **หน้าลูกค้า** (ไม่ต้อง Login) | ภาพสไลด์ โปรโมชัน แถวสินค้าตามประเภท และแคตตาล็อกสินค้าพร้อมราคาและรายละเอียด |

- การแก้ข้อมูลชนิดอื่น การแก้โครงสร้างฐานข้อมูล หรือการเพิ่มโมดูล ต้องมีคำขอโดยตรง
- หน้าลูกค้ายังไม่มี Login ของลูกค้า และยังไม่แสดงหรือกรองภาพตามระดับลูกค้า

## โครงสร้าง

```text
frontend/
  admin/            หน้า Admin Console (build ลง public/admin/)
  customer/         หน้าลูกค้า (build ลง public/customer/)
  shared/           format.js, api-base.js และโลโก้ชุดเดียวที่ใช้ร่วมกัน
  tests/            Vitest: tests/admin, tests/customer
backend/
  routes/           admin.php, customer.php
  src/Core/         Api (รับคำขอ), Config, Database
  src/Controllers/  Admin/, Customer/
  src/Models/       repository ของฐานข้อมูล
  src/Services/     Login, Session, รูปสินค้าและภาพเว็บไซต์
  src/Middleware/   Cors, Csrf, HostGuard
  bin/              seed-demo, create-demo-user, check-database, migrate-image-paths
  tests/            Pest
database/           demo.sql (SQLite) และสคริปต์สิทธิ์หรือ index ของ SQL Server
deploy/             router.php, start-local.ps1, ตัวอย่างค่าตั้ง Apache
public/api/         จุดเข้า API จุดเดียว (index.php)
public/admin/, public/customer/   ผลลัพธ์ build + web.config และ .htaccess
```

ใน `public/admin/` และ `public/customer/` Git ติดตามเฉพาะ `web.config` และ `.htaccess` ส่วน `index.html`, `assets/` และ `theme-init.js` มาจากการ build จึงต้อง build ทุกครั้งที่ deploy

### Admin frontend (`frontend/admin/src/`)

| ตำแหน่ง | หน้าที่ |
| --- | --- |
| `store/app-model.js` | รวมสถานะแอปจาก toast, auth, product และสถานะ sidebar |
| `store/store.js` | ทำให้สถานะข้างต้นแจ้ง React เมื่อค่าเปลี่ยน |
| `store/product/` | `catalog` (รายการ ค้นหา แบ่งหน้า), `detail` (แผงรายละเอียดและการบันทึก), `notes` (คำอธิบาย), `images` (รูป 2 ช่องและฉบับร่าง), `context` (ตัวแปรที่ใช้ร่วมกัน) ประกอบใน `product.js` |
| `routes/website-image-menus.js` | รายชื่อและลำดับเมนูภาพเว็บไซต์ |
| `components/WebsiteImage*.jsx` | หน้าจอจัดการภาพที่ทั้ง 4 เมนูใช้ร่วมกัน |
| `styles/` | `global.css` import ไฟล์ใน `areas/` ตามลำดับ แก้สไตล์ในไฟล์ของส่วนนั้น |
| `utils/theme.js` | ธีมสว่าง มืด และตามเครื่อง ใช้คู่กับ `admin/public/theme-init.js` (คีย์ `sptc.theme` ต้องตรงกัน) |

### Customer frontend (`frontend/customer/src/`)

| ตำแหน่ง | หน้าที่ |
| --- | --- |
| `App.jsx` | หัวเว็บ แถบหมวด หน้าแรก หน้ารายการ และแผงรายละเอียด |
| `services/use-notice.js` | ข้อความสั้นใต้ปุ่มบนหัวเว็บ ใช้กับปุ่มที่ยังไม่มีระบบรองรับ รวมปุ่มตะกร้าบนการ์ดสินค้า |
| `services/route.js`, `services/use-route.js` | อ่านและเขียนมุมมองจากส่วนหลัง `?` ของที่อยู่ (`view`, `type`, `q`, `page`, `product`) ผ่าน History API และคืนตำแหน่งเลื่อนตอนย้อนกลับ ไม่มีไลบรารี router |
| `config/storefront.js` | ข้อความแถบประกาศ ประเภทของแถวสินค้า จำนวนต่อแถว และเวลาเลื่อนภาพสไลด์ (แก้แล้วต้อง build ใหม่) |
| `components/` | `CarouselSection`, `Rail` (แถวเลื่อน), `CampaignRail`, `ProductRow`, `ProductCard`, `ProductImage` (รูปสำรอง), `ProductDetailModal`, `BackToTop`, `WelcomePopup` (แบนเนอร์ต้อนรับจาก `promoBanner` แบบ pop-up), `Breadcrumb`, `RouteLink` (ลิงก์เปลี่ยนมุมมอง), `HeaderActions` (ปุ่มเข้าสู่ระบบและตะกร้าที่ยังไม่มีระบบรองรับ) |

สมาชิกของ store ใช้ `this` อ้างถึงสถานะรวมทั้งแอป เมื่อรวมส่วนต่าง ๆ ให้คัดลอกด้วย property descriptor เพื่อให้ getter ยังคำนวณสด

## Domain และการเชื่อมต่อ

| Domain ตัวอย่าง | ชี้ไปที่ |
| --- | --- |
| `example.com`, `www.example.com` | `public/customer/` (static) |
| `admin.example.com` | `public/admin/` (static) |
| `api.example.com` | `public/api/` (PHP) |

- หน้าเว็บรู้ที่อยู่ API จาก `VITE_API_BASE_URL` ตอน build ถ้าเว้นว่าง `shared/utils/api-base.js` จะเดาจาก hostname และ CSP `connect-src` กำหนดตอน build
- เครื่องพัฒนาใช้ `shop.localhost`, `admin.localhost`, `api.localhost` ผ่าน `deploy/router.php` ถ้าเพิ่มไฟล์ static นอก `assets/` ต้องเพิ่มใน router ด้วย (ตอนนี้มี `theme-init.js` ฝั่ง admin)
- `HostGuard` ตรวจ `API_HOSTS`, `ADMIN_HOSTS`, `CUSTOMER_HOSTS` เมื่อมีการตั้งค่า โดย host ที่ไม่อยู่ในรายการจะได้ `404`
- `Cors` อนุญาต origin ตาม `ADMIN_ORIGINS` และ `CUSTOMER_ORIGINS` แบบตรงตัว ฝั่ง admin ส่ง cookie ได้ ฝั่งลูกค้ารับเฉพาะ `GET`

## API

path ขึ้นต้นตาม `APP_BASE_PATH` ถ้ามีการตั้งค่า ฝั่ง admin และลูกค้าตอบเป็น JSON ยกเว้นคำขอรูป ข้อผิดพลาดมีรูปแบบ `{ "error": "<code>" }`

เพิ่ม action ใหม่ที่ไฟล์ใน `backend/routes/` ที่เดียว ในรูปแบบ `action => [HTTP method, controller, handler]` โดย controller ฝั่ง admin รับ `(Config, Session)` และฝั่งลูกค้ารับ `(Config)` มี `RoutesTest.php` ตรวจว่าทุก route เรียกได้ ถ้า action ไม่มีจะได้ `404` ถ้า method ผิดจะได้ `405`

### Admin: `/admin/<action>`

ทุก action ยกเว้น `session`, `login` และ `logout` ต้องเข้าสู่ระบบ ทุก `POST` (รวม `login` และ `logout`) ต้องส่ง `X-CSRF-Token`

| Method และ action | การทำงาน |
| --- | --- |
| `GET session` | `{ user, csrf, demo }` โดย `user` เป็น `{ username }` หรือ `null` |
| `POST login` | JSON `{ username, password }` คืน session ชุดใหม่ |
| `POST logout` | ออกจากระบบและคืน session ใหม่ |
| `GET products` | `q`, `type`, `unit`, `page`, `pageSize` (ค่าเริ่มต้น 50 สูงสุด 500) คืน `{ items, page, pageSize, total, totalPages }` |
| `GET product-types`, `product-units` | ชื่อประเภทและหน่วยจาก `dbo.Type`, `dbo.Unit` |
| `GET product-note`, `product-short-note` | อ่านคำอธิบาย (`id`) |
| `POST update-product-note`, `update-product-short-note` | `{ id, expectedNote, note }` สูงสุด 4,000 และ 255 ตัวอักษร |
| `POST update-price` | `{ id, expectedPrice, price }` |
| `GET product-images`, `product-image` | สถานะรูปสองช่อง (`id`) และไฟล์รูป (`id`, `slot`) |
| `POST upload-product-image` | multipart `id`, `slot`, `expected`, `image` |
| `POST save-product-image-url` | `{ id, slot, expected, imageUrl }` |
| `POST delete-product-image` | `{ id, slot, expected }` |
| `GET website-images`, `website-image` | รายการและรูปตัวอย่าง (`collection=...`) รายการคืน `{ items, config }` |
| `POST save-website-image` | multipart: `title`, `active`, `source` (`upload` หรือ `url`), `image` หรือ `imageUrl`, และ `level` สำหรับ `promotion-level` ลิงก์เมื่อกดภาพส่งใน `linkUrl` (ไม่บังคับ ไม่ส่ง field คือคงค่าเดิม ส่งค่าว่างคือลบ) ถ้าแก้ไขส่ง `id`, `expected` ด้วย |
| `POST reorder-website-images` | JSON `{ items: [{ id, revision }], level? }` ต้องส่งครบทุกแถวของเมนู (หรือของระดับนั้น) และมีอย่างน้อย 2 แถว |
| `POST set-website-image-active`, `delete-website-image` | form `id`, `expected` (และ `active` เมื่อเปิดปิด) |

การแก้ไขทุกชนิดตรวจค่าเดิมก่อนบันทึก (`expectedPrice`, `expectedNote`, `expected`, `revision`) ถ้ามีคนแก้ก่อนจะได้ `409` (`price_changed`, `note_changed`, `image_changed`, `image_conflict`) ห้ามเอาการตรวจนี้ออก

### ลูกค้า: `/customer/<action>` (เปิดสาธารณะ)

| `GET` | การทำงาน |
| --- | --- |
| `storefront` | `carousel`, `promoBanner`, `promoSale` เฉพาะรายการที่เปิดการแสดง ไม่รวม `promotion-level` แต่ละรายการมี `linkUrl` เป็นลิงก์เว็บ หรือ `null` |
| `catalog` | `q`, `type`, `unit`, `page`, `pageSize` (ค่าเริ่มต้น 24 สูงสุด 60) และตัวเลือก `sort=images-first` (สินค้าที่บันทึกรูปไว้ขึ้นก่อน) กับ `excludeLowPrice=1` (ตัดราคาไม่เกิน 1 บาท มีผลกับ `total` ด้วย) ค่าอื่นได้ `422` แต่ละรายการมี `brand` ด้วย |
| `catalog/filters` | ประเภทและหน่วย |
| `catalog/item` | รายละเอียดสินค้า (`id`) รวมคำอธิบายและรูป |

ข้อมูลทุกอย่างในส่วนนี้ใครก็อ่านได้ ก่อนเพิ่ม field ให้ตรวจว่าเปิดเผยได้ ห้ามส่ง `Cost_Price`, `Commission` และ `Sale_Price2`–`Sale_Price5`

### รูปสาธารณะ (ไม่ใช้ session)

- `/product-images/<รหัสสินค้า>/<ชื่อไฟล์>` ให้เฉพาะไฟล์ที่ `Trade_Image1` หรือ `Trade_Image2` อ้างอิงอยู่
- `/website-images/<collection>/<ชื่อไฟล์>` ให้เฉพาะรายการที่ `Is_Active = 1`
- ลิงก์รูปแบบเก่า `?path=` และ `?website-image=` ยังรองรับ
- รูปสาธารณะตอบ `Cache-Control: public, no-cache` พร้อม `ETag` (จากเวลาแก้ไขและขนาดไฟล์) ผ่าน `PublicImageResponse` เบราว์เซอร์ต้องถามก่อนใช้ทุกครั้ง ถ้ารูปไม่เปลี่ยนได้ `304` โดยตรวจฐานข้อมูลก่อนเสมอ รูปที่ถูกปิดหรือไม่มีการอ้างอิงแล้วจึงได้ `404`
- ห้ามเปลี่ยนเป็นแคชระยะยาว เพราะชื่อไฟล์รูปสินค้าที่ถูกลบแล้วถูกใช้กับรูปใหม่ได้ ส่วน JSON ข้อผิดพลาด และรูปผ่าน `/admin/` ยังเป็น `no-store`

## การยืนยันตัวตนและความปลอดภัย

- บัญชี admin มาจาก `dbo.System_Access` เทียบ `SUser` ตาม collation ของฐาน และเทียบ `SPass` แบบตรงตัวใน SQL Server คืนเฉพาะชื่อผู้ใช้ ห้ามส่งรหัสผ่านออกทาง API หรือเขียนลง log
- ชื่อผู้ใช้และรหัสผ่านยาวไม่เกิน 50 ตัวอักษร
- จำกัดความถี่ Login ในช่วง 5 นาที: 25 ครั้งต่อ IP, 5 ครั้งต่อบัญชีและ IP, 15 ครั้งต่อบัญชี เกินแล้วได้ `429` พร้อม `Retry-After`
- cookie ของ session ชื่อ `SPTCMASTER` เป็น HttpOnly จำกัดที่ path `/admin` เปลี่ยน Session ID เมื่อ Login และ Logout และหมดอายุเมื่อไม่ใช้งาน 30 นาที
- ค่าจากผู้ใช้ต้องส่งเข้า SQL ด้วย prepared statement เท่านั้น
- ค่าลับอยู่ใน `.env` นอก document root ชื่อค่าตั้งดูจาก `.env.example`
- repository บน GitHub เปิดเป็น public (ตรวจเมื่อ 26 พ.ย. 2026) ห้ามใส่รหัสผ่าน ที่อยู่เซิร์ฟเวอร์จริง หรือข้อมูลลูกค้าลงในโค้ดและเอกสาร

## ฐานข้อมูล

ฐานจริงคือ SQL Server `DBITManagement` โหมด `APP_MODE=demo` ใช้ SQLite ใน `var/demo/`

| ตาราง | การใช้งาน |
| --- | --- |
| `dbo.Trade` | สินค้า: `Trade_Id` (คีย์และรหัส), `Trade_Name`, `Brand_NAME` (แบรนด์ ส่งให้แคตตาล็อกลูกค้า ตั้งคอลัมน์ด้วย `DB_PRODUCT_BRAND`), `Type_Name`, `Unit_Name`, `Sale_Price1`, `Trade_Note`, `Trade_Note_Sort` (คำอธิบายโดยย่อ), `Trade_Image1`, `Trade_Image2` การจับคู่คอลัมน์หลักตั้งใน `.env` |
| `dbo.Type`, `dbo.Unit` | ตัวเลือกกรอง |
| `dbo.System_Access` | บัญชี admin |
| `dbo.Customer` | อ่าน `Customer_Lavel` (รหัสระดับ) และ `Customer_Type` (ชื่อระดับ) สำหรับเมนูโปรโมชันตามระดับ |
| `dbo.Web_Promo_WelCome` | เมนู "แบนเนอร์ต้อนรับ" (`promo-banner`) และ `promoBanner` บนหน้าลูกค้า |
| `dbo.Web_Promo_Sale` | เมนู "โปรโมชันลดราคา" (`promo-sale`) |
| `dbo.Web_Carousel` | เมนู "ภาพสไลด์" (`carousel`) |
| `dbo.Web_Promotion_Level` | เมนู "โปรโมชันตามระดับ" (`promotion-level`) |

ชื่อ `Customer_Lavel` และ `Web_Promo_WelCome` สะกดตามฐานจริง ห้ามแก้ตัวสะกด

- ค่าสินค้าส่งออกเป็น string หรือ `null` ผลลัพธ์ฝั่ง admin มี `id`, `code`, `name`, `barcode`, `category`, `unit`, `price` ตารางจริงไม่มีคอลัมน์บาร์โค้ดแยก (`DB_PRODUCT_BARCODE` เว้นว่าง)
- ตารางภาพเว็บไซต์ตั้งค่าที่ `WebsiteImageRepository::COLLECTIONS` และสร้างด้วย `WebsiteImageRepository::for()`
  - ที่อยู่ของภาพ ทั้งไฟล์ที่อัปโหลดและลิงก์ภาพ บันทึกเป็นลิงก์เต็มใน `Image_Url` และอ่านจากคอลัมน์นี้คอลัมน์เดียว ห้ามใช้คอลัมน์ลิงก์เป็นที่อยู่ภาพ แถวที่ `Image_Url` ว่างไม่แสดงบนหน้าลูกค้า และต้องใส่รูปก่อนจึงบันทึกได้
  - ลิงก์เมื่อลูกค้ากดภาพ บันทึกใน `Link_Url` ยกเว้น `Web_Carousel` ซึ่งใช้ `Btn1_Link` (ไม่ใช้ `Btn1_Text` และคอลัมน์ปุ่มที่ 2)
  - ลิงก์เมื่อกดภาพต้องเป็น `http` หรือ `https` ที่รูปแบบถูกต้อง ไม่มีชื่อผู้ใช้ในลิงก์ ตรวจทั้งตอนบันทึกและตอนส่งให้หน้าลูกค้า เพราะระบบอื่นอาจเขียนตารางเหล่านี้ได้ รหัสผิดพลาดคือ `invalid_link_url` และ `link_url_too_long`
- `Web_Promotion_Level` มีกติกาแยกใน `PromotionLevelImageRepository`
  - แต่ละแถวมีระดับเดียว บันทึก `Customer_Lavel` และชื่อลง `Level_Name` โดยระดับต้องมีใน `dbo.Customer`
  - แถวจากระบบเดิมที่ `Image_Url` มีเฉพาะชื่อไฟล์ยังอ่านได้ ถ้าบันทึกโดยไม่เปลี่ยนรูปจะคงค่าเดิม การอัปโหลดใหม่บันทึกลิงก์เต็ม
  - คำอธิบายเก็บใน `Remark` และไม่บังคับกรอก
  - เปิดปิดด้วย `Is_Active` ไม่ใช้คอลัมน์ `Status`
  - `Sort_Order` นับแยกตามระดับ
- `dbo.Customer.Cus_User` ที่ไม่ว่างต้องไม่ซ้ำ ตาม filtered unique index ใน `database/customer-user-unique.sql`
- บัญชีบริการให้ใช้สิทธิ์ตาม `database/grant-read.sql`, `grant-price-update.sql` และ `website-images.sql` เมื่อเพิ่มคอลัมน์หรือตารางที่ต้องใช้ ให้แก้สคริปต์เหล่านี้ด้วย

## ไฟล์รูป

| ชนิด | ที่เก็บ (จริง / demo) |
| --- | --- |
| รูปสินค้า | `storage/product-images/<รหัสสินค้า>/` / `var/demo/product-images/` |
| ภาพเว็บไซต์ | `storage/website-images/<collection>/` / `var/demo/website-images/` |

- รับ JPEG, PNG, WebP, AVIF ไม่เกิน 12 MB, ด้านละ 8,192 พิกเซล และรวม 36 ล้านพิกเซล
- การอัปโหลดรูปสินค้าและภาพเว็บไซต์ทุกเมนูต้องตั้ง `APP_PUBLIC_ORIGIN`
- ความยาวลิงก์ต้องไม่เกินขนาดคอลัมน์ที่อ่านจากฐาน
- `WEBSITE_ALLOWED_IMAGE_HOSTS` จำกัดโดเมนของลิงก์ภายนอก ถ้าเว้นว่างรับทุก `http` และ `https` ที่รูปแบบถูกต้อง

## คำสั่งและการตรวจงาน

Backend ใช้ PHP 8.5 และ Composer ส่วน frontend ใช้ Node.js และ pnpm 11 รันจากรากโปรเจกต์

```powershell
composer --working-dir=backend test
composer --working-dir=backend analyse
pnpm --dir frontend lint
pnpm --dir frontend test
pnpm --dir frontend build
```

รันเว็บในเครื่องด้วย `.\deploy\start-local.ps1` (พอร์ตเริ่มต้น 8094) ต้อง build ก่อน

- `lint` (ตั้งค่าใน `frontend/eslint.config.js`) ตรวจเฉพาะข้อผิดพลาด ไม่ตรวจรูปแบบโค้ด และไม่ยอมให้มี warning เปิดเฉพาะกฎ `rules-of-hooks` กับ `exhaustive-deps` ถ้าจำเป็นต้องปิดกฎ ให้ปิดเฉพาะบรรทัดพร้อมบอกเหตุผล
- ข้อมูลที่ใช้ทดสอบการเขียนต้องอยู่ในโหมด demo (`backend/bin/seed-demo.php` และ `create-demo-user.php`) ห้ามทดสอบการเขียนกับฐานจริง
- เมื่อแก้ Login หรือรายการสินค้า ให้ทดสอบตั้งแต่หน้าเว็บถึง API ด้วย demo ครอบคลุมการปฏิเสธผู้ที่ยังไม่เข้าสู่ระบบ การค้นหาภาษาไทย การแบ่งหน้า และ Logout
- เมื่อแก้ SQL และเข้าถึงฐานจริงได้ ให้รัน `php backend/bin/check-database.php` ซึ่งอ่านอย่างเดียว
- รายงานแยกให้ชัดว่าส่วนไหนตรวจด้วย demo และส่วนไหนตรวจกับฐานจริง
- `deploy/test-integration.ps1` กับ `frontend/tests/integration.mjs` ยังเรียก `api.php?action=` แบบเดิม จึงไม่ตรงกับ API ปัจจุบัน ต้องปรับก่อนใช้เป็นผลตรวจ
