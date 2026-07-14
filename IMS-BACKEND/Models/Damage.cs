using System.ComponentModel.DataAnnotations.Schema;

namespace IMSBackend.Models
{
    [Table("damages")]
    public class Damage
    {
        [Column("damage_id")]
        public int DamageId { get; set; }

        [Column("return_id")]
        public int ReturnId { get; set; }

        [Column("inspection_id")]
        public int? InspectionId { get; set; }

        [Column("product_id")]
        public int ProductId { get; set; }

        [Column("sku")]
        public string? Sku { get; set; }

        [Column("damage_type")]
        public string? DamageType { get; set; }

        [Column("severity")]
        public string? Severity { get; set; }

        [Column("action_taken")]
        public string? ActionTaken { get; set; }

        [Column("assessed_by")]
        public string? AssessedBy { get; set; }

        [Column("remarks")]
        public string? Remarks { get; set; }

        [Column("status")]
        public string Status { get; set; } = "Pending";

        [Column("created_at")]
        public DateTime CreatedAt { get; set; }

        [Column("updated_at")]
        public DateTime? UpdatedAt { get; set; }
    }
}