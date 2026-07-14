import { apiRequest, buildApiHeaders, buildUrl, getResponseData, getResponseList } from './apiClient'
import { API_ENDPOINTS } from './endpoints'
import { getCustomers } from './customersApi'
import { getProductCatalog } from './productApi'
import { getSuppliers } from './suppliersApi'

function idOf(item, keys) {
  for (const key of keys) {
    if (item?.[key] !== undefined && item?.[key] !== null) {
      return String(item[key])
    }
  }
  return ''
}

function text(value) {
  return String(value ?? '').trim()
}

function number(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function dateOnly(value) {
  if (!value) return ''
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10)
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return String(value).slice(0, 10)
  }
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function normalizeStatus(value, fallback = 'Draft') {
  const raw = text(value || fallback).replace(/[_-]+/g, ' ')
  return raw ? raw.replace(/\b\w/g, (letter) => letter.toUpperCase()) : fallback
}

export function normalizePayment(item, partyType = 'customer') {
  const partyKey = partyType === 'supplier' ? 'supplier' : 'customer'
  const paymentId = idOf(item, ['paymentId', 'PaymentId', 'payment_id', 'id'])
  const paymentDate = dateOnly(item?.paymentDate ?? item?.PaymentDate ?? item?.payment_date)
  const generatedPaymentNumber = paymentId
    ? `PAY-${(paymentDate || new Date().toISOString().slice(0, 10)).replaceAll('-', '')}-${String(paymentId).padStart(3, '0')}`
    : ''

  return {
    ...item,
    id: idOf(item, ['id', 'paymentId', 'PaymentId', 'payment_id']),
    paymentId,
    paymentNumber: text(item?.paymentNumber ?? item?.PaymentNumber ?? item?.payment_number) || generatedPaymentNumber,
    invoiceId: idOf(item, ['invoiceId', 'InvoiceId', 'invoice_id']),
    invoiceNumber: text(item?.invoiceNumber ?? item?.InvoiceNumber ?? item?.invoice_number),
    invoiceStatus: normalizeStatus(item?.invoiceStatus ?? item?.InvoiceStatus ?? item?.invoice_status, ''),
    invoiceAmount: number(item?.invoiceAmount ?? item?.InvoiceAmount ?? item?.invoice_amount),
    outstandingBefore: number(item?.outstandingBefore ?? item?.OutstandingBefore ?? item?.outstanding_before),
    outstandingAfter: number(item?.outstandingAfter ?? item?.OutstandingAfter ?? item?.outstanding_after),
    partyName: text(item?.[partyKey] ?? item?.partyName ?? item?.customerName ?? item?.supplierName ?? item?.customer_name ?? item?.supplier_name),
    amount: number(item?.amount ?? item?.Amount),
    paymentDate,
    paymentMethod: text(item?.paymentMethod ?? item?.PaymentMethod ?? item?.payment_method) || 'Bank Transfer',
    referenceNumber: text(item?.referenceNumber ?? item?.ReferenceNumber ?? item?.reference_number),
    notes: text(item?.notes ?? item?.Notes),
    createdBy: text(item?.createdBy ?? item?.CreatedBy ?? item?.created_by) || 'System',
    createdAt: dateOnly(item?.createdAt ?? item?.CreatedAt ?? item?.created_at),
    cancelledAt: dateOnly(item?.cancelledAt ?? item?.CancelledAt ?? item?.cancelled_at),
    cancellationReason: text(item?.cancellationReason ?? item?.CancellationReason ?? item?.cancellation_reason),
    poId: idOf(item, ['poId', 'PoId', 'po_id']),
    status: normalizeStatus(item?.status ?? item?.Status ?? 'Pending', 'Pending'),
  }
}

export function normalizePurchaseOrder(item) {
  return {
    ...item,
    id: idOf(item, ['id', 'poId', 'PoId']),
    poId: idOf(item, ['poId', 'PoId', 'id']),
    poNumber: text(item?.poNumber ?? item?.PoNumber),
    supplierId: idOf(item, ['supplierId', 'SupplierId']),
    supplier: text(item?.supplier ?? item?.supplierName ?? item?.Supplier),
    supplierName: text(item?.supplierName ?? item?.SupplierName ?? item?.supplier ?? item?.Supplier),
    productId: idOf(item, ['productId', 'ProductId']),
    productName: text(item?.productName ?? item?.ProductName ?? item?.product ?? item?.Product),
    variantId: idOf(item, ['variantId', 'VariantId']),
    quantity: number(item?.quantity ?? item?.Quantity),
    price: number(item?.price ?? item?.Price),
    orderDate: dateOnly(item?.orderDate ?? item?.OrderDate),
    expectedDate: dateOnly(item?.expectedDate ?? item?.ExpectedDate),
    status: normalizeStatus(item?.status ?? item?.Status, 'Ordered'),
    totalAmount: number(item?.totalAmount ?? item?.TotalAmount),
    notes: text(item?.notes ?? item?.Notes),
  }
}

export function normalizeSalesReturn(item) {
  const source = item?.return ?? item?.Return ?? item
  const rawItems = item?.items ?? item?.Items ?? []
  const rawHistory = item?.history ?? item?.History ?? []
  const rawRefunds = item?.refunds ?? item?.Refunds ?? []
  const rawAdjustments = item?.adjustments ?? item?.Adjustments ?? []

  return {
    ...source,
    id: idOf(source, ['id', 'returnId', 'ReturnId']),
    returnId: idOf(source, ['returnId', 'ReturnId', 'id']),
    returnNumber: text(source?.returnNumber ?? source?.ReturnNumber) || (idOf(source, ['returnId', 'ReturnId', 'id']) ? `RET-${String(idOf(source, ['returnId', 'ReturnId', 'id'])).padStart(3, '0')}` : ''),
    invoiceId: idOf(source, ['invoiceId', 'InvoiceId']),
    invoiceNumber: text(source?.invoiceNumber ?? source?.InvoiceNumber),
    customerId: idOf(source, ['customerId', 'CustomerId']),
    customer: text(source?.customer ?? source?.customerName ?? source?.Customer),
    totalAmount: number(source?.totalAmount ?? source?.TotalAmount),
    returnDate: dateOnly(source?.returnDate ?? source?.ReturnDate),
    reason: text(source?.reason ?? source?.Reason),
    status: normalizeStatus(source?.status ?? 'pending', 'Pending'),
    createdBy: text(source?.createdBy ?? source?.CreatedBy),
    createdAt: dateOnly(source?.createdAt ?? source?.CreatedAt),
    approvedBy: text(source?.approvedBy ?? source?.ApprovedBy),
    approvedAt: dateOnly(source?.approvedAt ?? source?.ApprovedAt),
    rejectedBy: text(source?.rejectedBy ?? source?.RejectedBy),
    rejectedAt: dateOnly(source?.rejectedAt ?? source?.RejectedAt),
    processedBy: text(source?.processedBy ?? source?.ProcessedBy),
    processedAt: dateOnly(source?.processedAt ?? source?.ProcessedAt),
    refundedBy: text(source?.refundedBy ?? source?.RefundedBy),
    refundedAt: dateOnly(source?.refundedAt ?? source?.RefundedAt),
    invoiceAdjustmentAmount: number(source?.invoiceAdjustmentAmount ?? source?.InvoiceAdjustmentAmount),
    refundedAmount: number(source?.refundedAmount ?? source?.RefundedAmount),
    items: Array.isArray(rawItems) ? rawItems.map((line) => ({
      ...line,
      id: idOf(line, ['id', 'Id']),
      productId: idOf(line, ['productId', 'ProductId']),
      productName: text(line?.productName ?? line?.ProductName),
      productSku: text(line?.productSku ?? line?.ProductSku),
      variantId: idOf(line, ['variantId', 'VariantId']),
      quantity: number(line?.quantity ?? line?.Quantity),
      price: number(line?.price ?? line?.Price),
      total: number(line?.total ?? line?.Total),
    })) : [],
    history: Array.isArray(rawHistory) ? rawHistory.map((entry) => ({
      ...entry,
      id: idOf(entry, ['id', 'Id']),
      oldStatus: normalizeStatus(entry?.oldStatus ?? entry?.OldStatus, ''),
      newStatus: normalizeStatus(entry?.newStatus ?? entry?.NewStatus, ''),
      action: text(entry?.action ?? entry?.Action),
      actor: text(entry?.actor ?? entry?.Actor),
      comments: text(entry?.comments ?? entry?.Comments),
      createdAt: dateOnly(entry?.createdAt ?? entry?.CreatedAt),
    })) : [],
    refunds: Array.isArray(rawRefunds) ? rawRefunds.map((refund) => ({
      ...refund,
      id: idOf(refund, ['id', 'Id']),
      refundAmount: number(refund?.refundAmount ?? refund?.RefundAmount),
      refundMethod: text(refund?.refundMethod ?? refund?.RefundMethod),
      refundDate: dateOnly(refund?.refundDate ?? refund?.RefundDate),
      status: normalizeStatus(refund?.status ?? refund?.Status, 'Pending'),
      notes: text(refund?.notes ?? refund?.Notes),
    })) : [],
    adjustments: Array.isArray(rawAdjustments) ? rawAdjustments.map((adjustment) => ({
      ...adjustment,
      id: idOf(adjustment, ['id', 'Id']),
      adjustmentType: text(adjustment?.adjustmentType ?? adjustment?.AdjustmentType),
      amount: number(adjustment?.amount ?? adjustment?.Amount),
      status: normalizeStatus(adjustment?.status ?? adjustment?.Status, 'Completed'),
      notes: text(adjustment?.notes ?? adjustment?.Notes),
      createdAt: dateOnly(adjustment?.createdAt ?? adjustment?.CreatedAt),
    })) : [],
  }
}

export function normalizeInvoice(item) {
  const id = idOf(item, ['id', 'invoiceId', 'InvoiceId'])
  const rawItems =
    item?.items ??
    item?.Items ??
    item?.invoiceItems ??
    item?.InvoiceItems ??
    []

  return {
    ...item,
    id,
    invoiceId: id,
    soId: idOf(item, ['soId', 'SoId']),
    customerId: idOf(item, ['customerId', 'CustomerId']),
    customerName: text(
      item?.customerName ??
        item?.CustomerName ??
        item?.customer ??
        item?.Customer?.name ??
        item?.Customer?.Name,
    ),
    customer: text(
      item?.customer ??
        item?.Customer ??
        item?.customerName ??
        item?.CustomerName,
    ),
    customerEmail: text(item?.customerEmail ?? item?.CustomerEmail ?? item?.Customer?.email ?? item?.Customer?.Email),
    invoiceNumber: text(item?.invoiceNumber ?? item?.InvoiceNumber),
    invoiceDate: dateOnly(item?.invoiceDate ?? item?.InvoiceDate),
    dueDate: dateOnly(item?.dueDate ?? item?.DueDate),
    status: normalizeStatus(item?.status ?? item?.Status, 'Unpaid'),
    totalAmount: number(item?.totalAmount ?? item?.TotalAmount),
    paidAmount: number(item?.paidAmount ?? item?.PaidAmount),
    balanceAmount: number(item?.balanceAmount ?? item?.BalanceAmount),
    returnedAmount: number(item?.returnedAmount ?? item?.ReturnedAmount),
    adjustedOutstanding: number(item?.adjustedOutstanding ?? item?.AdjustedOutstanding ?? item?.balanceAmount ?? item?.BalanceAmount),
    returnStatus: text(item?.returnStatus ?? item?.ReturnStatus),
    returnReferences: item?.returnReferences ?? item?.ReturnReferences ?? [],
    itemCount: number(item?.itemCount ?? item?.ItemCount ?? rawItems.length),
    items: Array.isArray(rawItems)
      ? rawItems.map((line) => ({
          ...line,
          id: idOf(line, ['id', 'Id']),
          productId: idOf(line, ['productId', 'ProductId']),
          productName: text(line?.productName ?? line?.ProductName ?? line?.product?.name ?? line?.Product?.Name),
          productSku: text(line?.productSku ?? line?.ProductSku ?? line?.sku ?? line?.SKU),
          productImageUrl: text(line?.productImageUrl ?? line?.ProductImageUrl ?? line?.imageUrl ?? line?.ImageUrl),
          variantId: idOf(line, ['variantId', 'VariantId']),
          quantity: number(line?.quantity ?? line?.Quantity),
          price: number(line?.price ?? line?.Price),
          total: number(line?.total ?? line?.Total),
          returnedQuantity: number(line?.returnedQuantity ?? line?.ReturnedQuantity),
          returnedAmount: number(line?.returnedAmount ?? line?.ReturnedAmount),
          returnReferences: line?.returnReferences ?? line?.ReturnReferences ?? [],
        }))
      : [],
  }
}

export function normalizeReportRow(item, reportType, index = 0) {
  const id = idOf(item, ['id', 'soId', 'poId', 'invoiceId', 'stockId', 'customerId', 'SoId', 'PoId', 'InvoiceId', 'StockId', 'CustomerId'])
  return {
    ...item,
    id: id || `${reportType}-${index}`,
    reportType,
    soId: idOf(item, ['soId', 'SoId']),
    poId: idOf(item, ['poId', 'PoId']),
    invoiceId: idOf(item, ['invoiceId', 'InvoiceId']),
    stockId: idOf(item, ['stockId', 'StockId']),
    customerId: idOf(item, ['customerId', 'CustomerId']),
    name: text(item?.name ?? item?.Name),
    customer: text(item?.customer ?? item?.Customer ?? item?.customerName ?? item?.CustomerName),
    supplier: text(item?.supplier ?? item?.Supplier ?? item?.supplierName ?? item?.SupplierName),
    product: text(item?.product ?? item?.Product ?? item?.name ?? item?.Name),
    warehouse: text(item?.warehouse ?? item?.Warehouse),
    soNumber: text(item?.soNumber ?? item?.SoNumber),
    poNumber: text(item?.poNumber ?? item?.PoNumber),
    invoiceNumber: text(item?.invoiceNumber ?? item?.InvoiceNumber),
    orderDate: dateOnly(item?.orderDate ?? item?.OrderDate),
    invoiceDate: dateOnly(item?.invoiceDate ?? item?.InvoiceDate),
    totalAmount: number(item?.totalAmount ?? item?.TotalAmount),
    paidAmount: number(item?.paidAmount ?? item?.PaidAmount),
    balanceAmount: number(item?.balanceAmount ?? item?.BalanceAmount),
    quantity: number(item?.quantity ?? item?.Quantity),
    reservedQuantity: number(item?.reservedQuantity ?? item?.ReservedQuantity),
    availableQuantity: number(item?.availableQuantity ?? item?.AvailableQuantity),
    creditLimit: number(item?.creditLimit ?? item?.CreditLimit),
    outstandingBalance: number(item?.outstandingBalance ?? item?.OutstandingBalance),
    status: normalizeStatus(item?.status ?? item?.Status, 'Open'),
  }
}

export function normalizeDashboardPayload(responses) {
  const [
    summary,
    lowStock,
    recentSales,
    topProducts,
    monthlySales,
    monthlyPurchases,
    recentActivities,
    productCatalog,
    customers,
    suppliers,
  ] = responses
  const normalizedLowStock = lowStock.success ? getResponseList(lowStock).map((item) => ({
    ...item,
    id: idOf(item, ['stockId', 'StockId', 'id']),
    name: text(item?.name ?? item?.Name),
    sku: text(item?.sku ?? item?.SKU),
    stock: number(item?.currentStock ?? item?.CurrentStock ?? item?.quantity ?? item?.Quantity),
    reorderLevel: number(item?.reorderLevel ?? item?.ReorderLevel ?? 10),
    availableQty: number(item?.availableQuantity ?? item?.AvailableQuantity ?? item?.currentStock ?? item?.CurrentStock),
    status: text(item?.status ?? item?.Status),
  })) : []
  const summaryData = summary.success ? getResponseData(summary, {}) ?? {} : {}
  const productRows = productCatalog?.success ? getResponseList(productCatalog, 'products') : []
  const customerRows = customers?.success ? getResponseList(customers, 'customers') : []
  const supplierRows = suppliers?.success ? getResponseList(suppliers, 'suppliers') : []

  return {
    summary: {
      ...summaryData,
      totalProducts: productCatalog?.success
        ? productRows.length
        : number(summaryData.totalProducts ?? summaryData.TotalProducts),
      totalCustomers: customers?.success
        ? customerRows.length
        : number(summaryData.totalCustomers ?? summaryData.TotalCustomers),
      totalSuppliers: suppliers?.success
        ? supplierRows.length
        : number(summaryData.totalSuppliers ?? summaryData.TotalSuppliers),
      lowStockProducts: lowStock.success
        ? normalizedLowStock.length
        : number(summaryData.lowStockProducts ?? summaryData.LowStockProducts),
      outOfStockProducts: number(summaryData.outOfStockProducts ?? summaryData.OutOfStockProducts),
      inventoryHealthStatus: text(summaryData.inventoryHealthStatus ?? summaryData.InventoryHealthStatus),
      inventoryHealthTone: text(summaryData.inventoryHealthTone ?? summaryData.InventoryHealthTone),
      inventoryHealthMessage: text(summaryData.inventoryHealthMessage ?? summaryData.InventoryHealthMessage),
    },
    lowStock: normalizedLowStock,
    recentSales: recentSales.success ? getResponseList(recentSales).map((item) => ({
      ...item,
      id: idOf(item, ['invoiceId', 'InvoiceId', 'id']),
      invoiceNumber: text(item?.invoiceNumber ?? item?.InvoiceNumber),
      customerName: text(item?.customerName ?? item?.CustomerName),
      invoiceDate: dateOnly(item?.invoiceDate ?? item?.InvoiceDate),
      totalAmount: number(item?.totalAmount ?? item?.TotalAmount),
      status: normalizeStatus(item?.status ?? item?.Status, 'Issued'),
    })) : [],
    topProducts: topProducts.success ? getResponseList(topProducts).map((item) => ({
      ...item,
      id: idOf(item, ['productId', 'ProductId', 'id']),
      name: text(item?.name ?? item?.Name),
      sku: text(item?.sku ?? item?.SKU),
      totalSold: number(item?.totalSold ?? item?.TotalSold),
      revenue: number(item?.revenue ?? item?.Revenue),
    })) : [],
    monthlySales: monthlySales.success ? getResponseList(monthlySales) : [],
    monthlyPurchases: monthlyPurchases.success ? getResponseList(monthlyPurchases) : [],
    recentActivities: recentActivities.success ? getResponseList(recentActivities).map((item, index) => ({
      ...item,
      id: idOf(item, ['id', 'logId', 'LogId']) || `${text(item?.type ?? 'activity')}-${index}`,
      type: normalizeStatus(item?.type ?? 'Activity', 'Activity'),
      description: text(item?.description ?? item?.Description),
      date: text(item?.date ?? item?.Date ?? item?.createdAt ?? item?.CreatedAt ?? item?.created_at),
    })) : [],
    errors: responses.filter((response) => !response.success && response.status !== 403).map((response) => response.error).filter(Boolean),
  }
}

export async function getDashboardData() {
  const responses = await Promise.all([
    apiRequest(API_ENDPOINTS.dashboard.summary),
    apiRequest(API_ENDPOINTS.dashboard.lowStock),
    apiRequest(API_ENDPOINTS.dashboard.recentSales),
    apiRequest(API_ENDPOINTS.dashboard.topProducts),
    apiRequest(API_ENDPOINTS.dashboard.monthlySales),
    apiRequest(API_ENDPOINTS.dashboard.monthlyPurchases),
    apiRequest(API_ENDPOINTS.dashboard.recentActivities),
    getProductCatalog(),
    getCustomers(),
    getSuppliers(),
  ])
  return normalizeDashboardPayload(responses)
}

export async function getCustomerPayments() {
  const response = await apiRequest(API_ENDPOINTS.customerPayments.list)
  return response.success ? { ...response, data: getResponseList(response).map((item) => normalizePayment(item, 'customer')) } : response
}

export function createCustomerPayment(data) {
  return apiRequest(API_ENDPOINTS.customerPayments.list, { method: 'POST', body: data })
}

export function updateCustomerPayment(id, data) {
  return apiRequest(API_ENDPOINTS.customerPayments.byId(id), { method: 'PUT', body: data })
}

export function deleteCustomerPayment(id) {
  return apiRequest(API_ENDPOINTS.customerPayments.byId(id), { method: 'DELETE' })
}

export async function getPurchaseOrders() {
  const response = await apiRequest(API_ENDPOINTS.purchaseOrders.list)
  return response.success ? { ...response, data: getResponseList(response).map(normalizePurchaseOrder) } : response
}

export function createPurchaseOrder(data) {
  return apiRequest(API_ENDPOINTS.purchaseOrders.list, { method: 'POST', body: data })
}

export function deletePurchaseOrder(id) {
  return apiRequest(API_ENDPOINTS.purchaseOrders.byId(id), { method: 'DELETE' })
}

export async function getSalesReturns() {
  const response = await apiRequest(API_ENDPOINTS.salesReturns.list)
  return response.success ? { ...response, data: getResponseList(response).map(normalizeSalesReturn) } : response
}

export function createSalesReturn(data) {
  return apiRequest(API_ENDPOINTS.salesReturns.list, { method: 'POST', body: data })
}

export async function getSalesReturn(id) {
  const response = await apiRequest(API_ENDPOINTS.salesReturns.byId(id))
  return response.success ? { ...response, data: normalizeSalesReturn(response.data ?? {}) } : response
}

export function updateSalesReturn(id, data) {
  return apiRequest(API_ENDPOINTS.salesReturns.byId(id), { method: 'PUT', body: data })
}

export function deleteSalesReturn(id) {
  return apiRequest(API_ENDPOINTS.salesReturns.byId(id), { method: 'DELETE' })
}

export function approveSalesReturn(id, comments = '') {
  return apiRequest(API_ENDPOINTS.salesReturns.approve(id), { method: 'POST', body: { comments } })
}

export function rejectSalesReturn(id, comments = '') {
  return apiRequest(API_ENDPOINTS.salesReturns.reject(id), { method: 'POST', body: { comments } })
}

export function processSalesReturn(id, comments = '') {
  return apiRequest(API_ENDPOINTS.salesReturns.process(id), { method: 'POST', body: { comments } })
}

export function refundSalesReturn(id, data) {
  return apiRequest(API_ENDPOINTS.salesReturns.refund(id), { method: 'POST', body: data })
}

export async function getInvoices(query = {}) {
  const response = await apiRequest(API_ENDPOINTS.invoices.list, {
    query: {
      page: 1,
      pageSize: 500,
      ...query,
    },
  })

  if (!response.success) {
    return response
  }

  return {
    ...response,
    data: getResponseList(response).map(normalizeInvoice),
    meta: getResponseData(response, {}),
  }
}

export async function getInvoiceById(id) {
  const response = await apiRequest(API_ENDPOINTS.invoices.byId(id))

  if (!response.success) {
    return response
  }

  const rawInvoice = response.data?.invoice || response.data || {}

  return {
    ...response,
    data: normalizeInvoice(rawInvoice),
  }
}

export function createInvoice(data) {
  return apiRequest(API_ENDPOINTS.invoices.list, {
    method: 'POST',
    body: data,
    timeoutMs: 60000,
  })
}

export function deleteInvoice(id) {
  return apiRequest(API_ENDPOINTS.invoices.byId(id), {
    method: 'DELETE',
    timeoutMs: 60000,
  })
}

export function sendInvoiceEmail(id) {
  return apiRequest(API_ENDPOINTS.invoices.sendEmail(id), {
    method: 'POST',
    timeoutMs: 60000,
  })
}

export async function downloadInvoicePdf(id, filename = `invoice-${id}.pdf`) {
  return downloadApiFile(API_ENDPOINTS.invoices.pdf(id), filename, 'application/pdf')
}

export async function getSupplierPayments() {
  const response = await apiRequest(API_ENDPOINTS.supplierPayments.list)
  return response.success ? { ...response, data: getResponseList(response).map((item) => normalizePayment(item, 'supplier')) } : response
}

export function createSupplierPayment(data) {
  return apiRequest(API_ENDPOINTS.supplierPayments.list, { method: 'POST', body: data })
}

export function deleteSupplierPayment(id) {
  return apiRequest(API_ENDPOINTS.supplierPayments.byId(id), { method: 'DELETE' })
}

export async function getReportsData() {
  const [sales, purchases, invoices, stock, balances] = await Promise.all([
    apiRequest(API_ENDPOINTS.reports.sales),
    apiRequest(API_ENDPOINTS.reports.purchases),
    apiRequest(API_ENDPOINTS.reports.invoices),
    apiRequest(API_ENDPOINTS.reports.stock),
    apiRequest(API_ENDPOINTS.reports.customerBalances),
  ])

  return {
    sales: sales.success ? getResponseList(sales).map((item, index) => normalizeReportRow(item, 'sales', index)) : [],
    purchases: purchases.success ? getResponseList(purchases).map((item, index) => normalizeReportRow(item, 'purchases', index)) : [],
    invoices: invoices.success ? getResponseList(invoices).map((item, index) => normalizeReportRow(item, 'invoices', index)) : [],
    stock: stock.success ? getResponseList(stock).map((item, index) => normalizeReportRow(item, 'stock', index)) : [],
    customerBalances: balances.success ? getResponseList(balances).map((item, index) => normalizeReportRow(item, 'customerBalances', index)) : [],
    errors: [sales, purchases, invoices, stock, balances].filter((response) => !response.success).map((response) => response.error).filter(Boolean),
  }
}

export async function exportSalesReport() {
  return exportReportFile(API_ENDPOINTS.reports.exportSales, 'SalesReport.xlsx')
}

export async function exportStockReport() {
  return exportReportFile(API_ENDPOINTS.reports.exportStock, 'StockReport.xlsx')
}

export async function exportSalesReportPdf() {
  return downloadApiFile(API_ENDPOINTS.reports.exportSalesPdf, 'SalesReport.pdf', 'application/pdf')
}

export async function exportStockReportPdf() {
  return downloadApiFile(API_ENDPOINTS.reports.exportStockPdf, 'StockReport.pdf', 'application/pdf')
}

async function exportReportFile(endpoint, filename) {
  return downloadApiFile(
    endpoint,
    filename,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
}

async function downloadApiFile(endpoint, filename, accept) {
  const response = await fetch(buildUrl(endpoint), {
    headers: buildApiHeaders({}, { accept }),
  })

  if (!response.ok) {
    return {
      success: false,
      error: await readDownloadError(response),
      status: response.status,
    }
  }

  return {
    success: true,
    blob: await response.blob(),
    filename: getDownloadFilename(response, filename),
  }
}

async function readDownloadError(response) {
  const contentType = response.headers.get('content-type') || ''

  if (contentType.includes('application/json')) {
    try {
      const payload = await response.json()
      return (
        payload?.message ||
        payload?.Message ||
        payload?.error ||
        payload?.Error ||
        `Download failed with status ${response.status}.`
      )
    } catch {
      return `Download failed with status ${response.status}.`
    }
  }

  const body = await response.text()
  return body || `Download failed with status ${response.status}.`
}

function getDownloadFilename(response, fallback) {
  const disposition = response.headers.get('content-disposition') || ''
  const match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(disposition)

  return match ? decodeURIComponent(match[1].replace(/"/g, '')) : fallback
}

export function normalizeExchange(item) {
  return {
    ...item,
    id: idOf(item, ['id', 'exchangeId', 'ExchangeId']),
    exchangeId: idOf(item, ['exchangeId', 'ExchangeId', 'id']),
    returnReference: text(item?.returnReference ?? item?.ReturnReference ?? (item?.returnId ? `RET-${String(item.returnId).padStart(3, '0')}` : '')),
    returnId: idOf(item, ['returnId', 'ReturnId']),
    customerId: idOf(item, ['customerId', 'CustomerId']),
    customer: text(item?.customer ?? item?.customerName ?? item?.CustomerName ?? item?.customer?.name),
    oldProductId: idOf(item, ['oldProductId', 'OldProductId']),
    oldProduct: text(item?.oldProduct ?? item?.oldProductName ?? item?.oldProduct?.name),
    oldQty: number(item?.oldQty ?? item?.OldQty),
    oldValue: number(item?.oldProductValue ?? item?.OldProductValue ?? item?.oldValue),
    oldStatus: text(item?.oldStatus ?? item?.OldStatus) || 'Returned',
    newProductId: idOf(item, ['newProductId', 'NewProductId']),
    newProduct: text(item?.newProduct ?? item?.newProductName ?? item?.newProduct?.name),
    newQty: number(item?.newQty ?? item?.NewQty),
    newPrice: number(item?.newProductValue ?? item?.NewProductValue ?? item?.newPrice),
    differenceAmount: number(item?.differenceAmount ?? item?.DifferenceAmount),
    settlementType: text(item?.settlementType ?? item?.SettlementType) || 'None',
    settlementAmount: number(item?.settlementAmount ?? item?.SettlementAmount),
    status: normalizeStatus(item?.status ?? 'Pending', 'Pending'),
    createdDate: dateOnly(item?.createdAt ?? item?.CreatedAt ?? item?.createdDate ?? item?.CreatedDate),
  }
}

export function normalizeRefund(item) {
  return {
    ...item,
    id: idOf(item, ['id', 'refundId', 'RefundId']),
    refundId: idOf(item, ['refundId', 'RefundId', 'id']),
    returnReference: text(item?.returnReference ?? item?.ReturnReference ?? (item?.returnId ? `RET-${String(item.returnId).padStart(3, '0')}` : '')),
    returnId: idOf(item, ['returnId', 'ReturnId']),
    customerId: idOf(item, ['customerId', 'CustomerId']),
    customer: text(item?.customer ?? item?.customerName ?? item?.CustomerName ?? item?.customer?.name),
    referenceNumber: text(item?.refundReference ?? item?.RefundReference ?? item?.referenceNumber),
    method: text(item?.refundMethod ?? item?.RefundMethod ?? item?.method) || 'Bank Transfer',
    refundDate: dateOnly(item?.refundDate ?? item?.RefundDate),
    amount: number(item?.amount ?? item?.Amount),
    status: normalizeStatus(item?.status ?? 'Completed', 'Completed'),
  }
}

export function normalizeInspection(item) {
  return {
    ...item,
    id: idOf(item, ['id', 'inspectionId', 'InspectionId']),
    inspectionId: idOf(item, ['inspectionId', 'InspectionId', 'id']),
    returnReference: text(item?.returnReference ?? item?.ReturnReference ?? (item?.returnId ? `RET-${String(item.returnId).padStart(3, '0')}` : '')),
    returnId: idOf(item, ['returnId', 'ReturnId']),
    inspector: text(item?.inspector ?? item?.Inspector) || 'Quality Inspector',
    inspectionDate: dateOnly(item?.inspectionDate ?? item?.InspectionDate),
    productCondition: normalizeStatus(item?.productCondition ?? item?.ProductCondition) || 'Good',
    decision: normalizeStatus(item?.decision ?? item?.Decision) || 'Approve',
    finalAction: text(item?.finalAction ?? item?.FinalAction) || 'Return To Stock',
    remarks: text(item?.remarks ?? item?.Remarks ?? item?.comments ?? item?.Comments),
  }
}

export function normalizeDamage(item) {
  return {
    ...item,
    id: idOf(item, ['id', 'damageId', 'DamageId']),
    damageId: idOf(item, ['damageId', 'DamageId', 'id']),
    returnReference: text(item?.returnReference ?? item?.ReturnReference ?? (item?.returnId ? `RET-${String(item.returnId).padStart(3, '0')}` : '')),
    returnId: idOf(item, ['returnId', 'ReturnId']),
    productId: idOf(item, ['productId', 'ProductId']),
    product: text(item?.product ?? item?.productName ?? item?.product?.name),
    sku: text(item?.sku ?? item?.SKU ?? item?.product?.sku),
    damageType: text(item?.damageType ?? item?.DamageType),
    severity: normalizeStatus(item?.severity ?? item?.Severity) || 'Minor',
    action: text(item?.action ?? item?.Action) || 'Repair',
    assessedBy: text(item?.assessedBy ?? item?.AssessedBy) || 'Quality Inspector',
    date: dateOnly(item?.createdAt ?? item?.CreatedAt ?? item?.date),
  }
}

export function normalizeDamageInventory(item) {
  return {
    ...item,
    id: idOf(item, ['id', 'id']),
    product: text(item?.product ?? item?.productName ?? item?.product?.name),
    sku: text(item?.sku ?? item?.SKU ?? item?.product?.sku),
    warehouse: text(item?.warehouse ?? item?.warehouseName ?? item?.warehouse?.name),
    availableStock: number(item?.availableStock ?? item?.AvailableStock),
    damageStock: number(item?.damageStock ?? item?.DamageStock),
    repairStock: number(item?.repairStock ?? item?.RepairStock),
    scrapStock: number(item?.scrapStock ?? item?.ScrapStock),
    stockValue: number(item?.stockValue ?? item?.StockValue),
  }
}

export function normalizeCreditNote(item) {
  return {
    ...item,
    id: idOf(item, ['id', 'creditNoteId', 'CreditNoteId']),
    creditNoteId: idOf(item, ['creditNoteId', 'CreditNoteId', 'id']),
    creditNoteNumber: text(item?.creditNoteNumber ?? item?.CreditNoteNumber ?? (idOf(item, ['id']) ? `CN-${String(idOf(item, ['id'])).padStart(3, '0')}` : '')),
    customer: text(item?.customer ?? item?.customerName ?? item?.CustomerName ?? item?.customer?.name),
    customerId: idOf(item, ['customerId', 'CustomerId']),
    returnReference: text(item?.returnReference ?? item?.ReturnReference ?? (item?.returnId ? `RET-${String(item.returnId).padStart(3, '0')}` : '')),
    returnId: idOf(item, ['returnId', 'ReturnId']),
    amount: number(item?.amount ?? item?.Amount),
    status: normalizeStatus(item?.status ?? 'Active', 'Active'),
    usedAmount: number(item?.usedAmount ?? item?.UsedAmount),
    remainingAmount: number(item?.remainingAmount ?? item?.RemainingAmount ?? (number(item?.amount) - number(item?.usedAmount))),
    createdDate: dateOnly(item?.createdAt ?? item?.CreatedAt ?? item?.createdDate ?? item?.CreatedDate),
  }
}

export async function getExchanges() {
  const response = await apiRequest(API_ENDPOINTS.exchanges.list)
  return response.success ? { ...response, data: getResponseList(response).map(normalizeExchange) } : response
}

export function createExchange(data) {
  return apiRequest(API_ENDPOINTS.exchanges.list, { method: 'POST', body: data })
}

export function updateExchangeStatus(id, status) {
  return apiRequest(API_ENDPOINTS.exchanges.status(id), { method: 'PUT', body: { status } })
}

export function moveExchangeNext(id) {
  return apiRequest(API_ENDPOINTS.exchanges.moveNext(id), { method: 'POST' })
}

export async function getRefunds() {
  const response = await apiRequest(API_ENDPOINTS.refunds.list)
  return response.success ? { ...response, data: getResponseList(response).map(normalizeRefund) } : response
}

export function createRefund(data) {
  return apiRequest(API_ENDPOINTS.refunds.list, { method: 'POST', body: data })
}

export function updateRefund(id, data) {
  return apiRequest(API_ENDPOINTS.refunds.byId(id), { method: 'PUT', body: data })
}

export async function getInspections() {
  const response = await apiRequest(API_ENDPOINTS.inspections.list)
  return response.success ? { ...response, data: getResponseList(response).map(normalizeInspection) } : response
}

export function createInspection(data) {
  return apiRequest(API_ENDPOINTS.inspections.list, { method: 'POST', body: data })
}

export async function getDamages() {
  const response = await apiRequest(API_ENDPOINTS.damages.list)
  return response.success ? { ...response, data: getResponseList(response).map(normalizeDamage) } : response
}

export function createDamage(data) {
  return apiRequest(API_ENDPOINTS.damages.list, { method: 'POST', body: data })
}

export async function getDamageInventoryList() {
  const response = await apiRequest(API_ENDPOINTS.damageInventory.list)
  return response.success ? { ...response, data: getResponseList(response).map(normalizeDamageInventory) } : response
}

export async function getCreditNotesList() {
  const response = await apiRequest(API_ENDPOINTS.creditNotes.list)
  return response.success ? { ...response, data: getResponseList(response).map(normalizeCreditNote) } : response
}

export function createCreditNote(data) {
  return apiRequest(API_ENDPOINTS.creditNotes.list, { method: 'POST', body: data })
}

export function updateCreditNote(id, data) {
  return apiRequest(API_ENDPOINTS.creditNotes.byId(id), { method: 'PUT', body: data })
}

export function getReturnsReport() {
  return apiRequest(API_ENDPOINTS.reports.returns)
}

export function getDamagesReport() {
  return apiRequest(API_ENDPOINTS.reports.damages)
}

export function getExchangesReport() {
  return apiRequest(API_ENDPOINTS.reports.exchanges)
}

