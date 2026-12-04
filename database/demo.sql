CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    barcode TEXT,
    category TEXT,
    unit TEXT,
    price TEXT,
    price2 TEXT,
    price3 TEXT,
    price4 TEXT,
    note TEXT,
    short_note TEXT,
    image1 TEXT,
    image2 TEXT,
    brand TEXT
);

CREATE TABLE IF NOT EXISTS types (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS units (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS Web_Promo_WelCome (
    Promo_Id INTEGER PRIMARY KEY,
    Promo_Title TEXT,
    Image_Url TEXT NOT NULL,
    Link_Url TEXT,
    Sort_Order INTEGER DEFAULT 1,
    Is_Active INTEGER DEFAULT 1,
    Created_At TEXT DEFAULT CURRENT_TIMESTAMP,
    Updated_At TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Web_Promo_Sale (
    Promo_Id INTEGER PRIMARY KEY,
    Promo_Title TEXT,
    Image_Url TEXT NOT NULL,
    Link_Url TEXT,
    Sort_Order INTEGER DEFAULT 1,
    Is_Active INTEGER DEFAULT 1,
    Created_At TEXT DEFAULT CURRENT_TIMESTAMP,
    Updated_At TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Web_Carousel (
    Carousel_Id INTEGER PRIMARY KEY,
    Slide_Title TEXT,
    Image_Url TEXT NOT NULL,
    Btn1_Link TEXT,
    Sort_Order INTEGER DEFAULT 1,
    Is_Active INTEGER DEFAULT 1,
    Created_At TEXT DEFAULT CURRENT_TIMESTAMP,
    Updated_At TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Web_Promotion_Level (
    Auto_ID INTEGER PRIMARY KEY,
    Customer_Lavel TEXT DEFAULT '',
    Level_Name TEXT,
    Image_Url TEXT,
    Status TEXT DEFAULT 'Y',
    Sort_Order INTEGER,
    Remark TEXT,
    Create_Date TEXT DEFAULT CURRENT_TIMESTAMP,
    Link_Url TEXT DEFAULT '',
    Is_Active INTEGER NOT NULL DEFAULT 1,
    Updated_At TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Customer (
    Customer_Id TEXT PRIMARY KEY,
    Customer_Name TEXT,
    Customer_Type TEXT,
    Customer_Lavel TEXT,
    Customer_Contact TEXT,
    Customer_Tel TEXT,
    Customer_Address TEXT,
    Customer_Zip TEXT,
    Customer_Email TEXT,
    Customer_Fax TEXT,
    Customer_Tax TEXT,
    Customer_Branch TEXT,
    Cus_User TEXT,
    Cus_SPass TEXT
);

-- Cart and online orders. A cart is detail lines numbered ORDautorun with no header.
CREATE TABLE IF NOT EXISTS Fnt_Header_online (
    Branch_Id TEXT NOT NULL,
    Fn_Doc_No TEXT NOT NULL,
    Fn_Doc_Date TEXT,
    Doc_Sts TEXT NOT NULL,
    Doc_Sts_Name TEXT,
    Customer_Id TEXT NOT NULL,
    Fn_Total TEXT,
    Fn_Amount TEXT,
    Fn_Total_Cash TEXT,
    money_sts TEXT,
    money_sts_name TEXT,
    QR_REF TEXT,
    FILE_NAME_PIC TEXT,
    confirm_at TEXT,
    orderbyH TEXT,
    Pb_User TEXT NOT NULL,
    Pb_Now TEXT,
    Fn_Remark TEXT,
    fn_deposit_H TEXT
);

CREATE TABLE IF NOT EXISTS Fnt_Detail_online (
    ID_NO INTEGER PRIMARY KEY,
    Branch_Id TEXT,
    Fn_Doc_No TEXT,
    Fn_Doc_Date TEXT,
    Customer_Id TEXT,
    Trade_Id TEXT,
    Trade_Name TEXT,
    Qty REAL,
    Unit_Name TEXT,
    Type_Name TEXT,
    Cost_Price TEXT,
    Sale_Price TEXT,
    Pb_User TEXT,
    Pb_Now TEXT,
    orderby TEXT,
    Type_Free TEXT,
    fn_deposit_D TEXT
);

CREATE TABLE IF NOT EXISTS Customer_online (
    Customer_Id TEXT,
    Customer_Name TEXT,
    Customer_Tel TEXT,
    Customer_Address TEXT,
    Customer_Zip TEXT,
    Customer_Email TEXT,
    Customer_Remark TEXT,
    Sts TEXT,
    Pb_User TEXT,
    Pb_Now TEXT,
    Fn_Doc_No TEXT
);

-- Document number counters, one row per branch and kind.
CREATE TABLE IF NOT EXISTS PBM_CTRL (
    Branch_ID TEXT NOT NULL,
    PB_RUN_CD TEXT NOT NULL,
    PB_RUN_NO INTEGER,
    PB_RUN_YR TEXT,
    PB_RUN_DATE TEXT,
    PRIMARY KEY (Branch_ID, PB_RUN_CD)
);
