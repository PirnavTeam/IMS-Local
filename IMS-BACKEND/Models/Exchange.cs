public class Exchange
{
    public int ExchangeId { get; set; }

    public int ReturnId { get; set; }
    public int CustomerId { get; set; }

    public int OldProductId { get; set; }
    public decimal OldQty { get; set; }
    public decimal OldProductValue { get; set; }

    public int NewProductId { get; set; }
    public decimal NewQty { get; set; }
    public decimal NewProductValue { get; set; }

    public decimal DifferenceAmount { get; set; }

    public string? SettlementType { get; set; }
    public decimal SettlementAmount { get; set; }

    public string Status { get; set; } = "Pending";

    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}