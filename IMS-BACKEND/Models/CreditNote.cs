using System.ComponentModel.DataAnnotations.Schema;

namespace IMSBackend.Models
{
    [Table("credit_notes")]
    public class CreditNote
    {
        [Column("credit_note_id")]
        public int CreditNoteId { get; set; }

        [Column("return_id")]
        public int ReturnId { get; set; }

        [Column("customer_id")]
        public int CustomerId { get; set; }

        [Column("credit_note_number")]
        public string CreditNoteNumber { get; set; }

        [Column("amount")]
        public decimal Amount { get; set; }

        [Column("used_amount")]
        public decimal UsedAmount { get; set; }

        [Column("remaining_amount")]
        public decimal RemainingAmount { get; set; }

        [Column("status")]
        public string Status { get; set; } = "Active";

        [Column("created_at")]
        public DateTime CreatedAt { get; set; }

        [Column("updated_at")]
        public DateTime? UpdatedAt { get; set; }
    }
}