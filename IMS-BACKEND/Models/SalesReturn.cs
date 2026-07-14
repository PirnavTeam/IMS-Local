using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace IMSBackend.Models
{
    [Table("sales_returns")]
    public class SalesReturn
    {
        [Key]
        [Column("return_id")]
        public int ReturnId { get; set; }

        [Column("invoice_id")]
        public int? InvoiceId { get; set; }

        [Column("customer_id")]
        public int? CustomerId { get; set; }

        [Column("return_date")]
        public DateTime? ReturnDate { get; set; }

        [Column("total_amount")]
        public decimal? TotalAmount { get; set; }

        [Column("reason")]
        public string? Reason { get; set; }

        [Column("status")]
        public string Status { get; set; } = "Pending";

        [Column("created_by")]
        public string? CreatedBy { get; set; }

        [Column("created_at")]
        public DateTime CreatedAt { get; set; }

        [Column("approved_by")]
        public string? ApprovedBy { get; set; }

        [Column("approved_at")]
        public DateTime? ApprovedAt { get; set; }

        [Column("rejected_by")]
        public string? RejectedBy { get; set; }

        [Column("rejected_at")]
        public DateTime? RejectedAt { get; set; }

        [Column("processed_by")]
        public string? ProcessedBy { get; set; }

        [Column("processed_at")]
        public DateTime? ProcessedAt { get; set; }

        [Column("refunded_by")]
        public string? RefundedBy { get; set; }

        [Column("refunded_at")]
        public DateTime? RefundedAt { get; set; }

        [Column("invoice_adjustment_amount")]
        public decimal InvoiceAdjustmentAmount { get; set; }

        [Column("refunded_amount")]
        public decimal RefundedAmount { get; set; }
    }
}
