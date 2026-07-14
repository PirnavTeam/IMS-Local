using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace IMSBackend.Models
{
    [Table("return_history")]
    public class ReturnHistory
    {
        [Key]
        [Column("id")]
        public int Id { get; set; }

        [Column("return_id")]
        public int ReturnId { get; set; }

        [Column("old_status")]
        public string? OldStatus { get; set; }

        [Column("new_status")]
        public string NewStatus { get; set; } = string.Empty;

        [Column("action")]
        public string Action { get; set; } = string.Empty;

        [Column("actor")]
        public string? Actor { get; set; }

        [Column("comments")]
        public string? Comments { get; set; }

        [Column("created_at")]
        public DateTime CreatedAt { get; set; }
    }
}
