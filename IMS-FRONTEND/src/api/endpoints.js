export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login',
    register: '/auth/register',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/reset-password',
  },
  products: {
    list: '/products',
    create: '/products',
    createFull: '/products/full',
    byId: (id) => `/products/${id}`,
    uploadImage: (id) => `/products/upload-image/${id}`,
  },
  productVariants: {
    list: '/productvariants',
    byId: (id) => `/productvariants/${id}`,
    byProduct: (productId) => `/productvariants/${productId}`,
  },
  productAttributes: {
    list: '/attributes',
    byId: (id) => `/attributes/${id}`,
  },
  attributeValues: {
    list: '/attribute-values',
    byAttribute: (attributeId) => `/attribute-values/attribute/${attributeId}`,
    byId: (id) => `/attribute-values/${id}`,
  },
  variantAttributes: {
    list: '/variant-attributes',
    byId: (id) => `/variant-attributes/${id}`,
    byVariant: (variantId) => `/variant-attributes/variant/${variantId}`,
  },
  categories: {
    list: '/categories',
    create: '/categories',
    main: '/categories/main',
    sub: (parentId) => `/categories/sub/${parentId}`,
    byId: (id) => `/categories/${id}`,
  },
  subCategories: {
    list: '/SubCategories',
    byId: (id) => `/SubCategories/${id}`,
  },
  brands: {
    list: '/brands',
    create: '/brands',
    byId: (id) => `/brands/${id}`,
  },
  units: {
    list: '/units',
    create: '/units',
    byId: (id) => `/units/${id}`,
  },
  suppliers: {
    list: '/suppliers',
    byId: (id) => `/suppliers/${id}`,
    restore: (id) => `/suppliers/${id}/restore`,
    ifsc: (ifscCode) => `/suppliers/ifsc/${encodeURIComponent(ifscCode)}`,
    documents: (supplierId) => `/Suppliers/${supplierId}/documents`,
    uploadDocument: (supplierId) => `/Suppliers/${supplierId}/documents/upload`,
    cleanupTempDocuments: (supplierId) => `/Suppliers/${supplierId}/documents/temp`,
    downloadDocument: (documentId) => `/Suppliers/documents/${documentId}/download`,
    deleteDocument: (documentId) => `/Suppliers/documents/${documentId}`,
  },
  customers: {
    list: '/Customers',
    byId: (id) => `/Customers/${id}`,
    status: (id) => `/Customers/${id}/status`,
    summary: '/Customers/summary',
    history: (id) => `/Customers/${id}/history`,
  },
  dashboard: {
    summary: '/Dashboard/summary',
    lowStock: '/Dashboard/low-stock',
    recentSales: '/Dashboard/recent-sales',
    topProducts: '/Dashboard/top-products',
    monthlySales: '/Dashboard/monthly-sales',
    monthlyPurchases: '/Dashboard/monthly-purchases',
    recentActivities: '/Dashboard/recent-activities',
  },
  search: {
    global: '/search/global',
  },
  customerPayments: {
    list: '/CustomerPayments',
    byId: (id) => `/CustomerPayments/${id}`,
  },
  supplierPayments: {
    list: '/SupplierPayments',
    byId: (id) => `/SupplierPayments/${id}`,
  },
  purchaseOrders: {
    list: '/PurchaseOrders',
    byId: (id) => `/PurchaseOrders/${id}`,
  },
  goodsReceipts: {
    list: '/GoodsReceipts',
    byId: (id) => `/GoodsReceipts/${id}`,
  },
  invoices: {
    list: '/Invoices',
    byId: (id) => `/Invoices/${id}`,
    pdf: (id) => `/Invoices/${id}/pdf`,
    sendEmail: (id) => `/Invoices/${id}/send-email`,
  },
  notifications: {
    list: '/Notifications',
    unreadCount: '/Notifications/unread-count',
    read: (id) => `/Notifications/${id}/read`,
    byId: (id) => `/Notifications/${id}`,
  },
  auditLogs: {
    list: '/AuditLogs',
    byModule: (module) => `/AuditLogs/module/${module}`,
    byUser: (userId) => `/AuditLogs/user/${userId}`,
  },
  reports: {
    sales: '/Reports/sales',
    purchases: '/Reports/purchases',
    invoices: '/Reports/invoices',
    stock: '/Reports/stock',
    customerBalances: '/Reports/customer-balances',
    exportSales: '/Reports/export-sales',
    exportStock: '/Reports/export-stock',
    exportSalesPdf: '/Reports/export-sales-pdf',
    exportStockPdf: '/Reports/export-stock-pdf',
    returns: '/Reports/returns',
    exchanges: '/Reports/exchanges',
    damages: '/Reports/damages',
    creditNotes: '/Reports/credit-notes',
  },
  salesReturns: {
    list: '/SalesReturns',
    byId: (id) => `/SalesReturns/${id}`,
    history: (id) => `/SalesReturns/${id}/history`,
    approve: (id) => `/SalesReturns/${id}/approve`,
    reject: (id) => `/SalesReturns/${id}/reject`,
    process: (id) => `/SalesReturns/${id}/process`,
    refund: (id) => `/SalesReturns/${id}/refund`,
  },
  exchanges: {
    list: '/Exchanges',
    byId: (id) => `/Exchanges/${id}`,
    status: (id) => `/Exchanges/${id}/status`,
    moveNext: (id) => `/Exchanges/${id}/move-next`,
  },
  refunds: {
    list: '/Refunds',
    byId: (id) => `/Refunds/${id}`,
  },
  inspections: {
    list: '/Inspections',
    byId: (id) => `/Inspections/${id}`,
  },
  damages: {
    list: '/Damages',
    byId: (id) => `/Damages/${id}`,
  },
  damageInventory: {
    list: '/DamageInventory',
  },
  creditNotes: {
    list: '/CreditNotes',
    byId: (id) => `/CreditNotes/${id}`,
  },
  stock: {
    list: '/stock',
    byId: (id) => `/stock/${id}`,
  },
  stockAdjustments: {
    list: '/stock-adjustments',
    byId: (id) => `/stock-adjustments/${id}`,
  },
  stockAdjustmentItems: {
    list: '/stock-adjustment-items',
    byId: (id) => `/stock-adjustment-items/${id}`,
  },
  stockAudits: {
    list: '/stock-audits',
    byId: (id) => `/stock-audits/${id}`,
  },
  stockAuditItems: {
    list: '/stock-audit-items',
    byId: (id) => `/stock-audit-items/${id}`,
  },
  stockLedger: {
    list: '/stock-ledger',
    byId: (id) => `/stock-ledger/${id}`,
  },
  stockMovements: {
    list: '/stock-movements',
    byId: (id) => `/stock-movements/${id}`,
  },
  stockTransfers: {
    list: '/stock-transfers',
    byId: (id) => `/stock-transfers/${id}`,
  },
  stockTransferItems: {
    list: '/stock-transfer-items',
    byId: (id) => `/stock-transfer-items/${id}`,
  },
  warehouseStats: {
    list: '/warehouse-stats',
    fallback: '/Warehouses/summary',
  },
  warehouses: {
    list: '/Warehouses',
    byId: (id) => `/Warehouses/${id}`,
    details: (id) => `/warehouses/${id}/details`,
  },
  bins: {
    list: '/Bins',
    byId: (id) => `/Bins/${id}`,
  },
  racks: {
    list: '/Racks',
    byId: (id) => `/Racks/${id}`,
  },
  binStocks: {
    list: '/bin-stocks',
  },
  binTransfers: {
    list: '/bin-transfers',
  },
  putawayStock: {
    list: '/putaway-stock',
  },
  users: {
    list: '/Users',
    byId: (id) => `/Users/${id}`,
  },
  roles: {
    list: '/Roles',
    byId: (id) => `/Roles/${id}`,
  },
  systemSettings: {
    productRules: { get: '/product-rules', put: '/product-rules', reset: '/product-rules/reset' },
    purchaseRules: { get: '/purchase-goods-receipt', put: '/purchase-goods-receipt', reset: '/purchase-goods-receipt/reset' },
    salesRules: { get: '/sales-invoice', put: '/sales-invoice', reset: '/sales-invoice/reset' },
    returnRules: { get: '/return-refund', put: '/return-refund', reset: '/return-refund/reset' },
    taxRules: { get: '/tax-billing', put: '/tax-billing', reset: '/tax-billing/reset' },
    stockRules: { get: '/advanced-stock-control', put: '/advanced-stock-control', reset: '/advanced-stock-control/reset' },
    warehouseRules: { get: '/warehouse-bin-rack', put: '/warehouse-bin-rack', reset: '/warehouse-bin-rack/reset' },
    auditRules: { get: '/audit-log-rules', put: '/audit-log-rules', reset: '/audit-log-rules/reset' },
    reportRules: { get: '/report-export', put: '/report-export', reset: '/report-export/reset' },
    securityPolicy: { get: '/system-security-policy', put: '/system-security-policy', reset: '/system-security-policy/reset' },
    integrationSettings: { get: '/integration-settings', put: '/integration-settings', reset: '/integration-settings/reset' },
  },
}
