using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace IMSBackend.Models
{
    [Table("refund_transactions")]
    public class RefundTransaction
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

        [Column("refund_amount")]
        public decimal RefundAmount { get; set; }

        [Column("refund_method")]
        public string? RefundMethod { get; set; }

        [Column("refund_date")]
        public DateTime RefundDate { get; set; }

        [Column("status")]
        public string Status { get; set; } = "Pending";

        [Column("notes")]
        public string? Notes { get; set; }

        [Column("created_at")]
        public DateTime CreatedAt { get; set; }
    }
}
