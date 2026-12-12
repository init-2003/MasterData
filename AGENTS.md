# SPTC. Web

คู่มือสำหรับผู้ช่วยเขียนโค้ดและผู้พัฒนา อ้างอิงจากโค้ดปัจจุบัน ถ้าเอกสารกับโค้ดไม่ตรงกัน ให้ถือโค้ดเป็นหลักแล้วแก้เอกสาร

- อ่าน [design.md](design.md) ก่อนแก้หน้าจอ
- ดูวิธีติดตั้ง ตั้งค่า และ deploy ใน [README.md](README.md)

## ขอบเขตระบบ

ระบบมี 2 เว็บ และ API กลาง 1 ชุด หน้าจอและข้อความถึงผู้ใช้เป็นภาษาไทย (หน้าลูกค้าสลับเป็น English ได้ ยกเว้นข้อมูลจากฐานข้อมูล)

| ส่วน | ทำอะไรได้ |
| --- | --- |
| **Admin Console** (ต้อง Login) | ดูและค้นหาสินค้า แก้ราคาขาย รายละเอียดสินค้า สรุปรายละเอียดสินค้า และรูปสินค้า 2 ช่อง จัดการภาพเว็บไซต์ 4 เมนู |
| **หน้าลูกค้า** | ภาพสไลด์ โปรโมชัน แถวสินค้าตามประเภท และแคตตาล็อกสินค้าพร้อมราคาและรายละเอียด ต้อง Login ก่อน และใช้ตะกร้า สั่งซื้อ ดูประวัติคำสั่งซื้อ แก้ที่อยู่จัดส่ง และดูหน้าบัญชีได้ |

- การแก้ข้อมูลชนิดอื่น การแก้โครงสร้างฐานข้อมูล หรือการเพิ่มโมดูล ต้องมีคำขอโดยตรง
- ระบบสมาชิกของหน้าลูกค้าเปิดใช้ตลอด ไม่มีค่าตั้งให้ปิด และไม่มีแคตตาล็อกสาธารณะ
- ราคาที่ลูกค้าเห็น ใส่ตะกร้า และสั่งซื้อ ตามระดับของลูกค้าที่ Login: `Customer_Lavel` 1–4 ใช้ `Sale_Price1`–`Sale_Price4` ตามลำดับ ระดับอื่นหรือไม่ได้ Login ใช้ระดับ 1 ระดับถูกอ่านจากฐานทุกคำขอ (`CustomerPriceLevel`) ไม่รับจากคำขอ ถ้าราคาของระดับนั้นว่างหรือเป็น 0 ถือว่ายังไม่มีราคาและสั่งไม่ได้ ไม่ถอยไปใช้ราคาปลีก Admin ดูและแก้ `Sale_Price1`–`Sale_Price4` ได้ในแผงรายละเอียดสินค้า (ระดับ 2–4 เว้นว่างเพื่อไม่ตั้งราคาได้ ต้องรัน `database/grant-price-update.sql` ที่เพิ่มคอลัมน์ 2–4 บนฐานจริง) ยังไม่มีการแนบสลิป มัดจำ หรือไฟล์ PDF จากเซิร์ฟเวอร์ (ใบสั่งซื้อพิมพ์หรือบันทึกเป็น PDF ผ่านเบราว์เซอร์ที่หน้ารายละเอียดคำสั่งซื้อ)

## โครงสร้าง

```text
frontend/
  admin/            หน้า Admin Console (build ลง public/admin/)
  customer/         หน้าลูกค้า (build ลง public/customer/)
  shared/           format.js, api-base.js และโลโก้ชุดเดียวที่ใช้ร่วมกัน
  tests/            Vitest: tests/admin, tests/customer
backend/
  routes/           admin.php, customer.php
  src/Core/         Api (รับคำขอ), Config, Database (ทั้งหมดอยู่ใน namespace `App\`)
  src/Controllers/  Admin/, Customer/
  src/Models/       repository ของฐานข้อมูล
  src/Services/     Login, Session, CustomerSession, รูปสินค้าและภาพเว็บไซต์
  src/Shop/         ตะกร้าและคำสั่งซื้อของลูกค้า
  src/Middleware/   Cors, Csrf, HostGuard
  bin/              seed-demo, create-demo-user, create-demo-customer, check-database, migrate-image-paths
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

จัดโฟลเดอร์แบบเดียวกับ Admin หน้าละหนึ่งไฟล์ใน `pages/`

| ตำแหน่ง | หน้าที่ |
| --- | --- |
| `Root.jsx` | อ่าน session แล้วเลือกว่าจะแสดงหน้า Login หรือร้านของลูกค้าที่เข้าสู่ระบบ และจัดการที่อยู่ `/login/` |
| `App.jsx` | ข้อมูลหน้าร้านผ่าน `use-storefront.js` (โหลดครั้งแรกหนึ่งครั้ง แล้วถามซ้ำเฉพาะตอนอยู่หน้าแรกทุก 60 วินาทีพร้อม jitter ค่าตั้ง `storefrontRefreshMs`/`storefrontJitterMs` หยุดเมื่อออฟไลน์/ซ่อนแท็บ โหลดทันทีเมื่อกลับมาหน้าแรก กลับมาดูหน้า หรือกลับมาออนไลน์ และแชร์ผลข้ามแท็บผ่าน `BroadcastChannel`) การโหลดรายการสินค้า การเลื่อนและ Focus ชื่อแท็บ แล้วประกอบหัวเว็บกับหน้าจาก `AppRoutes` |
| `routes/AppRoutes.jsx` | เลือกหน้าที่แสดงตามมุมมอง หน้าบัญชีครอบด้วย `AccountLayout` |
| `routes/route.js`, `routes/use-route.js` | แปลงที่อยู่ของแต่ละหน้าเป็นมุมมองและกลับกัน ผ่าน History API คืนตำแหน่งเลื่อนตอนย้อนกลับ (จำทั้งตำแหน่งและส่วนของหน้าที่อยู่บนจอ แล้วจัดส่วนนั้นให้กลับที่เดิมต่ออีกราว 2.5 วินาที เพราะแถวสินค้าและรูปที่โหลดทีหลังทำให้ความสูงของหน้าเปลี่ยน หยุดทันทีเมื่อผู้ใช้เลื่อนเอง) ไม่มีไลบรารี router |
| `pages/` | `HomePage`, `ProductListPage`, `ProductPage` (รายละเอียดสินค้า โหลดข้อมูลสินค้าเอง), `CartPage`, `CheckoutPage`, `OrdersPage`, `OrderPage` (หน้าหลังกดสั่ง เต็มหน้าไม่มีเมนูบัญชี), `HistoryOrderPage` (รายละเอียดจากประวัติ), `AccountPage`, `AddressPage`, `LoginPage` |
| `layouts/` | `StoreFooter` (ส่วนท้ายของทุกหน้า ยกเว้นหน้าสั่งซื้อ), `StoreHeader` (แถบข้อความ ค้นหา และโลโก้), `CategoryNav` (แถบหมวดหมู่บนเดสก์ท็อป), `CategoryDrawer` (ปุ่มและ sidebar ประเภทสินค้าบนมือถือ), `HeaderActions` (ปุ่มบัญชีและตะกร้า), `AccountDropdown`, `CartDropdown` (ตะกร้าแบบย่อบนหัวเว็บ), `AccountLayout`, `CheckoutHeader` (หัวเว็บของหน้าสั่งซื้อ) |
| `components/` | `order/` มี `OrderList` (ตารางรายการ), `OrderDone` (เนื้อหาหน้าหลังกดสั่ง) `OrderView` (หน้ารายละเอียด) และ `CheckoutArt` (ภาพประกอบการจัดส่งในหน้าสั่งซื้อ ภาพวิธีชำระเงินในไฟล์นี้เก็บไว้แต่ไม่ได้ใช้) แยกตามหมวด: `search/` (`SearchPanel` ผลค้นหาระหว่างพิมพ์), `common/` (`RouteLink`, `ImageLink`, `Rail`, `BackToTop`, `Toast`, `Breadcrumb`, `Loading`, `Loader` ภาพตอนโหลด, `LineField` ช่องกรอกแบบเส้นใต้), `home/` (ภาพสไลด์ โปรโมชัน `WelcomePopup`), `product/` (การ์ด รูป แถวสินค้า `ProductInfo` (ส่วนรายละเอียดและปุ่มตะกร้าในหน้าสินค้า) `ProductTabs` (รายละเอียดใต้สินค้า) `ImageViewer` (ดูรูปสินค้าขนาดใหญ่)), `cart/` (`AddedToCartDialog` ป๊อปอัปหลังเพิ่มลงตะกร้า, `QuantityStepper` ตัวปรับจำนวนที่ใช้ร่วมกับหน้าตะกร้า, `ConfirmRemove`), `order/`, `account/` |
| `services/` | `api.js` (คำขอ API ส่ง cookie และ `X-CSRF-Token` แจ้ง `Root` เมื่อได้ `login_required`), `use-storefront.js` (โหลดและซิงก์ข้อมูลหน้าร้านเฉพาะหน้าแรกและข้ามแท็บ), `use-customer-data.js`, `use-notice.js`, `use-dismiss.js` (ปิดเมนูเลื่อนลง), `use-hover-open.js` (เปิดเมนูเมื่อเอาเมาส์ไปชี้ ใช้กับ All Categories, บัญชี, ตะกร้า และปุ่มภาษา), `use-fading-dialog.js` (กล่องที่จางหายก่อนปิด), `use-hide-on-scroll.js` (ซ่อนหัวเว็บตอนเลื่อนลง) |
| `store/cart-store.js` | ตะกร้าในเบราว์เซอร์ บันทึกทั้งตะกร้าหลังหยุดแก้ 250ms ทีละคำขอพร้อมส่ง `expectedRevision` เก็บสำเนาใน `localStorage` คีย์ `sptc.cart.<รหัสลูกค้า>` (และ `.rev`) ซิงก์ข้ามแท็บผ่าน `storage` event และโหลดใหม่เมื่อกลับมาเปิดแท็บ |
| `i18n/` | ข้อความหน้าเว็บลูกค้า 2 ภาษา: `th.json`, `en.json` และ `index.js` (ตั้ง `i18next` ใช้ภาษาไทยเป็นค่าเริ่มต้น และจำภาษาที่ลูกค้าเลือกเองใน `localStorage` คีย์ `sptc.lang`) ข้อความในหน้าจอใช้ `useTranslation()` ส่วนโค้ดที่ไม่ใช่คอมโพเนนต์ใช้ `t` จาก `i18n/index.js` เพิ่มคำใหม่ต้องเพิ่มทั้ง 2 ไฟล์ (เทสต์ `i18n.test.jsx` ตรวจว่าคีย์ตรงกัน) ข้อมูลจากฐานข้อมูล (ชื่อสินค้า ประเภท หน่วย แบรนด์ คำอธิบาย) ไม่แปล |
| `utils/` | `motion.js` (เวลาอนิเมชันตอนหายไป และตรวจการตั้งลดการเคลื่อนไหว), `storefront.js` (ข้อความแถบประกาศ ลิงก์ Facebook และ LINE ของร้านใน `socialLinks` ว่างไว้ ใส่เป็นลิงก์เต็มแล้ว build ใหม่ ถ้าว่างจะเห็นเป็นไอคอนเฉยๆ ประเภทของแถวสินค้า จำนวนต่อแถว เวลาเลื่อนภาพสไลด์ แก้แล้วต้อง build ใหม่), `order-format.js` |
| `styles/` | `global.css` import ไฟล์ใน `areas/` ตามลำดับ แก้สไตล์ในไฟล์ของส่วนนั้น |

**ที่อยู่ของหน้า:** `/`, `/<ประเภท>/c/` (ประเภทสินค้า ส่วนคำค้นและเลขหน้าอยู่ใน query เช่น `/เครื่องสำอาง/c/?q=…&page=2` ค้นหาอย่างเดียวคือ `/search/?q=…` ชื่อประเภทที่มี `/` หรือ `\` ใช้ `/search/?type=…`), `/<ชื่อ>/p/<รหัสสินค้า>/` (ชื่อคือคำของชื่อสินค้าเชื่อมด้วย `-` ไว้ให้คนอ่าน `p` บอกว่าเป็นสินค้า ระบบหาสินค้าด้วยรหัสท้ายที่อยู่ ชื่อซ้ำหรือเปลี่ยนไม่กระทบ ถ้ารหัสมีอักขระที่ใส่ใน path ไม่ได้ (ฐานจริงมี 4 รหัส เช่นมี `/` หรือเว้นวรรค) ใช้แบบ `/product/?id=<รหัส>` แทน) รูปแบบ `c` และ `p` ทำให้เซิร์ฟเวอร์ตรวจรูปแบบที่อยู่ได้และยังตอบ 404 กับที่อยู่มั่ว ที่อยู่รุ่นเก่า (`/product/<ชื่อ>/<รหัส>/`, `/product/?id=`, `/products/<ประเภท>/`, `/products/?type=` และ `?q=`) เปิดได้และถูกเขียนใหม่เป็นแบบใหม่เอง, `/cart/`, `/checkout/`, `/customer/account/`, `/customer/account/address/` (`/account/` และ `/account/address/` เปิดหน้าเดียวกันสำหรับลิงก์เก่า), `/orders/history/` (รายการคำสั่งซื้อ `/orders/` เปิดรายการเดียวกัน), `/orders/<เลขที่>/` (หน้าหลังกดสั่ง), `/orders/view/<เลขที่>/` (รายละเอียดจากรายการ), `/orders/purchase-order-viewer/<เลขที่>/` (ตัวอย่างใบสั่งซื้อและพิมพ์หรือบันทึก PDF ผ่านเบราว์เซอร์ ลิงก์เดิม `/orders/<เลขที่>/purchase-order-viewer/` ใช้ได้ทั้งบนเว็บลูกค้าและ API), `/login/` เครื่องหมาย `/` ท้ายไม่บังคับ รหัสสินค้าอยู่ใน query เพราะอักขระบางตัวใช้ใน path ไม่ได้ ลิงก์แบบเก่า (`?view=…` และ `?product=…`) ถูกแก้เป็นที่อยู่ใหม่ ถ้าเพิ่มหน้า ต้องเพิ่มใน `routes/route.js`, `deploy/router.php`, `public/customer/web.config`, `public/customer/.htaccess` และ `deploy/apache-vhosts.conf.example` ที่อยู่อื่นได้ `404` ที่อยู่ของสินค้าไม่ตรงชื่อปัจจุบันจะถูกแก้เป็นชื่อล่าสุดโดยไม่เพิ่มขั้นในประวัติ (`App.jsx`)

ไฟล์ของเว็บอ้างจากรากของโดเมน ถ้าวางหน้าลูกค้าในโฟลเดอร์ย่อย ต้องตั้ง `APP_BASE_PATH` ก่อน build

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
- `Cors` อนุญาต origin ตาม `ADMIN_ORIGINS` และ `CUSTOMER_ORIGINS` แบบตรงตัว ทั้งสองฝั่งส่ง cookie ได้เฉพาะ origin ที่อนุญาต รับ `GET` และ `POST` เมื่อตั้ง origin ไว้ `POST` ที่ไม่มี `Origin` ถูกปฏิเสธ

## API

path ขึ้นต้นตาม `APP_BASE_PATH` ถ้ามีการตั้งค่า ฝั่ง admin และลูกค้าตอบเป็น JSON ยกเว้นคำขอรูป ข้อผิดพลาดมีรูปแบบ `{ "error": "<code>" }`

`GET /` (หน้าแรกของ API) ตอบ `{ "service": "API", "status": "ok" }` โดยไม่ใช้ session และไม่ตรวจฐานข้อมูล ที่อยู่อื่นที่ไม่มีได้ `404` `not_found`

ลิงก์สำหรับเปิดในเบราว์เซอร์ `GET /orders/purchase-order-viewer/<เลขที่>/?cususer=…&cuspass=…` บนโดเมน API ตรวจสิทธิ์แล้วแสดง HTML ของใบสั่งซื้อที่ URL เดิม พารามิเตอร์ `cuspass` รับรหัสแชร์หรือรหัสผ่านบัญชีลูกค้า เมื่อใช้รหัสผ่าน API ใช้ตัวจำกัดความถี่ของการล็อกอินและตรวจเจ้าของใบสั่งซื้อ เอกสารใช้ไฟล์ build ใน `public/customer/` โดยไม่สร้าง session ล็อกอิน

เพิ่ม action ใหม่ที่ไฟล์ใน `backend/routes/` ที่เดียว ในรูปแบบ `action => [HTTP method, controller, handler]` โดย controller ฝั่ง admin รับ `(Config, Session)` และฝั่งลูกค้ารับ `(Config)` มี `RoutesTest.php` ตรวจว่าทุก route เรียกได้ ถ้า action ไม่มีจะได้ `404` ถ้า method ผิดจะได้ `405`

### Admin: `/admin/<action>`

ทุก action ยกเว้น `session`, `login` และ `logout` ต้องเข้าสู่ระบบ ทุก `POST` (รวม `login` และ `logout`) ต้องส่ง `X-CSRF-Token`

| Method และ action | การทำงาน |
| --- | --- |
| `GET session` | `{ user, csrf, demo }` โดย `user` เป็น `{ username }` หรือ `null` |
| `POST login` | JSON `{ username, password }` คืน session ชุดใหม่ |
| `POST logout` | ออกจากระบบและคืน session ใหม่ |
| `GET products` | `q`, `type`, `unit`, `page`, `pageSize` (ค่าเริ่มต้น 50 สูงสุด 500), `sort` (`code` ค่าเริ่มต้น, `name`, `price`) และ `dir` (`asc` ค่าเริ่มต้น, `desc`) ค่าอื่นได้ `422` ชื่อหรือราคาเท่ากันเรียงต่อตามรหัส สินค้าไม่มีราคาอยู่ท้ายทั้งสองทิศ คืน `{ items, page, pageSize, total, totalPages }` |
| `GET product-types`, `product-units` | ชื่อประเภทและหน่วยจาก `dbo.Type`, `dbo.Unit` |
| `GET product-prices` | อ่านราคาขายระดับ 1–4 ของสินค้า (`id`) พร้อมชื่อระดับจาก `dbo.Customer` คืน `{ prices, levels, multiLevel }` |
| `GET product-note`, `product-short-note` | อ่านข้อความ (`id`) คืน `{ note, maxLength }` โดย `maxLength` ของสรุปรายละเอียดสินค้าอ่านจากขนาดคอลัมน์ `Trade_Note_Sort` ในฐานข้อมูล (ฐานจริงที่ตรวจเมื่อ 2 ธ.ค. 2026 คือ 100 ตัวอักษร ส่วนโหมด demo คือ 255) และของรายละเอียดสินค้าคือ 4,000 |
| `POST update-product-note`, `update-product-short-note` | `{ id, expectedNote, note }` รายละเอียดสินค้าสูงสุด 4,000 ตัวอักษร สรุปรายละเอียดสินค้าไม่เกิน `maxLength` ของคอลัมน์ ยาวเกินได้ `422` `invalid_input` (เลขข้อผิดพลาด 2628 และ 8152 ของ SQL Server ที่ไดรเวอร์รายงานเป็น SQLSTATE `42000` ก็นับเป็นยาวเกิน) |
| `POST update-price` | `{ id, level?, expectedPrice, price }` โดย `level` คือ 1–4 (ค่าเริ่มต้น 1) ระดับ 2–4 ส่ง `price: null` เพื่อล้างราคาได้ (ถ้าคอลัมน์ในฐานเป็น `NOT NULL` จะเก็บ `0.00` และคืนค่าที่เก็บจริง) ถ้าไม่มีสิทธิ์แก้คอลัมน์ใน SQL Server ได้ `403` `price_update_denied` |
| `GET product-images`, `product-image` | สถานะรูปสองช่อง (`id`) และไฟล์รูป (`id`, `slot`) |
| `POST upload-product-image` | multipart `id`, `slot`, `expected`, `image` |
| `POST save-product-image-url` | `{ id, slot, expected, imageUrl }` |
| `POST delete-product-image` | `{ id, slot, expected }` |
| `GET website-images`, `website-image` | รายการและรูปตัวอย่าง (`collection=...`) รายการคืน `{ items, config }` |
| `POST save-website-image` | multipart: `title`, `active`, `source` (`upload` หรือ `url`), `image` หรือ `imageUrl`, และ `level` สำหรับ `promotion-level` ลิงก์เมื่อกดภาพส่งใน `linkUrl` (ไม่บังคับ ไม่ส่ง field คือคงค่าเดิม ส่งค่าว่างคือลบ) ถ้าแก้ไขส่ง `id`, `expected` ด้วย |
| `POST reorder-website-images` | JSON `{ items: [{ id, revision }], level? }` ต้องส่งครบทุกแถวของเมนู (หรือของระดับนั้น) และมีอย่างน้อย 2 แถว |
| `POST set-website-image-active`, `delete-website-image` | form `id`, `expected` (และ `active` เมื่อเปิดปิด) |

การแก้ไขทุกชนิดตรวจค่าเดิมก่อนบันทึก (`expectedPrice`, `expectedNote`, `expected`, `revision`) ถ้ามีคนแก้ก่อนจะได้ `409` (`price_changed`, `note_changed`, `image_changed`, `image_conflict`) ห้ามเอาการตรวจนี้ออก

### ลูกค้า: `/customer/<action>`

ทุก action ยกเว้น `session`, `login`, `logout` และ `open-order-link` ต้องเข้าสู่ระบบ (`401` `login_required`) รวมแคตตาล็อก ทุก `POST` ต้องส่ง `X-CSRF-Token` กติกานี้อยู่ที่ `Api::guardCustomer` รหัสลูกค้ามาจาก session หรือจากข้อมูลลิงก์ใบสั่งซื้อที่ API ตรวจแล้ว ห้ามรับรหัสลูกค้าจากคำขอ

| `GET` แคตตาล็อก | การทำงาน |
| --- | --- |
| `storefront` | `carousel`, `promoBanner`, `promoSale` เฉพาะรายการที่เปิดการแสดง และ `company` (`name, address, taxId, phone` จาก `COMPANY_*` ใน `.env` ผ่าน `CompanyInfo` เป็น `null` ถ้าไม่ได้ตั้งสักตัว ใช้ที่ส่วนท้ายของหน้า) กับ `promoLevel` เฉพาะรายการที่เปิดการแสดงของระดับลูกค้าที่ Login (`Customer_Lavel` ตรงกับระดับของภาพ) ไม่ได้ Login ได้ลิสต์ว่าง แต่ละรายการมี `linkUrl` เป็นลิงก์เว็บ หรือ `null` ฝั่งเซิร์ฟเวอร์มี `StorefrontCache` (TTL จาก `STOREFRONT_CACHE_TTL` ค่าเริ่มต้น 30 วินาที และล้างทันทีเมื่อ Admin แก้ไขภาพเว็บไซต์) และตอบ `Cache-Control: private, no-cache` + `ETag` (`304` เมื่อไม่เปลี่ยน) |
| `catalog` | `q`, `type`, `unit`, `page`, `pageSize` (ค่าเริ่มต้น 24 สูงสุด 60) และตัวเลือก `sort=images-first` (สินค้าที่บันทึกรูปไว้ขึ้นก่อน) กับ `excludeLowPrice=1` (ตัดราคาไม่เกิน 1 บาท มีผลกับ `total` ด้วย) ค่าอื่นได้ `422` แต่ละรายการมี `brand` ด้วย |
| `catalog/filters` | ประเภท (`types`), จำนวนสินค้าต่อประเภท (`typeCounts`), จำนวนสินค้าทั้งหมด (`totalProducts`) และหน่วย (`units`) |
| `catalog/item` | รายละเอียดสินค้า (`id`) รวมแบรนด์ (`brand`) คำอธิบายและรูป |

| Method และ action สมาชิก | การทำงาน |
| --- | --- |
| `GET session` | `{ customer: { id, name } หรือ null, csrf, demo }` |
| `POST login`, `logout` | JSON `{ username, password }` คืน session ชุดใหม่ |
| `GET account` | ข้อมูลของลูกค้าที่เข้าสู่ระบบ: ข้อมูลจัดส่ง `name, tel, address, zip, email` และ `customerId, businessName, contact, fax, tax, branch, type, revision` |
| `POST save-address` | JSON `{ revision, name, tel, address, zip }` บันทึกลง `Customer_Contact`, `Customer_Tel`, `Customer_Address`, `Customer_Zip` เท่านั้น (เรียกจากหน้าที่อยู่จัดส่ง และจากหน้าสั่งซื้อเมื่อลูกค้าติ๊กบันทึกที่อยู่) ที่อยู่ถูกรวมเป็นบรรทัดเดียว ข้อมูลถูกแก้ก่อนได้ `409` `profile_changed` |
| `GET cart` | `{ items: [{ id, name, brand, category, unit, price, qty, image, orderable }], total, revision }` |
| `POST save-cart` | JSON `{ items: [{ id, qty }], expectedRevision? }` แทนที่ทั้งตะกร้า ไม่เกิน 100 รายการ จำนวน 1–999 ถ้าส่ง `expectedRevision` แล้วไม่ตรงกับตะกร้าปัจจุบันในฐานจะได้ `409` `cart_changed` |
| `POST place-order` | `{ name, tel, address, zip, email, remark, items: [{ id, qty, price }] }` คืน `{ id, total }` ไม่มีการเลือกวิธีชำระเงิน |
| `GET orders` | คำสั่งซื้อของตัวเองล่าสุดไม่เกิน 50 รายการ แต่ละรายการมี `id, date, status, statusName, total, itemCount, firstItem` และ `shipTo` (ชื่อผู้รับจาก `Customer_online`) ใช้แสดงตารางในหน้าคำสั่งซื้อของฉัน ไม่ส่งบรรทัดสินค้า |
| `GET order` | รายละเอียดคำสั่งซื้อ (`id`) ทุกบรรทัดมี `image` เหมือนตะกร้า และ `company` (`name, address, taxId, phone` จาก `COMPANY_NAME`, `COMPANY_ADDRESS`, `COMPANY_TAX_ID`, `COMPANY_PHONE` ใน `.env` เป็น `null` ถ้าไม่ได้ตั้งสักตัว) สำหรับใบสั่งซื้อที่พิมพ์ ของคนอื่นได้ `404` `order_not_found` |
| `POST share-order` | เจ้าของใบสั่งซื้อส่ง `{ id }` ได้ `{ id, user, code, expiresAt }` อายุ 24 ชั่วโมง การสร้างใหม่ยกเลิกรหัสเดิม คำสั่งซื้อที่ยกเลิก (`Doc_Sts = '4'`) สร้างลิงก์ไม่ได้ (`409` `order_cancelled`) และลิงก์หรือรหัสผ่านที่เปิดเอกสารของคำสั่งซื้อนั้นได้ `404` `order_link_unavailable` หน้าเว็บซ่อนปุ่มดูใบสั่งซื้อ |
| `POST revoke-order-link` | เจ้าของใบสั่งซื้อส่ง `{ id }` เพื่อยกเลิกลิงก์ของใบนั้น |
| `POST open-order-link` | ผู้รับลิงก์ส่ง `{ id, user, code }` พร้อม CSRF ของ session ซึ่งยังไม่ต้องล็อกอิน คืน `{ order, buyer }` เฉพาะข้อมูลในเอกสาร รหัสไม่ถูกต้อง หมดอายุ หรือถูกยกเลิกตอบ `404 order_link_unavailable` |

รหัสผิดพลาดของตะกร้าและคำสั่งซื้อ: `product_unavailable`, `cart_changed`, `price_changed`, `cart_busy` (`409`), `order_number_unavailable` (`503`) `place-order` ต้องส่งรายการตรงกับตะกร้าบนเซิร์ฟเวอร์และราคาตรงกับฐาน คำขอซ้ำจะได้ `cart_changed` เพราะตะกร้าถูกใช้ไปแล้ว ห้ามเอาการตรวจนี้ออก ชื่อและราคาสินค้าที่บันทึกมาจากฐานเท่านั้น

ข้อมูลแคตตาล็อกลูกค้าทุกคนอ่านได้ ก่อนเพิ่ม field ให้ตรวจว่าเปิดเผยได้ ห้ามส่ง `Cost_Price`, `Commission` และ `Sale_Price5` ส่วน `Sale_Price2`–`Sale_Price4` ส่งได้เฉพาะเป็น `price` ของลูกค้าที่ Login ซึ่งอยู่ระดับนั้น ห้ามส่งราคาของระดับอื่น

### รูปสาธารณะ (ไม่ใช้ session)

- `/product-images/<รหัสสินค้า>/<ชื่อไฟล์>` ให้เฉพาะไฟล์ที่ `Trade_Image1` หรือ `Trade_Image2` อ้างอิงอยู่ โดยอ่านเฉพาะแถวของรหัสสินค้าในโฟลเดอร์ (`findImageInProductFolder` ใช้คีย์หลัก ไม่ค้นคอลัมน์รูปทั้งตาราง) จึงไม่ต้องมี index ที่คอลัมน์รูป ลิงก์ที่ไม่มีโฟลเดอร์รหัสสินค้าได้ `404`
- `/website-images/<collection>/<ชื่อไฟล์>` ให้เฉพาะรายการที่ `Is_Active = 1`
- ลิงก์รูปแบบเก่า `?path=` และ `?website-image=` ยังรองรับ
- รูปสาธารณะตอบ `Cache-Control: public, no-cache` พร้อม `ETag` (จากเวลาแก้ไขและขนาดไฟล์) ผ่าน `PublicImageResponse` เบราว์เซอร์ต้องถามก่อนใช้ทุกครั้ง ถ้ารูปไม่เปลี่ยนได้ `304` โดยตรวจฐานข้อมูลก่อนเสมอ รูปที่ถูกปิดหรือไม่มีการอ้างอิงแล้วจึงได้ `404`
- ห้ามเปลี่ยนเป็นแคชระยะยาว เพราะชื่อไฟล์รูปสินค้าที่ถูกลบแล้วถูกใช้กับรูปใหม่ได้ ส่วน JSON ข้อผิดพลาด และรูปผ่าน `/admin/` ยังเป็น `no-store`

## การยืนยันตัวตนและความปลอดภัย

- บัญชี admin มาจาก `dbo.System_Access` เทียบ `SUser` ตาม collation ของฐาน และเทียบ `SPass` แบบตรงตัวใน SQL Server คืนเฉพาะชื่อผู้ใช้ ห้ามส่งรหัสผ่านออกทาง API หรือเขียนลง log
- ชื่อผู้ใช้และรหัสผ่านยาวไม่เกิน 50 ตัวอักษร
- จำกัดความถี่ Login ในช่วง 5 นาที: 50 ครั้งต่อ IP, 10 ครั้งต่อบัญชีและ IP, 30 ครั้งต่อบัญชี เกินแล้วได้ `429` พร้อม `Retry-After`
- cookie ของ session ชื่อ `SPTCMASTER` เป็น HttpOnly จำกัดที่ path `/admin` เปลี่ยน Session ID เมื่อ Login และ Logout และหมดอายุเมื่อไม่ใช้งาน 30 นาที (หน้า Admin ต่ออายุให้เอง: ขณะที่แท็บเปิดอยู่และมีการใช้งาน (กดแป้น คลิก เลื่อน) ภายใน 25 นาที จะเรียก `GET session` ทุก 5 นาที ไม่ส่งจากแท็บที่ซ่อนอยู่ และถ้าเซิร์ฟเวอร์ตอบว่าไม่มีผู้ใช้แล้วจะกลับไปหน้า Login ที่ `services/session-keepalive.js`)
- ค่าจากผู้ใช้ต้องส่งเข้า SQL ด้วย prepared statement เท่านั้น
- ค่าลับอยู่ใน `.env` นอก document root ชื่อค่าตั้งดูจาก `.env.example`
- repository บน GitHub เปิดเป็น public (ตรวจเมื่อ 26 พ.ย. 2026) ห้ามใส่รหัสผ่าน ที่อยู่เซิร์ฟเวอร์จริง หรือข้อมูลลูกค้าลงในโค้ดและเอกสาร

- ลูกค้า Login ด้วย `Cus_User` หรือ `Customer_Id` คู่กับ `Cus_SPass` ใน `dbo.Customer` รหัสผ่านต้องตรงทุกตัวอักษร (`hash_equals`) ถ้าชื่อตรง `Cus_User` ของคนหนึ่งและรหัสลูกค้าของอีกคน ให้ใช้ `Cus_User` ก่อน ตัวนับจำกัดความถี่แยกจากฝั่ง admin
- cookie ของลูกค้าชื่อ `SPTCSHOP` เป็น HttpOnly จำกัดที่ path `/customer` เปลี่ยน Session ID เมื่อ Login และ Logout และหมดอายุเมื่อไม่ใช้งาน 8 ชั่วโมง
- รูปสาธารณะเปิดได้โดยไม่ต้อง Login
- การแก้ที่อยู่เขียนทับข้อมูลใน `dbo.Customer` ที่โปรแกรมอื่นใช้ ห้ามให้ลูกค้าแก้ `Customer_Name` ข้อมูลภาษี ระดับลูกค้า หรือรหัสผ่านผ่าน action นี้

## ฐานข้อมูล

ฐานจริงคือ SQL Server `DBITManagement` โหมด `APP_MODE=demo` ใช้ SQLite ใน `var/demo/`

| ตาราง | การใช้งาน |
| --- | --- |
| `dbo.Trade` | สินค้า: `Trade_Id` (คีย์และรหัส), `Trade_Name`, `Brand_NAME` (แบรนด์ ส่งให้แคตตาล็อกลูกค้า ตั้งคอลัมน์ด้วย `DB_PRODUCT_BRAND`), `Type_Name`, `Unit_Name`, `Sale_Price1`–`Sale_Price4`, `Trade_Note`, `Trade_Note_Sort` (สรุปรายละเอียดสินค้า), `Trade_Image1`, `Trade_Image2` การจับคู่คอลัมน์หลักตั้งใน `.env` |
| `dbo.Type`, `dbo.Unit` | ตัวเลือกกรอง |
| `dbo.System_Access` | บัญชี admin |
| `dbo.Customer` | อ่าน `Customer_Lavel` (รหัสระดับ) และ `Customer_Type` (ชื่อระดับ) สำหรับเมนูโปรโมชันตามระดับ และอ่านบัญชี ข้อมูลติดต่อ และข้อมูลภาษีของลูกค้า เขียนเฉพาะ 4 คอลัมน์จัดส่งผ่าน `save-address` |
| `dbo.Fnt_Detail_online` | บรรทัดสินค้าของคำสั่งซื้อ และตะกร้า |
| `dbo.Fnt_Header_online` | หัวคำสั่งซื้อ |
| `dbo.Customer_online` | ข้อมูลจัดส่งของแต่ละคำสั่งซื้อ |
| `dbo.PBM_CTRL` | ตัวนับเลขคำสั่งซื้อ (`PB_RUN_CD = 'ORD'`) |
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
- ตารางคำสั่งซื้อใช้ร่วมกับโปรแกรมอื่น และใช้กติกาตามระบบอ้างอิง (U.B.R)
  - ตะกร้าคือบรรทัดใน `Fnt_Detail_online` ที่ `Fn_Doc_No = 'ORDautorun'` แยกตาม `Customer_Id` และ `Branch_Id` ไม่มีหัวเอกสาร บรรทัดของสินค้าที่ไม่มีในตารางสินค้าไม่แสดง ไม่แก้ และไม่ลบ เพราะอาจเป็นของโปรแกรมอื่น
  - การบันทึกตะกร้าและสั่งซื้อล็อกต่อลูกค้าด้วย `sp_getapplock` ใน transaction ไม่ใช้ table lock
  - เลขคำสั่งซื้อคือ `ORD` + ปี พ.ศ. 2 หลัก + 6 หลัก อ่านจาก `PBM_CTRL` พร้อมล็อกแถว และข้ามเลขที่ใช้แล้วในตารางหัวและบรรทัด (ตัวนับบนฐานจริงตามหลังเลขที่มีอยู่)
  - `Doc_Sts`: `'0'` และ `'1'` กำลังดำเนินการ (`'1'` คือรอชำระในโปรแกรมอื่น เว็บนี้ไม่แสดงการชำระเงิน), `'2'` ส่งเตรียมใบเสร็จ, `'3'` ออกใบเสร็จแล้ว, `'4'` ยกเลิก ระบบนี้สร้างคำสั่งซื้อเท่านั้น ไม่เปลี่ยนสถานะ
  - เว็บไม่มีการชำระเงิน สถานะดูจาก `Doc_Sts` อย่างเดียว คำสั่งซื้อใหม่บันทึก `Doc_Sts = '0'`, `money_sts = 'ORD'` และ `money_sts_name = 'คำสั่งซื้อใหม่'` ใน `Fnt_Header_online` ส่วน `Customer_online.Sts` เว้นว่าง
  - สาขาตั้งด้วย `SHOP_BRANCH_ID` (ค่าเริ่มต้น `001`)
- `dbo.Customer.Cus_User` ที่ไม่ว่างต้องไม่ซ้ำ ตาม filtered unique index ใน `database/customer-user-unique.sql`
- บัญชีบริการให้ใช้สิทธิ์ตาม `database/grant-read.sql`, `grant-price-update.sql` และ `website-images.sql` และ `customer-orders.sql` เมื่อเพิ่มคอลัมน์หรือตารางที่ต้องใช้ ให้แก้สคริปต์เหล่านี้ด้วย

## ไฟล์รูป

| ชนิด | ที่เก็บ (จริง / demo) |
| --- | --- |
| รูปสินค้า | `storage/product-images/<รหัสสินค้า>/` / `var/demo/product-images/` |
| ภาพเว็บไซต์ | `storage/website-images/<collection>/` / `var/demo/website-images/` |

- รับ JPEG, PNG, WebP, AVIF ไม่เกิน 12 MB, ด้านละ 8,192 พิกเซล และรวม 36 ล้านพิกเซล
- การอัปโหลดรูปสินค้าและภาพเว็บไซต์ทุกเมนูต้องตั้ง `APP_PUBLIC_ORIGIN`
- ความยาวลิงก์ต้องไม่เกินขนาดคอลัมน์ที่อ่านจากฐาน
- `WEBSITE_ALLOWED_IMAGE_HOSTS` จำกัดโดเมนของลิงก์ภายนอก ถ้าเว้นว่างรับทุก `http` และ `https` ที่รูปแบบถูกต้อง
- เมื่อลบรายการภาพเว็บไซต์หรือเปลี่ยนรูป `WebsiteImageCleanup` ลบไฟล์เดิมในโฟลเดอร์ของเมนูนั้นหลังบันทึกฐานข้อมูลสำเร็จ และเฉพาะเมื่อไม่มีแถวใดในตารางภาพทั้ง 4 อ้างอิงแล้ว การเทียบตั้งใจให้กว้างกว่าการตรวจรูปสาธารณะ (ถ้าไม่แน่ใจให้เก็บไฟล์) ถ้าตรวจหรือลบไม่สำเร็จจะไม่ทำให้คำขอล้มเหลว ถ้าเพิ่มตารางที่อ้างอิงภาพเว็บไซต์ ต้องเพิ่มใน `WebsiteImageRepository::COLLECTIONS` หรือในการตรวจนี้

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
- ข้อมูลที่ใช้ทดสอบการเขียนต้องอยู่ในโหมด demo (`backend/bin/seed-demo.php`, `create-demo-user.php` และ `create-demo-customer.php`) ห้ามทดสอบการเขียนกับฐานจริง
- เมื่อแก้ Login หรือรายการสินค้า ให้ทดสอบตั้งแต่หน้าเว็บถึง API ด้วย demo ครอบคลุมการปฏิเสธผู้ที่ยังไม่เข้าสู่ระบบ การค้นหาภาษาไทย การแบ่งหน้า และ Logout
- เมื่อแก้ SQL และเข้าถึงฐานจริงได้ ให้รัน `php backend/bin/check-database.php` ซึ่งอ่านอย่างเดียว
- รายงานแยกให้ชัดว่าส่วนไหนตรวจด้วย demo และส่วนไหนตรวจกับฐานจริง
- `deploy/test-integration.ps1` กับ `frontend/tests/integration.mjs` (ใช้ร่วมกับ `backend/tests/integration-server.sh`) ทดสอบผ่านคอนเทนเนอร์ demo แยกต่างหาก ครอบคลุม Domain Routing, HostGuard, CORS, Admin API (รวมราคาระดับ 1–4, คำอธิบาย, รูปสินค้าและภาพเว็บไซต์), Customer API (รวม storefront ETag/cache invalidation, ตะกร้าพร้อม `expectedRevision`, สั่งซื้อ, ประวัติ, และแก้ที่อยู่) และรูปสาธารณะ ต้อง build frontend ก่อนรัน
