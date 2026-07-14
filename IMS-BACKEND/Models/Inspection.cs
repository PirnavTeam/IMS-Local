using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace IMSBackend.Models
{
    [Table("inspections")]
    public class Inspection
    {
        [Key]
        [Column("inspection_id")]
        public int InspectionId { get; set; }

        [Column("return_id")]
        public int ReturnId { get; set; }

        [Column("inspector_name")]
        public string? InspectorName { get; set; }

        [Column("inspection_date")]
        public DateTime InspectionDate { get; set; }

        [Column("product_condition")]
        public string? ProductCondition { get; set; }

        [Column("decision")]
        public string? Decision { get; set; }

        [Column("final_action")]
        public string? FinalAction { get; set; }

        [Column("remarks")]
        public string? Remarks { get; set; }

        [Column("photo_path")]
        public string? PhotoPath { get; set; }

        [Column("status")]
        public string? Status { get; set; }

        [Column("created_at")]
        public DateTime CreatedAt { get; set; }

        [Column("updated_at")]
        public DateTime? UpdatedAt { get; set; }
    }
}