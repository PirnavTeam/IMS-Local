using IMSBackend.Data;
using IMSBackend.DTOs;
using IMSBackend.Models;
using Microsoft.AspNetCore.Mvc;

namespace IMSBackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class WarehousesController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ILogger<WarehousesController> _logger;

        public WarehousesController(AppDbContext context, ILogger<WarehousesController> logger)
        {
            _context = context;
            _logger = logger;
        }

        // =========================
        // 🔹 GET ALL
        // =========================
        [HttpGet]
        public IActionResult Get()
        {
            return Ok(
    _context.Warehouses
        .Where(w => !w.IsDeleted)
        .OrderBy(w => w.Name)
        .ToList()
);
        }

        // =========================
        // 🔹 GET BY ID
        // =========================
        [HttpGet("{id}")]
        public IActionResult GetById(int id)
        {
            var warehouse = _context.Warehouses
    .FirstOrDefault(w =>
        w.WarehouseId == id &&
        !w.IsDeleted);
            if (warehouse == null) return NotFound();

            return Ok(warehouse);
        }

        // =========================
        // 🔹 CREATE
        // =========================
        [HttpPost]
        public IActionResult Create(CreateWarehouseDto request)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            request.Name = request.Name.Trim();
            request.WarehouseCode = request.WarehouseCode.Trim().ToUpper();
            request.Location = request.Location.Trim();
            request.ManagerName = request.ManagerName.Trim();
            request.Phone = request.Phone.Trim();
            request.Email = request.Email.Trim().ToLower();

            if (_context.Warehouses.Any(w =>
                !w.IsDeleted &&
                w.Name.ToLower() == request.Name.ToLower()))
            {
                return Conflict(new
                {
                    message = "Warehouse name already exists."
                });
            }

            if (_context.Warehouses.Any(w =>
                !w.IsDeleted &&
                w.WarehouseCode.ToUpper() == request.WarehouseCode))
            {
                return Conflict(new
                {
                    message = "Warehouse code already exists."
                });
            }

            if (_context.Warehouses.Any(w =>
                !w.IsDeleted &&
                w.Phone == request.Phone))
            {
                return Conflict(new
                {
                    message = "Phone number already exists."
                });
            }

            if (_context.Warehouses.Any(w =>
                !w.IsDeleted &&
                w.Email.ToLower() == request.Email))
            {
                return Conflict(new
                {
                    message = "Email already exists."
                });
            }

            var warehouse = new Warehouse
            {
                Name = request.Name,
                WarehouseCode = request.WarehouseCode,
                Location = request.Location,
                ManagerName = request.ManagerName,
                Phone = request.Phone,
                Email = request.Email,
                Status = request.Status,
                CreatedAt = DateTime.UtcNow,
                IsDeleted = false
            };

            _context.Warehouses.Add(warehouse);
            _context.SaveChanges();

            return Ok(warehouse);
        }

        // =========================
        // 🔹 UPDATE
        // =========================
        [HttpPut("{id}")]
        public IActionResult Update(int id, UpdateWarehouseDto request)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var warehouse = _context.Warehouses
                .FirstOrDefault(w =>
                    w.WarehouseId == id &&
                    !w.IsDeleted);

            if (warehouse == null)
            {
                return NotFound(new
                {
                    message = "Warehouse not found."
                });
            }

            request.Name = request.Name.Trim();
            request.WarehouseCode = request.WarehouseCode.Trim().ToUpper();
            request.Location = request.Location.Trim();
            request.ManagerName = request.ManagerName.Trim();
            request.Phone = request.Phone.Trim();
            request.Email = request.Email.Trim().ToLower();

            if (_context.Warehouses.Any(w =>
                w.WarehouseId != id &&
                !w.IsDeleted &&
                w.Name.ToLower() == request.Name.ToLower()))
            {
                return Conflict(new
                {
                    message = "Warehouse name already exists."
                });
            }

            if (_context.Warehouses.Any(w =>
                w.WarehouseId != id &&
                !w.IsDeleted &&
                w.WarehouseCode == request.WarehouseCode))
            {
                return Conflict(new
                {
                    message = "Warehouse code already exists."
                });
            }

            if (_context.Warehouses.Any(w =>
                w.WarehouseId != id &&
                !w.IsDeleted &&
                w.Phone == request.Phone))
            {
                return Conflict(new
                {
                    message = "Phone number already exists."
                });
            }

            if (_context.Warehouses.Any(w =>
                w.WarehouseId != id &&
                !w.IsDeleted &&
                w.Email.ToLower() == request.Email))
            {
                return Conflict(new
                {
                    message = "Email already exists."
                });
            }

            warehouse.Name = request.Name;
            warehouse.WarehouseCode = request.WarehouseCode;
            warehouse.Location = request.Location;
            warehouse.ManagerName = request.ManagerName;
            warehouse.Phone = request.Phone;
            warehouse.Email = request.Email;
            warehouse.Status = request.Status;
            warehouse.UpdatedAt = DateTime.UtcNow;

            _context.SaveChanges();

            return Ok(warehouse);
        }

        // =========================
        // 🔹 DELETE
        // =========================
        [HttpDelete("{id}")]
        public IActionResult Delete(int id)
        {
            var warehouse = _context.Warehouses
                .FirstOrDefault(w =>
                    w.WarehouseId == id &&
                    !w.IsDeleted);

            if (warehouse == null)
            {
                return NotFound(new
                {
                    message = "Warehouse not found."
                });
            }

            var hasRacks = _context.Racks.Any(r => r.WarehouseId == id);

            if (hasRacks)
            {
                return Conflict(new
                {
                    message = "Warehouse cannot be deleted because racks exist."
                });
            }

            var hasBins = _context.Bins.Any(b => b.WarehouseId == id);

            if (hasBins)
            {
                return Conflict(new
                {
                    message = "Warehouse cannot be deleted because bins exist."
                });
            }

            var hasStock = _context.Stocks.Any(s => s.WarehouseId == id);

            if (hasStock)
            {
                return Conflict(new
                {
                    message = "Warehouse cannot be deleted because stock exists."
                });
            }

            warehouse.IsDeleted = true;
            warehouse.DeletedAt = DateTime.UtcNow;
            warehouse.UpdatedAt = DateTime.UtcNow;

            _context.SaveChanges();

            return Ok(new
            {
                message = "Warehouse deleted successfully."
            });
        }



        [HttpGet("summary")]
        public IActionResult GetSummary()
        {
            var summary = new WarehouseSummaryDto
            {
                Warehouses = _context.Warehouses.Count(w => !w.IsDeleted),

                StockUnits = _context.Stocks
                    .Sum(s => (decimal?)s.Quantity) ?? 0,

                Racks = _context.Racks.Count(),

                Bins = _context.Bins.Count()
            };

            return Ok(summary);
        }



        [HttpGet("{id}/details")]
        public IActionResult GetWarehouseDetails(int id)
        {
            var warehouse = _context.Warehouses
                .FirstOrDefault(w =>
                    w.WarehouseId == id &&
                    !w.IsDeleted);

            if (warehouse == null)
                return NotFound("Warehouse not found");

            _logger.LogInformation(
                "Warehouse details requested. WarehouseId={WarehouseId}, Name={WarehouseName}",
                warehouse.WarehouseId,
                warehouse.Name);

            var totalRacks = _context.Racks
                .Count(r => r.WarehouseId == id);

            var totalBins = _context.Bins
                .Count(b => b.WarehouseId == id);

            var products = (
                from bs in _context.BinStocks
                join p in _context.Products
                    on bs.ProductId equals p.ProductId
                join b in _context.Bins
                    on bs.BinId equals b.BinId
                where bs.WarehouseId == id && bs.Quantity > 0
                select new WarehouseProductDto
                {
                    ProductName = p.Name,

                    RackCode = _context.Racks
                        .Where(r => r.RackId == b.RackId)
                        .Select(r => r.RackCode)
                        .FirstOrDefault() ?? "",

                    BinCode = b.BinCode,

                    Quantity = bs.Quantity
                }
            ).ToList();

            var totalProducts = _context.BinStocks
                .Where(bs => bs.WarehouseId == id && bs.Quantity > 0)
                .Select(bs => new { bs.ProductId, bs.VariantId })
                .Distinct()
                .Count();

            var result = new WarehouseDetailsDto
            {
                WarehouseId = warehouse.WarehouseId,
                WarehouseName = warehouse.Name,

                TotalRacks = totalRacks,
                TotalBins = totalBins,

                TotalProducts = totalProducts,

                TotalStockUnits = products.Sum(x => x.Quantity),

                Products = products
            };

            return Ok(result);
        }
    }
}
