using IMSBackend.Data;
using IMSBackend.DTOs;
using IMSBackend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class RefundsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public RefundsController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetRefunds()
        {
            return Ok(await _context.Refunds.ToListAsync());
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetRefund(int id)
        {
            var refund = await _context.Refunds.FindAsync(id);

            if (refund == null)
                return NotFound();

            return Ok(refund);
        }

        [HttpPost]
        public async Task<IActionResult> CreateRefund(RefundDto dto)
        {
            var refund = new Refund
            {
                ReturnId = dto.ReturnId,
                CustomerId = dto.CustomerId,
                RefundReference = dto.RefundReference,
                RefundMethod = dto.RefundMethod,
                RefundDate = dto.RefundDate,
                Amount = dto.Amount,
                Status = dto.Status,
                CreatedAt = DateTime.UtcNow
            };

            _context.Refunds.Add(refund);
            await _context.SaveChangesAsync();

            return Ok(refund);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateRefund(int id, RefundDto dto)
        {
            var refund = await _context.Refunds.FindAsync(id);

            if (refund == null)
                return NotFound();

            refund.ReturnId = dto.ReturnId;
            refund.CustomerId = dto.CustomerId;
            refund.RefundReference = dto.RefundReference;
            refund.RefundMethod = dto.RefundMethod;
            refund.RefundDate = dto.RefundDate;
            refund.Amount = dto.Amount;
            refund.Status = dto.Status;
            refund.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return Ok(refund);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteRefund(int id)
        {
            var refund = await _context.Refunds.FindAsync(id);

            if (refund == null)
                return NotFound();

            _context.Refunds.Remove(refund);
            await _context.SaveChangesAsync();

            return Ok("Refund deleted successfully.");
        }
    }
}