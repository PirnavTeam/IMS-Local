using System.Security.Claims;
using IMSBackend.Data;
using IMSBackend.DTOs;
using IMSBackend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Controllers
{
    [ApiController]
    [Route("api/putaway-stock")]
    public class PutawayStockController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ILogger<PutawayStockController> _logger;

        public PutawayStockController(
            AppDbContext context,
            ILogger<PutawayStockController> logger)
        {
            _context = context;
            _logger = logger;
        }

        [HttpPost]
        public async Task<IActionResult> Create(PutawayStockDto dto, CancellationToken cancellationToken)
        {
            if (dto.ProductId <= 0 || dto.WarehouseId <= 0 || dto.RackId <= 0 || dto.BinId <= 0)
                return BadRequest("Product, warehouse, rack, and bin are required.");

            if (dto.Quantity <= 0)
                return BadRequest("Quantity must be greater than zero.");

            var product = await _context.Products
                .AsNoTracking()
                .FirstOrDefaultAsync(item => item.ProductId == dto.ProductId && !item.IsDeleted, cancellationToken);

            if (product == null)
                return BadRequest("Invalid ProductId");

            var warehouse = await _context.Warehouses
                .AsNoTracking()
                .FirstOrDefaultAsync(item => item.WarehouseId == dto.WarehouseId, cancellationToken);

            if (warehouse == null)
                return BadRequest("Invalid WarehouseId");

            var rack = await _context.Racks
                .AsNoTracking()
                .FirstOrDefaultAsync(item =>
                    item.RackId == dto.RackId &&
                    item.WarehouseId == dto.WarehouseId,
                    cancellationToken);

            if (rack == null)
                return BadRequest("Rack does not belong to the selected warehouse.");

            var bin = await _context.Bins
                .AsNoTracking()
                .FirstOrDefaultAsync(item =>
                    item.BinId == dto.BinId &&
                    item.RackId == dto.RackId &&
                    item.WarehouseId == dto.WarehouseId,
                    cancellationToken);

            if (bin == null)
                return BadRequest("Bin does not belong to the selected rack and warehouse.");

            var stock = await _context.Stocks
                .AsNoTracking()
                .FirstOrDefaultAsync(item =>
                    item.ProductId == dto.ProductId &&
                    item.WarehouseId == dto.WarehouseId &&
                    item.VariantId == dto.VariantId,
                    cancellationToken);

            if (stock == null || stock.Quantity <= 0)
                return BadRequest("No warehouse stock is available for this product.");

            var allocatedQuantity = await _context.BinStocks
                .Where(item =>
                    item.ProductId == dto.ProductId &&
                    item.WarehouseId == dto.WarehouseId &&
                    item.VariantId == dto.VariantId)
                .SumAsync(item => (decimal?)item.Quantity, cancellationToken) ?? 0;

            var availableWarehouseQuantity = stock.Quantity - allocatedQuantity;

            if (dto.Quantity > availableWarehouseQuantity)
                return BadRequest($"Quantity exceeds available unallocated warehouse stock. Available: {availableWarehouseQuantity}.");

            var currentBinQuantity = await _context.BinStocks
                .Where(item => item.BinId == dto.BinId)
                .SumAsync(item => (decimal?)item.Quantity, cancellationToken) ?? 0;

            if (bin.Capacity.HasValue && currentBinQuantity + dto.Quantity > bin.Capacity.Value)
                return BadRequest($"Quantity exceeds bin capacity. Available bin capacity: {bin.Capacity.Value - currentBinQuantity}.");

            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            var binStock = await _context.BinStocks
                .FirstOrDefaultAsync(item =>
                    item.ProductId == dto.ProductId &&
                    item.WarehouseId == dto.WarehouseId &&
                    item.BinId == dto.BinId &&
                    item.VariantId == dto.VariantId,
                    cancellationToken);

            if (binStock == null)
            {
                binStock = new BinStock
                {
                    ProductId = dto.ProductId,
                    VariantId = dto.VariantId,
                    WarehouseId = dto.WarehouseId,
                    BinId = dto.BinId,
                    Quantity = dto.Quantity
                };

                _context.BinStocks.Add(binStock);
            }
            else
            {
                binStock.Quantity += dto.Quantity;
            }

            var audit = new PutawayAudit
            {
                ProductId = dto.ProductId,
                VariantId = dto.VariantId,
                WarehouseId = dto.WarehouseId,
                RackId = dto.RackId,
                BinId = dto.BinId,
                Quantity = dto.Quantity,
                UserId = GetCurrentUserId(),
                UserName = GetCurrentUserName(),
                CreatedAt = DateTime.UtcNow
            };

            _context.PutawayAudits.Add(audit);

            _context.StockMovements.Add(new StockMovement
            {
                ProductId = dto.ProductId,
                VariantId = dto.VariantId,
                WarehouseId = dto.WarehouseId,
                MovementType = "Putaway",
                Quantity = dto.Quantity,
                ReferenceType = "putaway",
                Notes = $"Putaway to Rack {rack.RackCode} / Bin {bin.BinCode}",
                CreatedAt = DateTime.UtcNow
            });

            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            _logger.LogInformation(
                "Warehouse putaway completed. ProductId={ProductId}, VariantId={VariantId}, WarehouseId={WarehouseId}, RackId={RackId}, BinId={BinId}, Quantity={Quantity}, BinStockId={BinStockId}, UserId={UserId}",
                dto.ProductId,
                dto.VariantId,
                dto.WarehouseId,
                dto.RackId,
                dto.BinId,
                dto.Quantity,
                binStock.BinStockId,
                audit.UserId);

            return Ok(new
            {
                binStock.BinStockId,
                dto.ProductId,
                dto.VariantId,
                dto.WarehouseId,
                dto.RackId,
                dto.BinId,
                binStock.Quantity,
                PutawayQuantity = dto.Quantity,
                AvailableWarehouseQuantity = availableWarehouseQuantity - dto.Quantity,
                AuditId = audit.PutawayAuditId
            });
        }

        private int? GetCurrentUserId()
        {
            var value =
                User.FindFirstValue(ClaimTypes.NameIdentifier) ??
                User.FindFirstValue("UserId") ??
                User.FindFirstValue("userId") ??
                User.FindFirstValue("sub");

            return int.TryParse(value, out var userId) ? userId : null;
        }

        private string? GetCurrentUserName()
        {
            return User.FindFirstValue(ClaimTypes.Name) ??
                User.FindFirstValue("name") ??
                User.FindFirstValue(ClaimTypes.Email);
        }
    }
}
