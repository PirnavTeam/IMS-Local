using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace IMSBackend.Models
{
    [Table("sales_return_items")]
    public class SalesReturnItem
    {
        [Key]
        [Column("id")]
        public int Id { get; set; }

        [Column("return_id")]
        public int? ReturnId { get; set; }

        [Column("product_id")]
        public int? ProductId { get; set; }

        [Column("variant_id")]
        public int? VariantId { get; set; }

        [Column("quantity")]
        public decimal? Quantity { get; set; }

        [Column("price")]
        public decimal? Price { get; set; }
    }
}