using IMSBackend.Data;
using IMSBackend.DTOs;
using IMSBackend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class InspectionsController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IWebHostEnvironment _environment;

        public InspectionsController(
            AppDbContext context,
            IWebHostEnvironment environment)
        {
            _context = context;
            _environment = environment;
        }

        // GET: api/Inspections
        [HttpGet]
        public async Task<IActionResult> GetInspections()
        {
            var inspections = await _context.Inspections
                .OrderByDescending(x => x.InspectionId)
                .ToListAsync();

            return Ok(inspections);
        }

        // GET: api/Inspections/5
        [HttpGet("{id}")]
        public async Task<IActionResult> GetInspection(int id)
        {
            var inspection = await _context.Inspections
                .FirstOrDefaultAsync(x => x.InspectionId == id);

            if (inspection == null)
                return NotFound("Inspection not found.");

            return Ok(inspection);
        }

        // POST: api/Inspections
        [HttpPost]
        public async Task<IActionResult> CreateInspection([FromForm] InspectionDto dto)
        {
            try
            {
                string? photoPath = null;

                if (dto.Photo != null)
                {
                    var root = _environment.WebRootPath;

                    if (string.IsNullOrEmpty(root))
                    {
                        root = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
                    }

                    var folder = Path.Combine(root, "uploads", "inspections");

                    if (!Directory.Exists(folder))
                        Directory.CreateDirectory(folder);

                    var fileName = Guid.NewGuid() + Path.GetExtension(dto.Photo.FileName);

                    var filePath = Path.Combine(folder, fileName);

                    using var stream = new FileStream(filePath, FileMode.Create);
                    await dto.Photo.CopyToAsync(stream);

                    photoPath = "/uploads/inspections/" + fileName;
                }

                var inspection = new Inspection
                {
                    ReturnId = dto.ReturnId,
                    InspectorName = dto.InspectorName,
                    InspectionDate = dto.InspectionDate,
                    ProductCondition = dto.ProductCondition,
                    Decision = dto.Decision,
                    FinalAction = dto.FinalAction,
                    Remarks = dto.Remarks,
                    PhotoPath = photoPath,
                    Status = "Pending",
                    CreatedAt = DateTime.UtcNow
                };

                _context.Inspections.Add(inspection);

                Console.WriteLine("ReturnId = " + dto.ReturnId);
                Console.WriteLine("Inspector = " + dto.InspectorName);
                Console.WriteLine("Photo = " + (dto.Photo != null));
                await _context.SaveChangesAsync();

                return Ok(inspection);
            }
            catch (Exception ex)
            {
                return StatusCode(500, ex.ToString());
            }
        }

        // PUT: api/Inspections/5
        // PUT: api/Inspections/5
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateInspection(int id, [FromForm] InspectionDto dto)
        {
            var inspection = await _context.Inspections
                .FirstOrDefaultAsync(x => x.InspectionId == id);

            if (inspection == null)
                return NotFound("Inspection not found.");

            inspection.ReturnId = dto.ReturnId;
            inspection.InspectorName = dto.InspectorName;
            inspection.InspectionDate = dto.InspectionDate;
            inspection.ProductCondition = dto.ProductCondition;
            inspection.Decision = dto.Decision;
            inspection.FinalAction = dto.FinalAction;
            inspection.Remarks = dto.Remarks;

            if (dto.Photo != null)
            {
                var root = _environment.WebRootPath;

                if (string.IsNullOrEmpty(root))
                {
                    root = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
                }

                var folder = Path.Combine(root, "uploads", "inspections");

                if (!Directory.Exists(folder))
                    Directory.CreateDirectory(folder);

                var fileName = Guid.NewGuid() + Path.GetExtension(dto.Photo.FileName);

                var filePath = Path.Combine(folder, fileName);

                using var stream = new FileStream(filePath, FileMode.Create);
                await dto.Photo.CopyToAsync(stream);

                inspection.PhotoPath = "/uploads/inspections/" + fileName;
            }

            inspection.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return Ok(inspection);
        }

        // DELETE: api/Inspections/5
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteInspection(int id)
        {
            var inspection = await _context.Inspections
                .FirstOrDefaultAsync(x => x.InspectionId == id);

            if (inspection == null)
                return NotFound("Inspection not found.");

            _context.Inspections.Remove(inspection);
            await _context.SaveChangesAsync();

            return Ok("Inspection deleted successfully.");
        }
    }
}