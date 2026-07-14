using System.Security.Claims;
using IMSBackend.Contracts;
using IMSBackend.Data;
using IMSBackend.DTOs;
using IMSBackend.Models;
using IMSBackend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class SalesReturnsController : ControllerBase
    {
        private const string Pending = "Pending";
        private const string Approved = "Approved";
        private const string Rejected = "Rejected";
        private const string Processed = "Processed";
        private const string Refunded = "Refunded";
        private const int FallbackWarehouseId = 1;

        private readonly AppDbContext _context;
        private readonly AuditLogService _auditLogService;
        private readonly ILogger<SalesReturnsController> _logger;

        public SalesReturnsController(
            AppDbContext context,
            AuditLogService auditLogService,
            ILogger<SalesReturnsController> logger)
        {
            _context = context;
            _auditLogService = auditLogService;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetSalesReturns(
            string? status = null,
            int? customerId = null,
            int? invoiceId = null,
            DateTime? fromDate = null,
            DateTime? toDate = null,
            CancellationToken cancellationToken = default)
        {
            var query =
                from r in _context.SalesReturns.AsNoTracking()
                join c in _context.Customers.AsNoTracking()
                    on r.CustomerId equals c.CustomerId into customerGroup
                from customer in customerGroup.DefaultIfEmpty()
                join i in _context.Invoices.AsNoTracking()
                    on r.InvoiceId equals i.InvoiceId into invoiceGroup
                from invoice in invoiceGroup.DefaultIfEmpty()
                select new
                {
                    r.ReturnId,
                    r.InvoiceId,
                    InvoiceNumber = invoice != null ? invoice.InvoiceNumber : null,
                    r.CustomerId,
                    Customer = customer != null ? customer.Name : "No customer",
                    r.TotalAmount,
                    r.ReturnDate,
                    r.Reason,
                    r.Status,
                    r.CreatedBy,
                    r.CreatedAt,
                    r.ApprovedBy,
                    r.ApprovedAt,
                    r.RejectedBy,
                    r.RejectedAt,
                    r.ProcessedBy,
                    r.ProcessedAt,
                    r.RefundedBy,
                    r.RefundedAt,
                    r.InvoiceAdjustmentAmount,
                    r.RefundedAmount,
                    ItemCount = _context.SalesReturnItems.Count(item => item.ReturnId == r.ReturnId)
                };

            if (!string.IsNullOrWhiteSpace(status))
            {
                var normalizedStatus = NormalizeStatus(status);
                query = query.Where(item => item.Status == normalizedStatus);
            }

            if (customerId.HasValue)
            {
                query = query.Where(item => item.CustomerId == customerId.Value);
            }

            if (invoiceId.HasValue)
            {
                query = query.Where(item => item.InvoiceId == invoiceId.Value);
            }

            if (fromDate.HasValue)
            {
                query = query.Where(item => item.ReturnDate >= fromDate.Value.Date);
            }

            if (toDate.HasValue)
            {
                query = query.Where(item => item.ReturnDate < toDate.Value.Date.AddDays(1));
            }

            var data = await query
                .OrderByDescending(item => item.ReturnId)
                .ToListAsync(cancellationToken);

            return Ok(ApiResponse<object>.Ok(data, traceId: HttpContext.TraceIdentifier));
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetSalesReturn(int id, CancellationToken cancellationToken)
        {
            var salesReturn = await GetReturnDetails(id, cancellationToken);

            if (salesReturn == null)
            {
                return NotFound(ApiResponse<object>.Fail("Return not found.", traceId: HttpContext.TraceIdentifier));
            }

            return Ok(ApiResponse<object>.Ok(salesReturn, traceId: HttpContext.TraceIdentifier));
        }

        [HttpGet("{id:int}/history")]
        public async Task<IActionResult> GetReturnHistory(int id, CancellationToken cancellationToken)
        {
            var exists = await _context.SalesReturns
                .AsNoTracking()
                .AnyAsync(item => item.ReturnId == id, cancellationToken);

            if (!exists)
            {
                return NotFound(ApiResponse<object>.Fail("Return not found.", traceId: HttpContext.TraceIdentifier));
            }

            var history = await _context.ReturnHistories
                .AsNoTracking()
                .Where(item => item.ReturnId == id)
                .OrderBy(item => item.CreatedAt)
                .ToListAsync(cancellationToken);

            return Ok(ApiResponse<object>.Ok(history, traceId: HttpContext.TraceIdentifier));
        }

        [HttpPost]
        public async Task<IActionResult> CreateSalesReturn(
            [FromBody] SalesReturnDto dto,
            CancellationToken cancellationToken)
        {
            Console.WriteLine("===== SALES RETURN DTO =====");
            Console.WriteLine($"InvoiceId = {dto.InvoiceId}");
            Console.WriteLine($"CustomerId = {dto.CustomerId}");
            Console.WriteLine($"ProductId = {dto.ProductId}");
            Console.WriteLine($"VariantId = {dto.VariantId}");
            Console.WriteLine($"Quantity = {dto.Quantity}");
            Console.WriteLine($"Price = {dto.Price}");
            Console.WriteLine($"Reason = {dto.Reason}");
            Console.WriteLine("===========================");
            if (!CanCreate())
            {
                return Forbid();
            }

            var validationError = await ValidateReturnPayload(dto, null, cancellationToken);
            if (validationError != null)
            {
                return BadRequest(ApiResponse<object>.Fail(validationError, traceId: HttpContext.TraceIdentifier));
            }

            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            try
            {
                var now = DateTime.UtcNow;
                var total = dto.Quantity * dto.Price;
                var actor = CurrentActor();

                var salesReturn = new SalesReturn
                {
                    InvoiceId = dto.InvoiceId,
                    CustomerId = dto.CustomerId,
                    ReturnDate = dto.ReturnDate,
                    TotalAmount = total,
                    Reason = dto.Reason?.Trim(),
                    Status = Pending,
                    CreatedBy = actor,
                    CreatedAt = now
                };

                _context.SalesReturns.Add(salesReturn);
                await _context.SaveChangesAsync(cancellationToken);

                _context.SalesReturnItems.Add(new SalesReturnItem
                {
                    ReturnId = salesReturn.ReturnId,
                    ProductId = dto.ProductId,
                    VariantId = dto.VariantId > 0 ? dto.VariantId : null,
                    Quantity = dto.Quantity,
                    Price = dto.Price
                });

                AddHistory(salesReturn.ReturnId, null, Pending, "Created", actor, dto.Reason, now);

                await _auditLogService.LogAsync(
                    "SALES_RETURN_CREATED",
                    "Returns",
                    salesReturn.ReturnId,
                    $"Sales return RET-{salesReturn.ReturnId:000} created",
                    "sales_returns",
                    cancellationToken);

                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);

                var created = await GetReturnDetails(salesReturn.ReturnId, cancellationToken);
                return CreatedAtAction(
                    nameof(GetSalesReturn),
                    new { id = salesReturn.ReturnId },
                    ApiResponse<object>.Ok(created, "Sales return created and sent for approval.", HttpContext.TraceIdentifier));
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync(cancellationToken);
                _logger.LogError(exception, "Sales return create failed. TraceId: {TraceId}", HttpContext.TraceIdentifier);
                return StatusCode(500, ApiResponse<object>.Fail(GetInnermostMessage(exception), traceId: HttpContext.TraceIdentifier));
            }
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateSalesReturn(
            int id,
            [FromBody] SalesReturnDto dto,
            CancellationToken cancellationToken)
        {
            if (!CanCreate())
            {
                return Forbid();
            }

            var salesReturn = await _context.SalesReturns
                .FirstOrDefaultAsync(item => item.ReturnId == id, cancellationToken);

            if (salesReturn == null)
            {
                return NotFound(ApiResponse<object>.Fail("Return not found.", traceId: HttpContext.TraceIdentifier));
            }

            if (salesReturn.Status != Pending)
            {
                return Conflict(ApiResponse<object>.Fail("Only pending returns can be edited.", traceId: HttpContext.TraceIdentifier));
            }

            var validationError = await ValidateReturnPayload(dto, id, cancellationToken);
            if (validationError != null)
            {
                return BadRequest(ApiResponse<object>.Fail(validationError, traceId: HttpContext.TraceIdentifier));
            }

            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            try
            {
                salesReturn.InvoiceId = dto.InvoiceId;
                salesReturn.CustomerId = dto.CustomerId;
                salesReturn.ReturnDate = dto.ReturnDate;
                salesReturn.TotalAmount = dto.Quantity * dto.Price;
                salesReturn.Reason = dto.Reason?.Trim();

                var existingItems = await _context.SalesReturnItems
                    .Where(item => item.ReturnId == id)
                    .ToListAsync(cancellationToken);

                _context.SalesReturnItems.RemoveRange(existingItems);
                _context.SalesReturnItems.Add(new SalesReturnItem
                {
                    ReturnId = salesReturn.ReturnId,
                    ProductId = dto.ProductId,
                    VariantId = dto.VariantId > 0 ? dto.VariantId : null,
                    Quantity = dto.Quantity,
                    Price = dto.Price
                });

                AddHistory(id, Pending, Pending, "Updated", CurrentActor(), "Pending return details updated.", DateTime.UtcNow);
                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);

                return Ok(ApiResponse<object>.Ok(await GetReturnDetails(id, cancellationToken), "Return updated.", HttpContext.TraceIdentifier));
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync(cancellationToken);
                _logger.LogError(exception, "Sales return update failed. ReturnId={ReturnId}, TraceId: {TraceId}", id, HttpContext.TraceIdentifier);
                return StatusCode(500, ApiResponse<object>.Fail(GetInnermostMessage(exception), traceId: HttpContext.TraceIdentifier));
            }
        }

        [HttpPost("{id:int}/approve")]
        public Task<IActionResult> ApproveReturn(int id, [FromBody] ReturnStatusActionDto? dto, CancellationToken cancellationToken)
            => ChangeStatus(id, Approved, dto?.Comments, cancellationToken);

        [HttpPost("{id:int}/reject")]
        public Task<IActionResult> RejectReturn(int id, [FromBody] ReturnStatusActionDto? dto, CancellationToken cancellationToken)
            => ChangeStatus(id, Rejected, dto?.Comments, cancellationToken);

        [HttpPost("{id:int}/process")]
        public async Task<IActionResult> ProcessReturn(
            int id,
            [FromBody] ReturnStatusActionDto? dto,
            CancellationToken cancellationToken)
        {
            if (!CanAdmin())
            {
                return Forbid();
            }

            var salesReturn = await _context.SalesReturns
                .FirstOrDefaultAsync(item => item.ReturnId == id, cancellationToken);

            if (salesReturn == null)
            {
                return NotFound(ApiResponse<object>.Fail("Return not found.", traceId: HttpContext.TraceIdentifier));
            }

            if (salesReturn.Status != Approved)
            {
                return Conflict(ApiResponse<object>.Fail("Only approved returns can be processed.", traceId: HttpContext.TraceIdentifier));
            }

            var items = await _context.SalesReturnItems
                .Where(item => item.ReturnId == id)
                .ToListAsync(cancellationToken);

            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            try
            {
                var now = DateTime.UtcNow;
                var actor = CurrentActor();
                await RestoreStock(salesReturn, items, now, cancellationToken);
                await ApplyInvoiceAndCustomerAdjustments(salesReturn, now, cancellationToken);

                var oldStatus = salesReturn.Status;
                salesReturn.Status = Processed;
                salesReturn.ProcessedBy = actor;
                salesReturn.ProcessedAt = now;

                AddHistory(id, oldStatus, Processed, "Processed", actor, dto?.Comments ?? "Stock restored and invoice adjusted.", now);

                await _auditLogService.LogAsync(
                    "SALES_RETURN_PROCESSED",
                    "Returns",
                    id,
                    $"Sales return RET-{id:000} processed",
                    "sales_returns",
                    cancellationToken);

                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);

                return Ok(ApiResponse<object>.Ok(await GetReturnDetails(id, cancellationToken), "Return processed.", HttpContext.TraceIdentifier));
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync(cancellationToken);
                _logger.LogError(exception, "Sales return process failed. ReturnId={ReturnId}, TraceId: {TraceId}", id, HttpContext.TraceIdentifier);
                return StatusCode(500, ApiResponse<object>.Fail(GetInnermostMessage(exception), traceId: HttpContext.TraceIdentifier));
            }
        }

        [HttpPost("{id:int}/refund")]
        public async Task<IActionResult> RefundReturn(
            int id,
            [FromBody] ReturnRefundDto dto,
            CancellationToken cancellationToken)
        {
            if (!CanAdmin())
            {
                return Forbid();
            }

            var salesReturn = await _context.SalesReturns
                .FirstOrDefaultAsync(item => item.ReturnId == id, cancellationToken);

            if (salesReturn == null)
            {
                return NotFound(ApiResponse<object>.Fail("Return not found.", traceId: HttpContext.TraceIdentifier));
            }

            if (salesReturn.Status != Processed)
            {
                return Conflict(ApiResponse<object>.Fail("Only processed returns can be refunded.", traceId: HttpContext.TraceIdentifier));
            }

            if (dto.RefundAmount <= 0)
            {
                return BadRequest(ApiResponse<object>.Fail("Refund amount must be greater than zero.", traceId: HttpContext.TraceIdentifier));
            }

            var remainingRefund = (salesReturn.TotalAmount ?? 0) - salesReturn.RefundedAmount;
            if (dto.RefundAmount > remainingRefund)
            {
                return BadRequest(ApiResponse<object>.Fail($"Refund amount exceeds remaining return amount. Remaining: {remainingRefund}.", traceId: HttpContext.TraceIdentifier));
            }

            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            try
            {
                var now = DateTime.UtcNow;
                var actor = CurrentActor();
                var refund = new RefundTransaction
                {
                    ReturnId = salesReturn.ReturnId,
                    CustomerId = salesReturn.CustomerId,
                    InvoiceId = salesReturn.InvoiceId,
                    RefundAmount = dto.RefundAmount,
                    RefundMethod = string.IsNullOrWhiteSpace(dto.RefundMethod) ? "Bank Transfer" : dto.RefundMethod.Trim(),
                    RefundDate = dto.RefundDate ?? now,
                    Status = "Completed",
                    Notes = dto.Notes?.Trim(),
                    CreatedAt = now
                };

                _context.RefundTransactions.Add(refund);
                _context.CustomerReturnAdjustments.Add(new CustomerReturnAdjustment
                {
                    ReturnId = salesReturn.ReturnId,
                    CustomerId = salesReturn.CustomerId,
                    InvoiceId = salesReturn.InvoiceId,
                    AdjustmentType = "Refund",
                    Amount = dto.RefundAmount,
                    Status = "Completed",
                    Notes = dto.Notes?.Trim(),
                    CreatedAt = now
                });

                if (salesReturn.CustomerId.HasValue)
                {
                    var customer = await _context.Customers
                        .FirstOrDefaultAsync(item => item.CustomerId == salesReturn.CustomerId.Value, cancellationToken);

                    _context.CustomerLedgers.Add(new CustomerLedger
                    {
                        CustomerId = salesReturn.CustomerId.Value,
                        TransactionType = "return_refund",
                        TransactionId = salesReturn.ReturnId,
                        Debit = dto.RefundAmount,
                        Credit = 0,
                        Balance = customer?.OutstandingBalance ?? 0,
                        CreatedAt = now
                    });
                }

                salesReturn.RefundedAmount += dto.RefundAmount;
                if (salesReturn.RefundedAmount >= (salesReturn.TotalAmount ?? 0))
                {
                    var oldStatus = salesReturn.Status;
                    salesReturn.Status = Refunded;
                    salesReturn.RefundedBy = actor;
                    salesReturn.RefundedAt = now;
                    AddHistory(id, oldStatus, Refunded, "Refunded", actor, dto.Notes ?? "Refund completed.", now);
                }
                else
                {
                    AddHistory(id, salesReturn.Status, salesReturn.Status, "Refund Partially Completed", actor, dto.Notes, now);
                }

                await _auditLogService.LogAsync(
                    "SALES_RETURN_REFUNDED",
                    "Returns",
                    id,
                    $"Sales return RET-{id:000} refunded",
                    "refund_transactions",
                    cancellationToken);

                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);

                return Ok(ApiResponse<object>.Ok(await GetReturnDetails(id, cancellationToken), "Refund completed.", HttpContext.TraceIdentifier));
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync(cancellationToken);
                _logger.LogError(exception, "Sales return refund failed. ReturnId={ReturnId}, TraceId: {TraceId}", id, HttpContext.TraceIdentifier);
                return StatusCode(500, ApiResponse<object>.Fail(GetInnermostMessage(exception), traceId: HttpContext.TraceIdentifier));
            }
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteSalesReturn(int id, CancellationToken cancellationToken)
        {
            if (!CanAdmin())
            {
                return Forbid();
            }

            var salesReturn = await _context.SalesReturns
                .FirstOrDefaultAsync(item => item.ReturnId == id, cancellationToken);

            if (salesReturn == null)
            {
                return NotFound(ApiResponse<object>.Fail("Return not found.", traceId: HttpContext.TraceIdentifier));
            }

            if (salesReturn.Status is Processed or Refunded)
            {
                return Conflict(ApiResponse<object>.Fail("Processed or refunded returns cannot be deleted. Use history and adjustments to preserve audit trail.", traceId: HttpContext.TraceIdentifier));
            }

            salesReturn.Status = Rejected;
            salesReturn.RejectedBy = CurrentActor();
            salesReturn.RejectedAt = DateTime.UtcNow;
            AddHistory(id, Pending, Rejected, "Rejected", salesReturn.RejectedBy, "Rejected through delete request.", DateTime.UtcNow);
            await _context.SaveChangesAsync(cancellationToken);

            return Ok(ApiResponse<object>.Ok(await GetReturnDetails(id, cancellationToken), "Return rejected.", HttpContext.TraceIdentifier));
        }

        private async Task<IActionResult> ChangeStatus(
            int id,
            string newStatus,
            string? comments,
            CancellationToken cancellationToken)
        {
            if (newStatus is Approved or Rejected)
            {
                if (!CanManagerOrAdmin())
                {
                    return Forbid();
                }
            }
            else if (!CanAdmin())
            {
                return Forbid();
            }

            var salesReturn = await _context.SalesReturns
                .FirstOrDefaultAsync(item => item.ReturnId == id, cancellationToken);

            if (salesReturn == null)
            {
                return NotFound(ApiResponse<object>.Fail("Return not found.", traceId: HttpContext.TraceIdentifier));
            }

            if (!IsValidTransition(salesReturn.Status, newStatus))
            {
                return Conflict(ApiResponse<object>.Fail($"Cannot move return from {salesReturn.Status} to {newStatus}.", traceId: HttpContext.TraceIdentifier));
            }

            var now = DateTime.UtcNow;
            var actor = CurrentActor();
            var oldStatus = salesReturn.Status;
            salesReturn.Status = newStatus;

            if (newStatus == Approved)
            {
                salesReturn.ApprovedBy = actor;
                salesReturn.ApprovedAt = now;
            }

            if (newStatus == Rejected)
            {
                salesReturn.RejectedBy = actor;
                salesReturn.RejectedAt = now;
            }

            AddHistory(id, oldStatus, newStatus, newStatus, actor, comments, now);

            await _auditLogService.LogAsync(
                $"SALES_RETURN_{newStatus.ToUpperInvariant()}",
                "Returns",
                id,
                $"Sales return RET-{id:000} moved to {newStatus}",
                "sales_returns",
                cancellationToken);

            await _context.SaveChangesAsync(cancellationToken);

            return Ok(ApiResponse<object>.Ok(await GetReturnDetails(id, cancellationToken), $"Return {newStatus.ToLowerInvariant()}.", HttpContext.TraceIdentifier));
        }

        private async Task<string?> ValidateReturnPayload(
            SalesReturnDto dto,
            int? existingReturnId,
            CancellationToken cancellationToken)
        {
            if (dto == null)
            {
                return "Return payload is required.";
            }

            if (dto.InvoiceId.GetValueOrDefault() <= 0)
            {
                return "Invoice is required for sales returns.";
            }

            if (dto.CustomerId.GetValueOrDefault() <= 0)
            {
                return "Customer is required.";
            }

            if (dto.ProductId <= 0)
            {
                return "Product is required.";
            }

            if (dto.Quantity <= 0)
            {
                return "Returned quantity must be greater than zero.";
            }

            if (dto.Price < 0)
            {
                return "Refund unit price cannot be negative.";
            }

            if (string.IsNullOrWhiteSpace(dto.Reason))
            {
                return "Reason is required.";
            }

            var invoice = await _context.Invoices
                .AsNoTracking()
                .FirstOrDefaultAsync(item => item.InvoiceId == dto.InvoiceId.Value, cancellationToken);

            if (invoice == null || invoice.IsCancelled)
            {
                return "Invoice was not found or is cancelled.";
            }

            if (invoice.CustomerId != dto.CustomerId)
            {
                return "Selected invoice does not belong to the selected customer.";
            }

            var soldQuantity = await _context.InvoiceItems
    .AsNoTracking()
    .Where(item =>
        item.InvoiceId == dto.InvoiceId.Value &&
        item.ProductId == dto.ProductId &&
        (
            item.VariantId == dto.VariantId ||
            (item.VariantId == null && dto.VariantId == 0)
        ))
    .SumAsync(item => (decimal?)item.Quantity, cancellationToken) ?? 0;

            if (soldQuantity <= 0)
            {
                return "Selected product was not sold on the selected invoice.";
            }

            var alreadyReturned = await (
                from returnItem in _context.SalesReturnItems.AsNoTracking()
                join salesReturn in _context.SalesReturns.AsNoTracking()
                    on returnItem.ReturnId equals salesReturn.ReturnId
                where salesReturn.InvoiceId == dto.InvoiceId.Value &&
                    salesReturn.Status != Rejected &&
                    (!existingReturnId.HasValue || salesReturn.ReturnId != existingReturnId.Value) &&
                   returnItem.ProductId == dto.ProductId &&
                    (
                returnItem.VariantId == dto.VariantId ||
                    (returnItem.VariantId == null && dto.VariantId == 0)
                    )
                select returnItem.Quantity ?? 0
            ).SumAsync(cancellationToken);

            if (alreadyReturned + dto.Quantity > soldQuantity)
            {
                return $"Returned quantity exceeds sold quantity. Sold: {soldQuantity}, already returned: {alreadyReturned}, requested: {dto.Quantity}.";
            }

            return null;
        }

        private async Task RestoreStock(
            SalesReturn salesReturn,
            List<SalesReturnItem> items,
            DateTime now,
            CancellationToken cancellationToken)
        {
            foreach (var item in items)
            {
                if (!item.ProductId.HasValue || item.Quantity.GetValueOrDefault() <= 0)
                {
                    continue;
                }

                var remaining = item.Quantity.Value;
                var originalMovements = await _context.StockMovements
                    .Where(movement =>
                        movement.ReferenceId == salesReturn.InvoiceId &&
                        movement.ReferenceType == "invoice" &&
                        movement.ProductId == item.ProductId.Value &&
                        movement.VariantId == item.VariantId)
                    .OrderByDescending(movement => movement.Quantity)
                    .ToListAsync(cancellationToken);

                foreach (var movement in originalMovements)
                {
                    if (remaining <= 0)
                    {
                        break;
                    }

                    var quantity = Math.Min(remaining, movement.Quantity);
                    await RestoreStockToWarehouse(
                        item.ProductId.Value,
                        item.VariantId,
                        movement.WarehouseId,
                        quantity,
                        salesReturn.ReturnId,
                        now,
                        cancellationToken);
                    remaining -= quantity;
                }

                if (remaining > 0)
                {
                    await RestoreStockToWarehouse(
                        item.ProductId.Value,
                        item.VariantId,
                        originalMovements.FirstOrDefault()?.WarehouseId ?? FallbackWarehouseId,
                        remaining,
                        salesReturn.ReturnId,
                        now,
                        cancellationToken);
                }
            }
        }

        private async Task RestoreStockToWarehouse(
            int productId,
            int? variantId,
            int warehouseId,
            decimal quantity,
            int returnId,
            DateTime now,
            CancellationToken cancellationToken)
        {
            var stock = await _context.Stocks
                .FirstOrDefaultAsync(item =>
                    item.ProductId == productId &&
                    item.VariantId == variantId &&
                    item.WarehouseId == warehouseId,
                    cancellationToken);

            if (stock == null)
            {
                stock = new Stock
                {
                    ProductId = productId,
                    VariantId = variantId,
                    WarehouseId = warehouseId,
                    Quantity = 0,
                    ReservedQuantity = 0
                };
                _context.Stocks.Add(stock);
            }

            var openingQuantity = stock.Quantity;
            stock.Quantity += quantity;

            _context.StockMovements.Add(new StockMovement
            {
                ProductId = productId,
                VariantId = variantId,
                WarehouseId = warehouseId,
                MovementType = "return",
                Quantity = quantity,
                ReferenceId = returnId,
                ReferenceType = "sales_return",
                Notes = $"Stock restored for return RET-{returnId:000}",
                CreatedAt = now
            });

            _context.StockLedgers.Add(new StockLedger
            {
                ProductId = productId,
                VariantId = variantId,
                WarehouseId = warehouseId,
                OpeningQty = openingQuantity,
                ChangeQty = quantity,
                ClosingQty = stock.Quantity,
                TransactionType = "sales_return",
                TransactionId = returnId,
                CreatedAt = now
            });
        }

        private async Task ApplyInvoiceAndCustomerAdjustments(
            SalesReturn salesReturn,
            DateTime now,
            CancellationToken cancellationToken)
        {
            var returnAmount = salesReturn.TotalAmount ?? 0;
            if (returnAmount <= 0)
            {
                return;
            }

            Invoice? invoice = null;
            if (salesReturn.InvoiceId.HasValue)
            {
                invoice = await _context.Invoices
                    .FirstOrDefaultAsync(item => item.InvoiceId == salesReturn.InvoiceId.Value, cancellationToken);
            }

            var invoiceAdjustment = 0m;
            if (invoice != null)
            {
                invoiceAdjustment = Math.Min(invoice.BalanceAmount, returnAmount);
                invoice.BalanceAmount = Math.Max(0m, invoice.BalanceAmount - invoiceAdjustment);
                invoice.Status = ResolveInvoiceStatus(invoice.PaidAmount, invoice.BalanceAmount, invoice.DueDate);
                salesReturn.InvoiceAdjustmentAmount = invoiceAdjustment;

                _context.CustomerReturnAdjustments.Add(new CustomerReturnAdjustment
                {
                    ReturnId = salesReturn.ReturnId,
                    CustomerId = salesReturn.CustomerId,
                    InvoiceId = salesReturn.InvoiceId,
                    AdjustmentType = "Invoice Adjustment",
                    Amount = invoiceAdjustment,
                    Status = "Completed",
                    Notes = $"Adjusted invoice {invoice.InvoiceNumber} for return RET-{salesReturn.ReturnId:000}.",
                    CreatedAt = now
                });
            }

            if (salesReturn.CustomerId.HasValue)
            {
                var customer = await _context.Customers
                    .FirstOrDefaultAsync(item => item.CustomerId == salesReturn.CustomerId.Value, cancellationToken);

                if (customer != null)
                {
                    var customerCredit = Math.Min(customer.OutstandingBalance, returnAmount);
                    customer.OutstandingBalance = Math.Max(0m, customer.OutstandingBalance - customerCredit);
                    customer.UpdatedAt = now;

                    _context.CustomerLedgers.Add(new CustomerLedger
                    {
                        CustomerId = customer.CustomerId,
                        TransactionType = "return_credit_note",
                        TransactionId = salesReturn.ReturnId,
                        Debit = 0,
                        Credit = customerCredit,
                        Balance = customer.OutstandingBalance,
                        CreatedAt = now
                    });

                    _context.CustomerReturnAdjustments.Add(new CustomerReturnAdjustment
                    {
                        ReturnId = salesReturn.ReturnId,
                        CustomerId = customer.CustomerId,
                        InvoiceId = salesReturn.InvoiceId,
                        AdjustmentType = "Credit Note",
                        Amount = customerCredit,
                        Status = "Completed",
                        Notes = $"Credit note created for return RET-{salesReturn.ReturnId:000}.",
                        CreatedAt = now
                    });
                }
            }
        }

        private async Task<object?> GetReturnDetails(int id, CancellationToken cancellationToken)
        {
            var salesReturn = await (
                from r in _context.SalesReturns.AsNoTracking()
                join c in _context.Customers.AsNoTracking()
                    on r.CustomerId equals c.CustomerId into customerGroup
                from customer in customerGroup.DefaultIfEmpty()
                join i in _context.Invoices.AsNoTracking()
                    on r.InvoiceId equals i.InvoiceId into invoiceGroup
                from invoice in invoiceGroup.DefaultIfEmpty()
                where r.ReturnId == id
                select new
                {
                    r.ReturnId,
                    ReturnNumber = $"RET-{r.ReturnId:000}",

                    r.InvoiceId,
                    InvoiceNumber = invoice != null ? invoice.InvoiceNumber : "",

                    r.CustomerId,
                    Customer = customer != null ? customer.Name : "",

                    InvoiceValue = invoice != null ? invoice.TotalAmount : 0,
                    PaidAmount = invoice != null ? invoice.PaidAmount : 0,
                    Outstanding = invoice != null ? invoice.BalanceAmount : 0,

                    ReturnType = "Sales Return",

                    Warehouse =
(
    from sm in _context.StockMovements
    join w in _context.Warehouses
        on sm.WarehouseId equals w.WarehouseId
    where sm.ReferenceId == r.ReturnId
          && sm.ReferenceType == "sales_return"
    select w.Name
).FirstOrDefault() ?? "",

                    ReturnValue = r.TotalAmount,

                    CreditNote = r.InvoiceAdjustmentAmount,

                    RefundAmount = r.RefundedAmount,

                    r.ReturnDate,
                    r.Reason,
                    r.Status,

                    r.CreatedBy,
                    r.CreatedAt,

                    r.ApprovedBy,
                    r.ApprovedAt,

                    r.RejectedBy,
                    r.RejectedAt,

                    r.ProcessedBy,
                    r.ProcessedAt,

                    r.RefundedBy,
                    r.RefundedAt
                }
            ).FirstOrDefaultAsync(cancellationToken);

            if (salesReturn == null)
            {
                return null;
            }

            var items = await (
                from returnItem in _context.SalesReturnItems.AsNoTracking()
                join product in _context.Products.AsNoTracking()
                    on returnItem.ProductId equals product.ProductId into productGroup
                from product in productGroup.DefaultIfEmpty()
                where returnItem.ReturnId == id
                select new
                {
                    returnItem.Id,

                    Product = product != null ? product.Name : "",

                    Qty = returnItem.Quantity,

                    Price = returnItem.Price,

                    Total = (returnItem.Quantity ?? 0) * (returnItem.Price ?? 0),

                    Condition = "-"
                }
            ).ToListAsync(cancellationToken);

            var history = await _context.ReturnHistories
                .AsNoTracking()
                .Where(item => item.ReturnId == id)
                .OrderBy(item => item.CreatedAt)
                .ToListAsync(cancellationToken);

            var refunds = await _context.RefundTransactions
                .AsNoTracking()
                .Where(item => item.ReturnId == id)
                .OrderByDescending(item => item.CreatedAt)
                .ToListAsync(cancellationToken);

            var adjustments = await _context.CustomerReturnAdjustments
                .AsNoTracking()
                .Where(item => item.ReturnId == id)
                .OrderByDescending(item => item.CreatedAt)
                .ToListAsync(cancellationToken);


            var stockMovement = await _context.StockLedgers
    .AsNoTracking()
    .Where(x =>
        x.TransactionType == "sales_return" &&
        x.TransactionId == id)
    .OrderByDescending(x => x.CreatedAt)
    .FirstOrDefaultAsync(cancellationToken);

            return new
            {
                Return = salesReturn,
                Items = items,
                History = history,
                Refunds = refunds,
                Adjustments = adjustments,

                Inventory = new
                {
                    StockBefore = stockMovement?.OpeningQty ?? 0,
                    ReturnedQty = stockMovement?.ChangeQty ?? 0,
                    StockAdded = stockMovement?.ChangeQty ?? 0,
                    StockAfter = stockMovement?.ClosingQty ?? 0,
                    Warehouse = salesReturn.Warehouse
                }
            };
        }

        private void AddHistory(
            int returnId,
            string? oldStatus,
            string newStatus,
            string action,
            string? actor,
            string? comments,
            DateTime createdAt)
        {
            _context.ReturnHistories.Add(new ReturnHistory
            {
                ReturnId = returnId,
                OldStatus = oldStatus,
                NewStatus = newStatus,
                Action = action,
                Actor = actor,
                Comments = comments?.Trim(),
                CreatedAt = createdAt
            });
        }

        private static bool IsValidTransition(string currentStatus, string newStatus)
        {
            return (currentStatus, newStatus) switch
            {
                (Pending, Approved) => true,
                (Pending, Rejected) => true,
                (Approved, Processed) => true,
                (Processed, Refunded) => true,
                _ => false
            };
        }

        private static string NormalizeStatus(string status)
        {
            var normalized = status.Trim();
            return normalized.ToLowerInvariant() switch
            {
                "pending" => Pending,
                "approved" => Approved,
                "rejected" => Rejected,
                "processed" => Processed,
                "refunded" => Refunded,
                _ => normalized
            };
        }

        private bool CanCreate() => HasRole("Admin", "Manager", "Staff", "User");

        private bool CanManagerOrAdmin() => HasRole("Admin", "Manager");

        private bool CanAdmin() => HasRole("Admin");

        private bool HasRole(params string[] roles)
        {
            var currentRole = User.FindFirstValue(ClaimTypes.Role);
            return roles.Any(role => string.Equals(role, currentRole, StringComparison.OrdinalIgnoreCase));
        }

        private string CurrentActor()
        {
            return User.FindFirstValue(ClaimTypes.Email)
                ?? User.FindFirstValue(ClaimTypes.Name)
                ?? "System";
        }

        private static string ResolveInvoiceStatus(decimal paidAmount, decimal balance, DateTime? dueDate)
        {
            if (balance <= 0)
            {
                return "Paid";
            }

            if (paidAmount > 0)
            {
                return "Partially Paid";
            }

            return dueDate.HasValue && dueDate.Value.Date < DateTime.UtcNow.Date ? "Overdue" : "Sent";
        }

        private static string GetInnermostMessage(Exception exception)
        {
            var current = exception;

            while (current.InnerException != null)
            {
                current = current.InnerException;
            }

            return string.IsNullOrWhiteSpace(current.Message)
                ? exception.Message
                : current.Message;
        }
    }
}
