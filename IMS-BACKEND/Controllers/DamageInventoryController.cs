using IMSBackend.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class DamageInventoryController : ControllerBase
    {
        private readonly AppDbContext _context;

        public DamageInventoryController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetDamageInventory()
        {
            var data = await _context.Damages
                .OrderByDescending(x => x.DamageId)
                .ToListAsync();

            return Ok(data);
        }
    }
}