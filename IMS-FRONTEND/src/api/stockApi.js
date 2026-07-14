import { apiRequest, getResponseList } from './apiClient'
import { API_ENDPOINTS } from './endpoints'

export const STOCK_DATA_UPDATED_EVENT = 'ims:stock-data-updated'

function toNumber(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function toId(value) {
  return value === undefined || value === null || value === '' ? '' : String(value)
}

export function normalizeStockRow(row = {}) {
  const quantity = toNumber(row.quantity ?? row.Quantity)
  const reservedQty = toNumber(row.reservedQuantity ?? row.ReservedQuantity ?? row.reservedQty ?? row.ReservedQty)
  const availableQty = toNumber(
    row.availableQuantity ?? row.AvailableQuantity ?? row.availableQty ?? row.AvailableQty,
    quantity - reservedQty,
  )

  return {
    ...row,
    id: toId(row.id ?? row.stockId ?? row.StockId),
    stockId: toId(row.stockId ?? row.StockId ?? row.id),
    productId: toId(row.productId ?? row.ProductId),
    variantId: toId(row.variantId ?? row.VariantId),
    warehouseId: toId(row.warehouseId ?? row.WarehouseId),
    productName: row.productName ?? row.ProductName ?? '',
    productImage: row.productImage ?? row.ProductImage ?? '',
    sku: row.sku ?? row.SKU ?? '',
    warehouseName: row.warehouseName ?? row.WarehouseName ?? '',
    quantity,
    reservedQty,
    reservedQuantity: reservedQty,
    availableQty,
    availableQuantity: availableQty,
    reorderLevel: toNumber(row.reorderLevel ?? row.ReorderLevel),
    lastUpdated: row.lastUpdated ?? row.LastUpdated ?? row.updatedAt ?? row.UpdatedAt ?? '',
  }
}

export function normalizeStockMovement(row = {}) {
  return {
    ...row,
    id: toId(row.id ?? row.movementId ?? row.MovementId),
    movementId: toId(row.movementId ?? row.MovementId ?? row.id),
    productId: toId(row.productId ?? row.ProductId),
    variantId: toId(row.variantId ?? row.VariantId),
    warehouseId: toId(row.warehouseId ?? row.WarehouseId),
    productName: row.productName ?? row.ProductName ?? '',
    warehouseName: row.warehouseName ?? row.WarehouseName ?? '',
    movementType: row.movementType ?? row.MovementType ?? row.type ?? row.Type ?? '',
    type: row.type ?? row.Type ?? row.movementType ?? row.MovementType ?? '',
    quantity: toNumber(row.quantity ?? row.Quantity),
    referenceId: row.referenceId ?? row.ReferenceId ?? '',
    referenceType: row.referenceType ?? row.ReferenceType ?? '',
    notes: row.notes ?? row.Notes ?? '',
    date: row.date ?? row.Date ?? row.createdAt ?? row.CreatedAt ?? '',
    createdAt: row.createdAt ?? row.CreatedAt ?? row.date ?? row.Date ?? '',
  }
}

export async function getStockRegister() {
  const response = await apiRequest(API_ENDPOINTS.stock.list, {
    query: { page: 1, pageSize: 500 },
  })

  if (!response.success) {
    console.error('[Stock] Failed to load stock register', response)
    return response
  }

  return {
    ...response,
    data: getResponseList(response, 'stock').map(normalizeStockRow),
  }
}

export async function getStockMovements() {
  const response = await apiRequest(API_ENDPOINTS.stockMovements.list, {
    query: { page: 1, pageSize: 500 },
  })

  if (!response.success) {
    console.error('[Stock] Failed to load stock movements', response)
    return response
  }

  return {
    ...response,
    data: getResponseList(response, 'stockMovements').map(normalizeStockMovement),
  }
}

export function createStockTransfer(payload) {
  console.log('[Stock Transfer] Request payload', payload)

  return apiRequest(API_ENDPOINTS.stockTransfers.list, {
    method: 'POST',
    body: payload,
  })
}

export function notifyStockDataUpdated(detail = {}) {
  if (typeof window === 'undefined') {
    return
  }

  window.dispatchEvent(new CustomEvent(STOCK_DATA_UPDATED_EVENT, { detail }))
}
