public class InvoiceItemDto
{
    public int ProductId { get; set; }

    public int? VariantId { get; set; }

    public decimal Quantity { get; set; }

    public decimal Price { get; set; }
}