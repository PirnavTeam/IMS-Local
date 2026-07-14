
using IMSBackend.Models;
using IMSBackend.Models.SystemSettings;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;

namespace IMSBackend.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public DbSet<User> Users { get; set; }

        
        public DbSet<RefreshToken> RefreshTokens { get; set; }
        public DbSet<Otp> Otps { get; set; }
        public DbSet<UserToken> UserTokens { get; set; }
        public DbSet<LoginHistory> LoginHistories { get; set; }


        public DbSet<Role> Roles { get; set; }

        public DbSet<Module> Modules { get; set; }

        public DbSet<RolePermission> RolePermissions { get; set; }

        public DbSet<Product> Products { get; set; }
        public DbSet<StockMovement> StockMovements { get; set; }
        public DbSet<Category> Categories { get; set; }
        public DbSet<SubCategory> SubCategories { get; set; }
        public DbSet<Brand> Brands { get; set; }
        public DbSet<Unit> Units { get; set; }
        public DbSet<ProductVariant> ProductVariants { get; set; }
        public DbSet<ProductAttribute> Attributes { get; set; }
        public DbSet<VariantAttributeValue> VariantAttributeValues { get; set; }
        public DbSet<AttributeValue> AttributeValues { get; set; }
        public DbSet<Warehouse> Warehouses { get; set; }
        public DbSet<Supplier> Suppliers { get; set; }

        public DbSet<SupplierContact> SupplierContacts { get; set; }

        public DbSet<SupplierAddress> SupplierAddresses { get; set; }

        public DbSet<SupplierPaymentTerm> SupplierPaymentTerms { get; set; }

        public DbSet<SupplierBankAccount> SupplierBankAccounts { get; set; }
        public DbSet<SupplierDocument> SupplierDocuments { get; set; }


        public DbSet<Rack> Racks { get; set; }
        public DbSet<Bin> Bins { get; set; }
        public DbSet<BinStock> BinStocks { get; set; }
        public DbSet<PutawayAudit> PutawayAudits { get; set; }
        public DbSet<BinTransferAudit> BinTransferAudits { get; set; }
        public DbSet<WarehouseTransferAudit> WarehouseTransferAudits { get; set; }
        public DbSet<Stock> Stocks { get; set; }
        public DbSet<StockLedger> StockLedgers { get; set; }
        public DbSet<StockAdjustment> StockAdjustments { get; set; }
        public DbSet<StockAdjustmentItem> StockAdjustmentItems { get; set; }
        public DbSet<StockTransfer> StockTransfers { get; set; }
        public DbSet<StockTransferItem> StockTransferItems { get; set; }
        public DbSet<StockAudit> StockAudits { get; set; }
        public DbSet<StockAuditItem> StockAuditItems { get; set; }
            public DbSet<Customer> Customers { get; set; }
        public DbSet<Barcode> Barcodes { get; set; }

        public DbSet<CustomerActivity> CustomerActivities { get; set; }
        public DbSet<CustomerContact> CustomerContacts { get; set; }
        public DbSet<CustomerAddress> CustomerAddresses { get; set; }
        public DbSet<CustomerPaymentTerm> CustomerPaymentTerms { get; set; }
        public DbSet<CustomerBankDetail> CustomerBankDetails { get; set; }
        public DbSet<SalesOrder> SalesOrders { get; set; }

        public DbSet<SalesOrderItem> SalesOrderItems { get; set; }

        public DbSet<CustomerPayment> CustomerPayments { get; set; }

        public DbSet<CustomerLedger> CustomerLedgers { get; set; }

        public DbSet<SalesReturn> SalesReturns { get; set; }

        public DbSet<SalesReturnItem> SalesReturnItems { get; set; }

        public DbSet<RefundTransaction> RefundTransactions { get; set; }

        public DbSet<ReturnHistory> ReturnHistories { get; set; }

        public DbSet<CustomerReturnAdjustment> CustomerReturnAdjustments { get; set; }

        public DbSet<Exchange> Exchanges { get; set; }

        public DbSet<Inspection> Inspections { get; set; }

        public DbSet<Damage> Damages { get; set; }
        public DbSet<CreditNote> CreditNotes { get; set; }
        public DbSet<Refund> Refunds { get; set; }
        public DbSet<Invoice> Invoices { get; set; }

        public DbSet<InvoiceItem> InvoiceItems { get; set; }

        public DbSet<PurchaseOrder> PurchaseOrders { get; set; }

        public DbSet<PurchaseOrderItem> PurchaseOrderItems { get; set; }

        public DbSet<GoodsReceipt> GoodsReceipts { get; set; }

        public DbSet<GoodsReceiptItem> GoodsReceiptItems { get; set; }

        public DbSet<SupplierPayment> SupplierPayments { get; set; }

        

        public DbSet<Notification> Notifications { get; set; }

        public DbSet<AuditLog> AuditLogs { get; set; }

        public DbSet<SystemSetting> SystemSettings { get; set; }


        public DbSet<SystemSettingSection> SystemSettingSections { get; set; }

        public DbSet<SystemSettingRule> SystemSettingRules { get; set; }

        public DbSet<PurchaseIndent> PurchaseIndents { get; set; }

        public DbSet<PurchaseIndentItem> PurchaseIndentItems { get; set; }


        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<UserToken>()
                .ToTable("user_tokens");

            modelBuilder.Entity<LoginHistory>()
            .ToTable("login_history");

            modelBuilder.Entity<LoginHistory>()
                .HasKey(x => x.LoginHistoryId);

            modelBuilder.Entity<LoginHistory>()
            .HasOne(l => l.User)
            .WithMany()
            .HasForeignKey(l => l.UserId)
             .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Role>(entity =>
            {
                entity.ToTable("roles");

                entity.HasKey(x => x.RoleId);

                entity.Property(x => x.RoleId)
                    .HasColumnName("role_id");

                entity.Property(x => x.RoleName)
                    .HasColumnName("role_name");
            });


            modelBuilder.Entity<Module>(entity =>
            {
                entity.ToTable("modules");

                entity.HasKey(x => x.ModuleId);

                entity.Property(x => x.ModuleId)
                    .HasColumnName("ModuleId");

                entity.Property(x => x.ModuleKey)
                    .HasColumnName("ModuleKey");

                entity.Property(x => x.ModuleName)
                    .HasColumnName("ModuleName");

                entity.Property(x => x.Category)
                    .HasColumnName("Category");

                entity.Property(x => x.Description)
                    .HasColumnName("Description");

                entity.Property(x => x.DisplayOrder)
                    .HasColumnName("DisplayOrder");

                entity.Property(x => x.IsActive)
                    .HasColumnName("IsActive");
            });

            modelBuilder.Entity<RolePermission>(entity =>
            {
                entity.ToTable("role_permissions");

                entity.HasKey(x => x.PermissionId);

                entity.HasOne(x => x.Role)
    .WithMany(r => r.RolePermissions)
    .HasForeignKey(x => x.RoleId)
    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(x => x.Module)
                    .WithMany(m => m.RolePermissions)
                    .HasForeignKey(x => x.ModuleId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<User>()
                .Property(user => user.Email)
                .HasMaxLength(256);

            modelBuilder.Entity<User>()
                .HasIndex(user => user.Email)
                .IsUnique();

            modelBuilder.Entity<Otp>()
                .Property(otp => otp.Email)
                .HasMaxLength(256);

            modelBuilder.Entity<Otp>()
                .Property(otp => otp.Code)
                .HasMaxLength(12);

            modelBuilder.Entity<Otp>()
                .HasIndex(otp => new { otp.Email, otp.Code });

            modelBuilder.Entity<Product>()
                .Property(product => product.SKU)
                .HasMaxLength(128);

            modelBuilder.Entity<Product>()
                .Property(product => product.Barcode)
                .HasMaxLength(128);

            modelBuilder.Entity<Product>()
                .Property(product => product.Price)
                .HasPrecision(18, 2);

            modelBuilder.Entity<Product>()
                .Property(product => product.CostPrice)
                .HasPrecision(18, 2);

            modelBuilder.Entity<Product>()
                .HasIndex(product => product.SKU)
                .IsUnique();

            modelBuilder.Entity<Product>()
                .HasIndex(product => product.Barcode)
                .IsUnique();

            modelBuilder.Entity<Product>()
                .HasIndex(product => product.IsArchived);

            modelBuilder.Entity<Customer>()
                .Property(customer => customer.CustomerCode)
                .HasMaxLength(64);

            modelBuilder.Entity<Customer>()
                .HasIndex(customer => customer.CustomerCode)
                .IsUnique();

            modelBuilder.Entity<Category>()
                .Property(category => category.Name)
                .HasMaxLength(160);

            modelBuilder.Entity<Category>()
                .HasMany(category => category.SubCategories)
                .WithOne(subCategory => subCategory.Category)
                .HasForeignKey(subCategory => subCategory.CategoryId);

            modelBuilder.Entity<SubCategory>()
                .Property(subCategory => subCategory.Name)
                .HasMaxLength(160);

            modelBuilder.Entity<SubCategory>()
                .Property(subCategory => subCategory.Status)
                .HasMaxLength(32);

            modelBuilder.Entity<ProductVariant>()
                .Property(variant => variant.SKU)
                .HasMaxLength(128);

            modelBuilder.Entity<ProductVariant>()
                .Property(variant => variant.Price)
                .HasPrecision(18, 2);

            modelBuilder.Entity<ProductVariant>()
                .Property(variant => variant.CostPrice)
                .HasPrecision(18, 2);

            modelBuilder.Entity<ProductVariant>()
                .HasIndex(variant => new { variant.ProductId, variant.SKU })
                .IsUnique();

            modelBuilder.Entity<Brand>()
                .Property(brand => brand.Name)
                .HasMaxLength(160);

            modelBuilder.Entity<Brand>()
                .Property(brand => brand.Description)
                .HasMaxLength(500);

            modelBuilder.Entity<Brand>()
                .HasIndex(brand => brand.Name);

            modelBuilder.Entity<Unit>()
                .Property(unit => unit.Name)
                .HasMaxLength(120);

            modelBuilder.Entity<Unit>()
                .Property(unit => unit.ShortName)
                .HasMaxLength(32);

            modelBuilder.Entity<Unit>()
                .HasIndex(unit => unit.Name);

            modelBuilder.Entity<Unit>()
                .HasIndex(unit => unit.ShortName);

            modelBuilder.Entity<VariantAttributeValue>()
                .HasIndex(item => new { item.VariantId, item.AttributeId, item.ValueId })
                .IsUnique();

            modelBuilder.Entity<Stock>()
                .Property(stock => stock.Quantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<Stock>()
                .Property(stock => stock.ReservedQuantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<Stock>()
                .Property(stock => stock.AvailableQuantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<StockMovement>()
                .Property(movement => movement.MovementType)
                .HasMaxLength(20);

            modelBuilder.Entity<StockMovement>()
                .Property(movement => movement.ReferenceType)
                .HasMaxLength(40);

            modelBuilder.Entity<StockMovement>()
                .Property(movement => movement.Quantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<StockLedger>()
                .Property(ledger => ledger.OpeningQty)
                .HasPrecision(18, 2);

            modelBuilder.Entity<StockLedger>()
                .Property(ledger => ledger.ChangeQty)
                .HasPrecision(18, 2);

            modelBuilder.Entity<StockLedger>()
                .Property(ledger => ledger.ClosingQty)
                .HasPrecision(18, 2);

            modelBuilder.Entity<PutawayAudit>()
                .Property(audit => audit.Quantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<PutawayAudit>()
                .Property(audit => audit.UserName)
                .HasMaxLength(256);

            modelBuilder.Entity<BinTransferAudit>()
                .Property(audit => audit.Quantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<BinTransferAudit>()
                .Property(audit => audit.UserName)
                .HasMaxLength(256);

            modelBuilder.Entity<WarehouseTransferAudit>()
                .Property(audit => audit.Quantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<WarehouseTransferAudit>()
                .Property(audit => audit.UserName)
                .HasMaxLength(256);

            modelBuilder.Entity<Invoice>()
                .Property(invoice => invoice.Status)
                .HasMaxLength(32);

            modelBuilder.Entity<Invoice>()
                .Property(invoice => invoice.TotalAmount)
                .HasPrecision(18, 2);

            modelBuilder.Entity<Invoice>()
                .Property(invoice => invoice.PaidAmount)
                .HasPrecision(18, 2);

            modelBuilder.Entity<Invoice>()
                .Property(invoice => invoice.BalanceAmount)
                .HasPrecision(18, 2);

            modelBuilder.Entity<InvoiceItem>()
                .Property(item => item.Quantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<InvoiceItem>()
                .Property(item => item.Price)
                .HasPrecision(18, 2);

            modelBuilder.Entity<InvoiceItem>()
                .Property(item => item.Total)
                .HasPrecision(18, 2);

            modelBuilder.Entity<SalesReturn>()
                .Property(item => item.TotalAmount)
                .HasPrecision(18, 2);

            modelBuilder.Entity<SalesReturn>()
                .Property(item => item.InvoiceAdjustmentAmount)
                .HasPrecision(18, 2);

            modelBuilder.Entity<SalesReturn>()
                .Property(item => item.RefundedAmount)
                .HasPrecision(18, 2);

            modelBuilder.Entity<SalesReturn>()
                .Property(item => item.Status)
                .HasMaxLength(32);

            modelBuilder.Entity<SalesReturnItem>()
                .Property(item => item.Quantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<SalesReturnItem>()
                .Property(item => item.Price)
                .HasPrecision(18, 2);

            modelBuilder.Entity<RefundTransaction>()
                .Property(item => item.RefundAmount)
                .HasPrecision(18, 2);

            modelBuilder.Entity<RefundTransaction>()
                .Property(item => item.Status)
                .HasMaxLength(32);

            modelBuilder.Entity<CustomerReturnAdjustment>()
                .Property(item => item.Amount)
                .HasPrecision(18, 2);

            modelBuilder.Entity<CustomerReturnAdjustment>()
                .Property(item => item.AdjustmentType)
                .HasMaxLength(64);

            modelBuilder.Entity<CustomerReturnAdjustment>()
                .Property(item => item.Status)
                .HasMaxLength(32);

            modelBuilder.Entity<Customer>()
                .Property(customer => customer.CreditLimit)
                .HasPrecision(18, 2);

            modelBuilder.Entity<Customer>()
                .Property(customer => customer.OutstandingBalance)
                .HasPrecision(18, 2);

            modelBuilder.Entity<CustomerContact>()
                .HasIndex(contact => contact.CustomerId);

            modelBuilder.Entity<CustomerAddress>()
                .HasIndex(address => address.CustomerId);

            modelBuilder.Entity<CustomerPaymentTerm>()
                .Property(term => term.CreditLimit)
                .HasPrecision(18, 2);

            modelBuilder.Entity<CustomerPaymentTerm>()
                .HasIndex(term => term.CustomerId);

            modelBuilder.Entity<CustomerBankDetail>()
                .HasIndex(bank => bank.CustomerId);

            modelBuilder.Entity<CustomerLedger>()
                .Property(ledger => ledger.Debit)
                .HasPrecision(18, 2);

            modelBuilder.Entity<CustomerLedger>()
                .Property(ledger => ledger.Credit)
                .HasPrecision(18, 2);

            modelBuilder.Entity<CustomerLedger>()
                .Property(ledger => ledger.Balance)
                .HasPrecision(18, 2);

            modelBuilder.Entity<CustomerPayment>()
                .Property(payment => payment.Amount)
                .HasPrecision(18, 2);

            modelBuilder.Entity<CustomerPayment>()
                .Property(payment => payment.ReferenceNumber)
                .HasMaxLength(100);

            modelBuilder.Entity<CustomerPayment>()
                .Property(payment => payment.Notes)
                .HasMaxLength(500);

            modelBuilder.Entity<Stock>()
                .HasIndex(stock => new { stock.ProductId, stock.WarehouseId, stock.VariantId })
                .IsUnique();

            modelBuilder.Entity<Supplier>()
                .Property(supplier => supplier.Email)
                .HasMaxLength(256);

            modelBuilder.Entity<Supplier>()
                .HasIndex(supplier => supplier.Email);

            modelBuilder.Entity<Warehouse>()
                .Property(warehouse => warehouse.Name)
                .HasMaxLength(160);

            modelBuilder.Entity<Warehouse>()
                .HasIndex(warehouse => warehouse.Name);




            modelBuilder.Entity<PurchaseIndent>()
    .HasMany(x => x.Items)
    .WithOne(x => x.PurchaseIndent)
    .HasForeignKey(x => x.PurchaseIndentId)
    .OnDelete(DeleteBehavior.Cascade);


            modelBuilder.Entity<PurchaseIndent>()
    .HasOne(x => x.RequestedByUser)
    .WithMany()
    .HasForeignKey(x => x.RequestedBy)
    .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<PurchaseIndentItem>()
                .HasOne(x => x.Product)
                .WithMany(x => x.PurchaseIndentItems)
                .HasForeignKey(x => x.ProductId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<PurchaseIndentItem>()
                .HasOne(x => x.Unit)
                .WithMany(x => x.PurchaseIndentItems)
                .HasForeignKey(x => x.UnitId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<PurchaseIndent>()
                .HasIndex(x => x.IndentNumber)
                .IsUnique();

            modelBuilder.Entity<PurchaseIndent>()
                .Property(x => x.TotalQuantity)
                .HasPrecision(18, 2);

            modelBuilder.Entity<PurchaseIndentItem>()
                .Property(x => x.RequiredQty)
                .HasPrecision(18, 2);

            modelBuilder.Entity<PurchaseIndentItem>()
                .Property(x => x.AvailableStock)
                .HasPrecision(18, 2);


        }


    }
}
