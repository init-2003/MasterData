USE [DBITManagement];
GO

-- Needed only when CUSTOMER_ACCOUNTS is on (customer sign-in, cart and orders).
-- The tables already exist. Run as a database administrator, after grant-read.sql.
GRANT SELECT ON OBJECT::dbo.Customer
    (Customer_Id, Customer_Name, Customer_Contact, Customer_Tel, Customer_Address, Customer_Zip, Customer_Email,
     Customer_Fax, Customer_Tax, Customer_Branch, Customer_Type, Cus_User, Cus_SPass)
    TO [sptc_master_web];
-- Only needed with CUSTOMER_PROFILE_EDIT on: customers change their own delivery details.
GRANT UPDATE ON OBJECT::dbo.Customer (Customer_Contact, Customer_Tel, Customer_Address, Customer_Zip) TO [sptc_master_web];
-- The cart is detail lines numbered ORDautorun, replaced on every change. The API never updates a line.
GRANT SELECT, INSERT, DELETE ON OBJECT::dbo.Fnt_Detail_online TO [sptc_master_web];
GRANT SELECT, INSERT ON OBJECT::dbo.Fnt_Header_online TO [sptc_master_web];
GRANT SELECT, INSERT ON OBJECT::dbo.Customer_online TO [sptc_master_web];
-- Order numbers.
GRANT SELECT ON OBJECT::dbo.PBM_CTRL TO [sptc_master_web];
GRANT UPDATE ON OBJECT::dbo.PBM_CTRL (PB_RUN_NO, PB_RUN_YR, PB_RUN_DATE) TO [sptc_master_web];
GO
