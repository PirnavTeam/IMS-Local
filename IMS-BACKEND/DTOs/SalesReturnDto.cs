namespace IMSBackend.DTOs
{
    public class SalesReturnDto
    {
        public int? InvoiceId { get; set; }

        public int? CustomerId { get; set; }

        public int ProductId { get; set; }

        public int? VariantId { get; set; }

        public decimal Quantity { get; set; }

        public decimal Price { get; set; }

        public DateTime ReturnDate { get; set; }

        public string? Reason { get; set; }
    }

    public class ReturnStatusActionDto
    {
        public string? Comments { get; set; }
    }

    public class ReturnRefundDto
    {
        public decimal RefundAmount { get; set; }

        public string? RefundMethod { get; set; }

        public DateTime? RefundDate { get; set; }

        public string? Notes { get; set; }
    }
}
