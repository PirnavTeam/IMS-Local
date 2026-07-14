namespace IMSBackend.DTOs
{
    public class GoodsReceiptDto
    {
        public int PoId { get; set; }

        public int SupplierId { get; set; }

        public int WarehouseId { get; set; }

        public int ProductId { get; set; }

        public int? VariantId { get; set; }

        public decimal QuantityReceived { get; set; }

        public decimal Price { get; set; }

        public DateTime ReceiptDate { get; set; }

        public string? Notes { get; set; }
    }
}