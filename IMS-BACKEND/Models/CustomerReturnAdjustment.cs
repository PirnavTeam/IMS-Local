using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace IMSBackend.Models
{
    [Table("customer_return_adjustments")]
    public class CustomerReturnAdjustment
    {
        [Key]
        [Column("id")]
        public int Id { get; set; }

        [Column("return_id")]
        public int ReturnId { get; set; }

        [Column("customer_id")]
        public int? CustomerId { get; set; }

        [Column("invoice_id")]
        public int? InvoiceId { get; set; }

        [Column("adjustment_type")]
        public string AdjustmentType { get; set; } = string.Empty;

        [Column("amount")]
        public decimal Amount { get; set; }

        [Column("status")]
        public string Status { get; set; } = "Completed";

        [Column("notes")]
        public string? Notes { get; set; }

        [Column("created_at")]
        public DateTime CreatedAt { get; set; }
    }
}
