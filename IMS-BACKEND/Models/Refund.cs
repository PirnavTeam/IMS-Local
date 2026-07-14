public class Refund
{
    public int RefundId { get; set; }

    public int ReturnId { get; set; }

    public int CustomerId { get; set; }

    public string RefundReference { get; set; }

    public string RefundMethod { get; set; }

    public DateTime RefundDate { get; set; }

    public decimal Amount { get; set; }

    public string Status { get; set; } = "Pending";

    public DateTime CreatedAt { get; set; }

    public DateTime? UpdatedAt { get; set; }
}