using IMSBackend.Data;
using IMSBackend.DTOs;
using IMSBackend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ExchangesController : ControllerBase
    {
        private readonly AppDbContext _context;

        public ExchangesController(AppDbContext context)
        {
            _context = context;
        }




        [HttpGet]
        public async Task<IActionResult> GetExchanges()
        {
            var exchanges = await _context.Exchanges
                .OrderByDescending(x => x.ExchangeId)
                .ToListAsync();

            return Ok(exchanges);
        }




        [HttpGet("{id}")]
        public async Task<IActionResult> GetExchange(int id)
        {
            var exchange = await _context.Exchanges
                .FirstOrDefaultAsync(x => x.ExchangeId == id);

            if (exchange == null)
                return NotFound("Exchange not found.");

            return Ok(exchange);
        }






        [HttpPost]
        public async Task<IActionResult> CreateExchange([FromBody] ExchangeDto dto)
        {
            var exchange = new Exchange
            {
                ReturnId = dto.ReturnId,
                CustomerId = dto.CustomerId,

                OldProductId = dto.OldProductId,
                OldQty = dto.OldQty,

                NewProductId = dto.NewProductId,
                NewQty = dto.NewQty,

                SettlementType = dto.SettlementType,
                SettlementAmount = dto.SettlementAmount,

                Status = "Pending",
                CreatedAt = DateTime.UtcNow
            };

            _context.Exchanges.Add(exchange);
            await _context.SaveChangesAsync();

            return Ok(exchange);
        }





        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateExchange(int id, ExchangeDto dto)
        {
            var exchange = await _context.Exchanges
                .FirstOrDefaultAsync(x => x.ExchangeId == id);

            if (exchange == null)
                return NotFound("Exchange not found.");

            exchange.ReturnId = dto.ReturnId;
            exchange.CustomerId = dto.CustomerId;

            exchange.OldProductId = dto.OldProductId;
            exchange.OldQty = dto.OldQty;

            exchange.NewProductId = dto.NewProductId;
            exchange.NewQty = dto.NewQty;

            exchange.SettlementType = dto.SettlementType;
            exchange.SettlementAmount = dto.SettlementAmount;

            exchange.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return Ok(exchange);
        }






        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteExchange(int id)
        {
            var exchange = await _context.Exchanges
                .FirstOrDefaultAsync(x => x.ExchangeId == id);

            if (exchange == null)
                return NotFound("Exchange not found.");

            _context.Exchanges.Remove(exchange);

            await _context.SaveChangesAsync();

            return Ok("Exchange deleted successfully.");
        }




        [HttpPut("{id}/status")]
        public async Task<IActionResult> UpdateStatus(int id, string status)
        {
            var exchange = await _context.Exchanges.FindAsync(id);

            if (exchange == null)
                return NotFound();

            exchange.Status = status;
            exchange.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return Ok(exchange);
        }




        [HttpPost("{id}/move-next")]
        public async Task<IActionResult> MoveNext(int id)
        {
            var exchange = await _context.Exchanges.FindAsync(id);

            if (exchange == null)
                return NotFound();

            exchange.Status = exchange.Status switch
            {
                "Pending" => "Approved",
                "Approved" => "Product Received",
                "Product Received" => "Inspection",
                "Inspection" => "Exchange Allocated",
                "Exchange Allocated" => "Payment Adjustment",
                "Payment Adjustment" => "Completed",
                _ => exchange.Status
            };

            exchange.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return Ok(exchange);
        }





    }
}