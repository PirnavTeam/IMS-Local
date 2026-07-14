using IMSBackend.Data;
using IMSBackend.DTOs;
using IMSBackend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class CreditNotesController : ControllerBase
    {
        private readonly AppDbContext _context;

        public CreditNotesController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetCreditNotes()
        {
            var creditNotes = await _context.CreditNotes
                .OrderByDescending(x => x.CreditNoteId)
                .ToListAsync();

            return Ok(creditNotes);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetCreditNote(int id)
        {
            var creditNote = await _context.CreditNotes
                .FirstOrDefaultAsync(x => x.CreditNoteId == id);

            if (creditNote == null)
                return NotFound("Credit Note not found.");

            return Ok(creditNote);
        }

        [HttpPost]
        public async Task<IActionResult> CreateCreditNote([FromBody] CreditNoteDto dto)
        {
            try
            {
                var creditNote = new CreditNote
                {
                    ReturnId = dto.ReturnId,
                    CustomerId = dto.CustomerId,
                    CreditNoteNumber = dto.CreditNoteNumber,
                    Amount = dto.Amount,
                    UsedAmount = 0,
                    RemainingAmount = dto.Amount,
                    Status = "Active",
                    CreatedAt = DateTime.UtcNow
                };

                _context.CreditNotes.Add(creditNote);
                await _context.SaveChangesAsync();

                return Ok(creditNote);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.InnerException?.Message ?? ex.Message);
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateCreditNote(int id, [FromBody] CreditNoteDto dto)
        {
            var creditNote = await _context.CreditNotes
                .FirstOrDefaultAsync(x => x.CreditNoteId == id);

            if (creditNote == null)
                return NotFound("Credit Note not found.");

            creditNote.ReturnId = dto.ReturnId;
            creditNote.CustomerId = dto.CustomerId;
            creditNote.CreditNoteNumber = dto.CreditNoteNumber;
            creditNote.Amount = dto.Amount;

            // Reset remaining amount only if credit note not used yet
            if (creditNote.UsedAmount == 0)
            {
                creditNote.RemainingAmount = dto.Amount;
            }

            creditNote.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return Ok(creditNote);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteCreditNote(int id)
        {
            var creditNote = await _context.CreditNotes
                .FirstOrDefaultAsync(x => x.CreditNoteId == id);

            if (creditNote == null)
                return NotFound("Credit Note not found.");

            _context.CreditNotes.Remove(creditNote);
            await _context.SaveChangesAsync();

            return Ok("Credit Note deleted successfully.");
        }
    }
}