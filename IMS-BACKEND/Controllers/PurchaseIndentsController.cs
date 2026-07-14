using IMSBackend.Data;
using IMSBackend.DTOs.PurchaseIndents;
using IMSBackend.Models;
using IMSBackend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class PurchaseIndentsController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly AuditLogService _auditLogService;
        private readonly ILogger<PurchaseIndentsController> _logger;

        public PurchaseIndentsController(
            AppDbContext context,
            AuditLogService auditLogService,
            ILogger<PurchaseIndentsController> logger)
        {
            _context = context;
            _auditLogService = auditLogService;
            _logger = logger;
        }



        [HttpPost]
        public async Task<IActionResult> Create(CreatePurchaseIndentDto dto)
        {
            using var transaction = await _context.Database.BeginTransactionAsync();

            try
            {
                if (dto.Items == null || !dto.Items.Any())
                {
                    return BadRequest(new
                    {
                        message = "At least one item is required."
                    });
                }

                // Generate Indent Number
                var today = DateTime.Today;

                var count = await _context.PurchaseIndents
                    .CountAsync(x => x.CreatedAt!.Value.Date == today);

                var indentNumber = $"IND-{today:yyyyMMdd}-{(count + 1):D3}";

                var purchaseIndent = new PurchaseIndent
                {
                    IndentNumber = indentNumber,
                    IndentDate = dto.IndentDate,
                    RequiredDate = dto.RequiredDate,
                    RequestedBy = dto.RequestedBy,
                    DepartmentId = dto.DepartmentId,
                    SupplierId = dto.SupplierId,
                    ApprovedBy = dto.ApprovedBy,
                    Priority = dto.Priority ?? "Medium",
                    Status = "Pending",
                    Remarks = dto.Remarks,
                    TotalItems = dto.Items.Count,
                    TotalQuantity = dto.Items.Sum(x => x.RequiredQty),
                    CreatedAt = DateTime.UtcNow,
                    IsDeleted = false
                };

                _context.PurchaseIndents.Add(purchaseIndent);

                await _context.SaveChangesAsync();

                foreach (var item in dto.Items)
                {
                    var indentItem = new PurchaseIndentItem
                    {
                        PurchaseIndentId = purchaseIndent.PurchaseIndentId,
                        ProductId = item.ProductId,
                        RequiredQty = item.RequiredQty,
                        UnitId = item.UnitId,
                        AvailableStock = item.AvailableStock,
                        RequiredDate = item.RequiredDate,
                        Remarks = item.Remarks
                    };

                    _context.PurchaseIndentItems.Add(indentItem);
                }

                await _context.SaveChangesAsync();

                await _auditLogService.LogAsync(
                    "CREATE_PURCHASE_INDENT",
                    "PurchaseIndents",
                    purchaseIndent.PurchaseIndentId,
                    $"Purchase Indent Created : {purchaseIndent.IndentNumber}",
                    "purchase_indents");

                await transaction.CommitAsync();

                return Ok(new
                {
                    message = "Purchase Indent created successfully.",
                    purchaseIndentId = purchaseIndent.PurchaseIndentId,
                    indentNumber = purchaseIndent.IndentNumber
                });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();

                _logger.LogError(ex, "Purchase Indent creation failed.");

                return StatusCode(500, new
                {
                    message = "Purchase Indent creation failed."
                });
            }
        }



        [HttpGet]
        public async Task<IActionResult> GetAll(int page = 1, int pageSize = 10)
        {
            var query = _context.PurchaseIndents
                .Where(x => !x.IsDeleted);

            var totalRecords = await query.CountAsync();

            var data = await _context.PurchaseIndents
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.PurchaseIndentId)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(x => new
                {
                    purchaseIndentId = x.PurchaseIndentId,
                    indentNumber = x.IndentNumber,
                    indentDate = x.IndentDate,
                    requiredDate = x.RequiredDate,
                    priority = x.Priority,
                    status = x.Status,
                    totalItems = x.TotalItems,
                    totalQuantity = x.TotalQuantity,

                    createdBy = _context.Users
                        .Where(u => u.Id == x.RequestedBy)
                        .Select(u => u.Name)
                        .FirstOrDefault(),

                    items = _context.PurchaseIndentItems
                        .Where(i => i.PurchaseIndentId == x.PurchaseIndentId)
                        .Select(i => new
                        {
                            purchaseIndentItemId = i.PurchaseIndentItemId,
                            productId = i.ProductId,

                            productName = _context.Products
                                .Where(p => p.ProductId == i.ProductId)
                                .Select(p => p.Name)
                                .FirstOrDefault(),

                            unitId = i.UnitId,

                            unitName = _context.Units
                                .Where(u => u.UnitId == i.UnitId)
                                .Select(u => u.Name)
                                .FirstOrDefault(),

                            requiredQty = i.RequiredQty,
                            availableStock = i.AvailableStock,
                            requiredDate = i.RequiredDate,
                            remarks = i.Remarks
                        })
                        .ToList()
                })
                .ToListAsync();

            return Ok(new
            {
                success = true,
                data,
                totalRecords,
                page,
                pageSize,
                totalPages = (int)Math.Ceiling((double)totalRecords / pageSize)
            });
        }


        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var purchaseIndent = await _context.PurchaseIndents
                .Where(x => x.PurchaseIndentId == id && !x.IsDeleted)
                .Select(x => new
                {
                    x.PurchaseIndentId,
                    x.IndentNumber,
                    x.IndentDate,
                    x.RequiredDate,
                    x.RequestedBy,
                    x.DepartmentId,
                    x.SupplierId,
                    x.ApprovedBy,
                    x.Priority,
                    x.Status,
                    x.Remarks,
                    x.TotalItems,
                    x.TotalQuantity,
                    x.CreatedAt,
                    x.UpdatedAt,

                    Items = _context.PurchaseIndentItems
    .Where(i => i.PurchaseIndentId == x.PurchaseIndentId)
    .Include(i => i.Product)
    .Include(i => i.Unit)
    .Select(i => new
    {
        i.PurchaseIndentItemId,
        i.ProductId,
        ProductName = i.Product.Name,
        i.RequiredQty,
        i.UnitId,
        UnitName = i.Unit.Name,
        i.AvailableStock,
        i.RequiredDate,
        i.Remarks
    })
                        .ToList()
                })
                .FirstOrDefaultAsync();

            if (purchaseIndent == null)
            {
                return NotFound(new
                {
                    message = "Purchase Indent not found."
                });
            }

            return Ok(purchaseIndent);
        }




        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, UpdatePurchaseIndentDto dto)
        {
            using var transaction = await _context.Database.BeginTransactionAsync();

            try
            {
                var purchaseIndent = await _context.PurchaseIndents
                    .FirstOrDefaultAsync(x => x.PurchaseIndentId == id && !x.IsDeleted);

                if (purchaseIndent == null)
                {
                    return NotFound(new
                    {
                        message = "Purchase Indent not found."
                    });
                }


                if (purchaseIndent.Status == "Converted")
{
    return BadRequest(new
    {
        message = "Converted Purchase Indent cannot be updated."
    });
}


                if (dto.Items == null || !dto.Items.Any())
                {
                    return BadRequest(new
                    {
                        message = "At least one item is required."
                    });
                }

                purchaseIndent.IndentDate = dto.IndentDate;
                purchaseIndent.RequiredDate = dto.RequiredDate;
                purchaseIndent.RequestedBy = dto.RequestedBy;
                purchaseIndent.DepartmentId = dto.DepartmentId;
                purchaseIndent.SupplierId = dto.SupplierId;
                purchaseIndent.ApprovedBy = dto.ApprovedBy;
                purchaseIndent.Priority = dto.Priority;
                purchaseIndent.Remarks = dto.Remarks;
                purchaseIndent.TotalItems = dto.Items.Count;
                purchaseIndent.TotalQuantity = dto.Items.Sum(x => x.RequiredQty);
                purchaseIndent.UpdatedAt = DateTime.UtcNow;

                await _context.SaveChangesAsync();

                var oldItems = _context.PurchaseIndentItems
                    .Where(x => x.PurchaseIndentId == id);

                _context.PurchaseIndentItems.RemoveRange(oldItems);

                await _context.SaveChangesAsync();

                foreach (var item in dto.Items)
                {
                    await _context.PurchaseIndentItems.AddAsync(new PurchaseIndentItem
                    {
                        PurchaseIndentId = id,
                        ProductId = item.ProductId,
                        RequiredQty = item.RequiredQty,
                        UnitId = item.UnitId,
                        AvailableStock = item.AvailableStock,
                        RequiredDate = item.RequiredDate,
                        Remarks = item.Remarks
                    });
                }

                await _context.SaveChangesAsync();

                await _auditLogService.LogAsync(
                    "UPDATE_PURCHASE_INDENT",
                    "PurchaseIndents",
                    purchaseIndent.PurchaseIndentId,
                    $"Purchase Indent Updated : {purchaseIndent.IndentNumber}",
                    "purchase_indents");

                await transaction.CommitAsync();

                return Ok(new
                {
                    message = "Purchase Indent updated successfully."
                });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();

                _logger.LogError(ex, "Purchase Indent update failed.");

                return StatusCode(500, new
                {
                    message = "Purchase Indent update failed."
                });
            }
        }




        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var purchaseIndent = await _context.PurchaseIndents
                .FirstOrDefaultAsync(x => x.PurchaseIndentId == id && !x.IsDeleted);

            if (purchaseIndent == null)
            {
                return NotFound(new
                {
                    message = "Purchase Indent not found."
                });
            }


            if (purchaseIndent.Status == "Converted")
            {
                return BadRequest(new
                {
                    message = "Converted Purchase Indent cannot be deleted."
                });
            }

            purchaseIndent.IsDeleted = true;
            purchaseIndent.DeletedAt = DateTime.UtcNow;
            purchaseIndent.UpdatedAt = DateTime.UtcNow;

            try
            {
                await _context.SaveChangesAsync();

                await _auditLogService.LogAsync(
                    "DELETE_PURCHASE_INDENT",
                    "PurchaseIndents",
                    purchaseIndent.PurchaseIndentId,
                    $"Purchase Indent Deleted : {purchaseIndent.IndentNumber}",
                    "purchase_indents");

                return Ok(new
                {
                    message = "Purchase Indent deleted successfully."
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Purchase Indent delete failed.");

                return StatusCode(500, new
                {
                    message = "Purchase Indent delete failed."
                });
            }
        }



        [HttpGet("dashboard")]
        public async Task<IActionResult> Dashboard()
        {
            var query = _context.PurchaseIndents
                .Where(x => !x.IsDeleted);

            var totalIndents = await query.CountAsync();

            var pending = await query
                .CountAsync(x => x.Status == "Pending");

            var approved = await query
                .CountAsync(x => x.Status == "Approved");

            var totalItemsRequested = await query
                .SumAsync(x => (decimal?)x.TotalQuantity) ?? 0;

            return Ok(new
            {
                totalIndents,
                pending,
                approved,
                totalItemsRequested
            });
        }




        [HttpPut("{id}/approve")]
        public async Task<IActionResult> Approve(int id)
        {
            var purchaseIndent = await _context.PurchaseIndents
                .FirstOrDefaultAsync(x => x.PurchaseIndentId == id && !x.IsDeleted);

            if (purchaseIndent == null)
            {
                return NotFound(new
                {
                    message = "Purchase Indent not found."
                });
            }


            if (purchaseIndent.Status == "Rejected")
            {
                return BadRequest(new
                {
                    message = "Rejected Purchase Indent cannot be approved."
                });
            }


            if (purchaseIndent.Status == "Approved")
            {
                return BadRequest(new
                {
                    message = "Purchase Indent is already approved."
                });
            }

            purchaseIndent.Status = "Approved";
            purchaseIndent.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await _auditLogService.LogAsync(
                "APPROVE_PURCHASE_INDENT",
                "PurchaseIndents",
                purchaseIndent.PurchaseIndentId,
                $"Purchase Indent Approved : {purchaseIndent.IndentNumber}",
                "purchase_indents");

            return Ok(new
            {
                message = "Purchase Indent approved successfully."
            });
        }



        [HttpPut("{id}/reject")]
        public async Task<IActionResult> Reject(int id, RejectPurchaseIndentDto dto)
        {
            var purchaseIndent = await _context.PurchaseIndents
                .FirstOrDefaultAsync(x => x.PurchaseIndentId == id && !x.IsDeleted);

            if (purchaseIndent == null)
            {
                return NotFound(new
                {
                    message = "Purchase Indent not found."
                });
            }


            if (purchaseIndent.Status == "Approved")
            {
                return BadRequest(new
                {
                    message = "Approved Purchase Indent cannot be rejected."
                });
            }

            if (purchaseIndent.Status == "Converted")
            {
                return BadRequest(new
                {
                    message = "Converted Purchase Indent cannot be rejected."
                });
            }

            purchaseIndent.Status = "Rejected";
            purchaseIndent.Remarks = dto.Reason;
            purchaseIndent.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await _auditLogService.LogAsync(
                "REJECT_PURCHASE_INDENT",
                "PurchaseIndents",
                purchaseIndent.PurchaseIndentId,
                $"Purchase Indent Rejected : {purchaseIndent.IndentNumber}",
                "purchase_indents");

            return Ok(new
            {
                message = "Purchase Indent rejected successfully."
            });
        }



        [HttpPost("{id}/convert-po")]
        public async Task<IActionResult> ConvertToPurchaseOrder(int id)
        {
            using var transaction = await _context.Database.BeginTransactionAsync();

            try
            {
                var purchaseIndent = await _context.PurchaseIndents
                    .FirstOrDefaultAsync(x => x.PurchaseIndentId == id && !x.IsDeleted);

                if (purchaseIndent == null)
                {
                    return NotFound(new
                    {
                        message = "Purchase Indent not found."
                    });
                }

                if (purchaseIndent.Status == "Converted")
                {
                    return BadRequest(new
                    {
                        message = "Purchase Indent has already been converted to a Purchase Order."
                    });
                }


                if (purchaseIndent.Status != "Approved")
                {
                    return BadRequest(new
                    {
                        message = "Only approved Purchase Indents can be converted."
                    });
                }

                var items = await _context.PurchaseIndentItems
                    .Where(x => x.PurchaseIndentId == id)
                    .ToListAsync();

                var today = DateTime.Today;

                var count = await _context.PurchaseOrders
                    .CountAsync(x => x.CreatedAt!.Value.Date == today);

                var poNumber = $"PO-{today:yyyyMMdd}-{(count + 1):D3}";

                var po = new PurchaseOrder
                {
                    SupplierId = purchaseIndent.SupplierId,
                    PoNumber = poNumber,
                    OrderDate = DateTime.UtcNow,
                    ExpectedDate = purchaseIndent.RequiredDate,
                    Status = "Pending",
                    ReceivingStatus = "Pending",
                    TotalAmount = 0,
                    Notes = purchaseIndent.Remarks,
                    CreatedAt = DateTime.UtcNow,
                    IsCancelled = false
                };

                _context.PurchaseOrders.Add(po);

                await _context.SaveChangesAsync();

                foreach (var item in items)
                {
                    _context.PurchaseOrderItems.Add(new PurchaseOrderItem
                    {
                        PoId = po.PoId,
                        ProductId = item.ProductId,
                        Quantity = item.RequiredQty,
                        ReceivedQuantity = 0,
                        Price = 0,
                        Total = 0
                    });
                }

                await _context.SaveChangesAsync();

                purchaseIndent.Status = "Converted";
                purchaseIndent.UpdatedAt = DateTime.UtcNow;

                await _context.SaveChangesAsync();

                await _auditLogService.LogAsync(
                    "CONVERT_PURCHASE_ORDER",
                    "PurchaseOrders",
                    po.PoId,
                    $"Purchase Order created from {purchaseIndent.IndentNumber}",
                    "purchase_orders");

                await transaction.CommitAsync();

                return Ok(new
                {
                    message = "Purchase Order created successfully.",
                    purchaseOrderId = po.PoId,
                    poNumber = po.PoNumber
                });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();

                _logger.LogError(ex, "Purchase Order conversion failed.");

                return StatusCode(500, new
                {
                    message = "Purchase Order conversion failed."
                });
            }
        }


    }
}