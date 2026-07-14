using IMSBackend.Data;
using IMSBackend.DTOs;
using IMSBackend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class DamagesController : ControllerBase
    {
        private readonly AppDbContext _context;

        public DamagesController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetDamages()
        {
            var damages = await _context.Damages
                .OrderByDescending(x => x.DamageId)
                .ToListAsync();

            return Ok(damages);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetDamage(int id)
        {
            var damage = await _context.Damages
                .FirstOrDefaultAsync(x => x.DamageId == id);

            if (damage == null)
                return NotFound("Damage record not found.");

            return Ok(damage);
        }

        [HttpPost]
        public async Task<IActionResult> CreateDamage(DamageDto dto)
        {
            var damage = new Damage
            {
                ReturnId = dto.ReturnId,
                InspectionId = dto.InspectionId,
                ProductId = dto.ProductId,
                Sku = dto.Sku,
                DamageType = dto.DamageType,
                Severity = dto.Severity,
                ActionTaken = dto.ActionTaken,
                AssessedBy = dto.AssessedBy,
                Remarks = dto.Remarks,
                Status = "Pending",
                CreatedAt = DateTime.UtcNow
            };

            try
            {
                _context.Damages.Add(damage);
                await _context.SaveChangesAsync();

                return Ok(damage);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.InnerException?.Message ?? ex.Message);
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateDamage(int id, DamageDto dto)
        {
            var damage = await _context.Damages
                .FirstOrDefaultAsync(x => x.DamageId == id);

            if (damage == null)
                return NotFound("Damage record not found.");

            damage.ReturnId = dto.ReturnId;
            damage.InspectionId = dto.InspectionId;
            damage.ProductId = dto.ProductId;
            damage.Sku = dto.Sku;
            damage.DamageType = dto.DamageType;
            damage.Severity = dto.Severity;
            damage.ActionTaken = dto.ActionTaken;
            damage.AssessedBy = dto.AssessedBy;
            damage.Remarks = dto.Remarks;
            damage.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return Ok(damage);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteDamage(int id)
        {
            var damage = await _context.Damages
                .FirstOrDefaultAsync(x => x.DamageId == id);

            if (damage == null)
                return NotFound("Damage record not found.");

            _context.Damages.Remove(damage);
            await _context.SaveChangesAsync();

            return Ok("Damage deleted successfully.");
        }
    }
}