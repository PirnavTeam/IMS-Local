using Microsoft.AspNetCore.Http;

public class InspectionDto
{
    public int ReturnId { get; set; }

    public string? InspectorName { get; set; }

    public DateTime InspectionDate { get; set; }

    public string? ProductCondition { get; set; }

    public string? Decision { get; set; }

    public string? FinalAction { get; set; }

    public string? Remarks { get; set; }

    public IFormFile? Photo { get; set; }
}