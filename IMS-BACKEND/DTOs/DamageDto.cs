public class DamageDto
{
    public int ReturnId { get; set; }
    public int? InspectionId { get; set; }
    public int ProductId { get; set; }

    public string? Sku { get; set; }
    public string? DamageType { get; set; }
    public string? Severity { get; set; }
    public string? ActionTaken { get; set; }
    public string? AssessedBy { get; set; }
    public string? Remarks { get; set; }
}