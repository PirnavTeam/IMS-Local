import {
  Bell,
  Boxes,
  ClipboardList,
  FileClock,
  GitBranch,
  History,
  Layers3,
  PackageCheck,
  PackageSearch,
  ReceiptText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  Users,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../api/endpoints'
import { readResourceValue } from '../../api/resourceApi'
import { getToday } from '../../utils/helpers'

const activeStatusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const documentStatusOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'posted', label: 'Posted' },
  { value: 'cancelled', label: 'Cancelled' },
]

const notificationTypes = [
  { value: 'info', label: 'Info' },
  { value: 'warning', label: 'Warning' },
  { value: 'critical', label: 'Critical' },
  { value: 'success', label: 'Success' },
]

const readOnlyTimestamps = [
  { key: 'createdAt', label: 'Created', format: 'date' },
  { key: 'updatedAt', label: 'Updated', format: 'date' },
]

const stockIdentityFields = [
  { name: 'productId', label: 'Product ID', type: 'number', required: true, min: 1 },
  { name: 'variantId', label: 'Variant ID', type: 'number', min: 1 },
  { name: 'warehouseId', label: 'Warehouse ID', type: 'number', required: true, min: 1 },
]

const stockQuantityColumns = [
  { key: 'productName', label: 'Product Name', sortable: true },
  { key: 'warehouseName', label: 'Warehouse Name', sortable: true },
  { key: 'variantName', label: 'Variant Name', sortable: true },
]

function getDisplayValue(row, valueKeys, fallback = '') {
  for (const key of valueKeys) {
    const value = readResourceValue(row, key, '')

    if (value !== '') {
      return value
    }
  }

  return fallback
}

function formatIdName(row, idKey, nameKeys, fallbackLabel) {
  const id = readResourceValue(row, idKey, '')
  const name = getDisplayValue(row, nameKeys, '')

  if (id !== '' && name !== '') {
    return `${id} - ${name}`
  }

  if (name !== '') {
    return name
  }

  if (id !== '') {
    return fallbackLabel ? `${fallbackLabel} ${id}` : id
  }

  return 'Not set'
}

export const RESOURCE_CONFIGS = {
  subCategories: {
    key: 'subCategories',
    permissionKey: 'subCategories',
    title: 'SubCategories',
    subtitle: 'Maintain second-level catalog groups linked to parent categories.',
    entityName: 'SubCategory',
    icon: Layers3,
    endpoint: API_ENDPOINTS.subCategories.list,
    byId: API_ENDPOINTS.subCategories.byId,
    idFields: ['subCategoryId'],
    referenceEndpoints: {
      categories: API_ENDPOINTS.categories.main,
    },
    referenceListKeys: {
      categories: 'categories',
    },
    fields: [
      {
        name: 'categoryId',
        label: 'Category *',
        type: 'searchableSelect',
        valueType: 'number',
        required: true,
        min: 1,
        optionsFrom: 'categories',
        optionValue: ['categoryId', 'id'],
        optionLabel: ['name', 'categoryName', 'title'],
        placeholder: 'Select category',
        searchPlaceholder: 'Search categories...',
      },

      { name: 'name', label: 'SubCategory Name', required: true, minLength: 2 },
      {
        name: 'description',
        label: 'Description',
        type: 'textarea',
        placeholder: 'Optional internal description',
      },
    ],
    columns: [
      { key: 'name', label: 'SubCategory', sortable: true },
      { key: 'categoryName', label: 'Category', sortable: true },
      { key: 'status', label: 'Status', format: 'status', sortable: true },
      { key: 'createdAt', label: 'Created', format: 'date', sortable: true },
    ],
  },
  productAttributes: {
    key: 'productAttributes',
    permissionKey: 'productAttributes',
    title: 'Product Attributes',
    subtitle: 'Define reusable variant dimensions such as size, color, material, or batch.',
    entityName: 'Attribute',
    icon: SlidersHorizontal,
    endpoint: API_ENDPOINTS.productAttributes.list,
    byId: API_ENDPOINTS.productAttributes.byId,
    idFields: ['attributeId'],
    fields: [
      { name: 'name', label: 'Attribute', required: true, minLength: 2 },
    ],
    columns: [
      { key: 'attributeId', label: 'ID', sortable: true },
      { key: 'name', label: 'Attribute', sortable: true },
    ],
  },
  productVariants: {
    key: 'productVariants',
    permissionKey: 'productVariants',
    title: 'Product Variants',
    subtitle: 'Create and maintain sellable product variants with SKU and price deltas.',
    entityName: 'Variant',
    icon: GitBranch,
    endpoint: API_ENDPOINTS.productVariants.list,
    byId: API_ENDPOINTS.productVariants.byId,
    createEndpoint: (payload) => API_ENDPOINTS.productVariants.byProduct(payload.productId),
    omitCreateFields: ['productId'],
    idFields: ['variantId', 'productVariantId'],
    referenceEndpoints: {
      products: `${API_ENDPOINTS.products.list}?page=1&pageSize=500`,
    },
    referenceListKeys: {
      products: 'products',
    },
    fields: [
      {
        name: 'productId',
        label: 'Product *',
        type: 'searchableSelect',
        valueType: 'number',
        required: true,
        min: 1,
        optionsFrom: 'products',
        optionValue: ['productId', 'id'],
        optionLabel: ['name', 'productName', 'title'],
        placeholder: 'Select product',
        searchPlaceholder: 'Search products...',
        createOnly: true,
      },
      { name: 'variantName', label: 'Variant Name', required: true, minLength: 2 },
      { name: 'sku', label: 'SKU', required: true, minLength: 2, apiKey: 'SKU' },
      { name: 'priceDelta', label: 'Price Delta', type: 'currency', defaultValue: '0', createOnly: true },
      { name: 'stockDelta', label: 'Stock Delta', type: 'number', defaultValue: '0', createOnly: true },
      { name: 'price', label: 'Price', type: 'currency', editOnly: true },
      { name: 'costPrice', label: 'Cost Price', type: 'currency', editOnly: true },
    ],
    columns: [
      { key: 'variantId', label: 'Variant ID', sortable: true },
      {
        key: 'productId',
        label: 'Product Name',
        sortable: true,
        render: (row, referenceData) => {
          const productId = row.productId ?? row.product?.id ?? row.product_id;
          const products = referenceData?.products ?? [];
          const product = products.find(p => String(p.id ?? p.productId) === String(productId));
          return product ? product.name : (row.productName || row.product?.name || `Product ${productId}`);
        }
      },
      { key: 'variantName', label: 'Variant', sortable: true },
      { key: 'sku', label: 'SKU', sortable: true },
      { key: 'price', label: 'Price', format: 'currency', sortable: true },
      { key: 'costPrice', label: 'Cost', format: 'currency', sortable: true },
    ],
  },
  variantAttributes: {
    key: 'variantAttributes',
    permissionKey: 'productVariants',
    title: 'Variant Attribute Values',
    subtitle: 'Attach attribute values to variants for detailed variant composition.',
    entityName: 'Variant Attribute',
    icon: SlidersHorizontal,
    endpoint: API_ENDPOINTS.variantAttributes.list,
    byId: API_ENDPOINTS.variantAttributes.byId,
    createQuery: (payload) => ({ variantId: payload.variantId }),
    omitCreateFields: ['variantId'],
    canUpdate: false,
    idFields: ['id'],
    fields: [
      { name: 'variantId', label: 'Variant ID', type: 'number', required: true, min: 1 },
      { name: 'attributeId', label: 'Attribute ID', type: 'number', required: true, min: 1 },
      { name: 'valueId', label: 'Value ID', type: 'number', required: true, min: 1 },
    ],
    columns: [
      { key: 'variantId', label: 'Variant ID', sortable: true },
      { key: 'attributeId', label: 'Attribute ID', sortable: true },
      { key: 'valueId', label: 'Value ID', sortable: true },
    ],
  },
  goodsReceipts: {
    key: 'goodsReceipts',
    permissionKey: 'goodsReceipts',
    title: 'Goods Receipts',
    subtitle: 'Receive purchase order quantities into warehouse stock with audit-ready records.',
    entityName: 'Goods Receipt',
    icon: PackageCheck,
    endpoint: API_ENDPOINTS.goodsReceipts.list,
    byId: API_ENDPOINTS.goodsReceipts.byId,
    canUpdate: false,
    idFields: ['grnId', 'grId', 'receiptId', 'goodsReceiptId'],
    referenceEndpoints: {
      purchaseOrders: API_ENDPOINTS.purchaseOrders.list,
      productVariants: API_ENDPOINTS.productVariants.list,
      warehouses: API_ENDPOINTS.warehouses.list,
    },
    fields: [
      {
        name: 'poId',
        label: 'Purchase Order',
        type: 'select',
        required: true,
        optionsFrom: 'purchaseOrders',
        optionValue: 'poId',
        optionLabel: (item) => `${item.poNumber || `PO-${item.poId}`} - ${item.supplierName || item.supplier || 'Supplier'} - ${item.productName || 'Product'}`,
      },
      { name: 'supplierId', label: 'Supplier ID', type: 'hidden', valueType: 'number', required: true, min: 1 },
      { name: 'supplierName', label: 'Supplier', submit: false, readOnly: true },
      {
        name: 'warehouseId',
        label: 'Warehouse',
        type: 'select',
        valueType: 'number',
        required: true,
        min: 1,
        optionsFrom: 'warehouses',
        optionValue: 'warehouseId',
        optionLabel: 'name',
      },
      { name: 'productId', label: 'Product ID', type: 'hidden', valueType: 'number', required: true, min: 1 },
      { name: 'productName', label: 'Product', submit: false, readOnly: true },
      { name: 'variantId', label: 'Variant ID', type: 'hidden', valueType: 'number', min: 1 },
      { name: 'variantName', label: 'Variant', submit: false, readOnly: true },
      {
        name: 'quantityReceived',
        label: 'Quantity Received',
        type: 'number',
        required: true,
        min: 0.01,
        minMessage: 'Quantity Received must be greater than 0.',
        maxFrom: 'goodsReceiptRemainingQuantity',
        maxMessage: 'Quantity Received cannot exceed remaining PO quantity.',
      },
      { name: 'price', label: 'Unit Price', type: 'currency', required: true, min: 0, readOnly: true },
      { name: 'receiptDate', label: 'Receipt Date', type: 'date', required: true, defaultValue: getToday },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [
      {
        key: 'poNumber',
        label: 'PO Number',
        sortable: true,
        className: 'resource-center__goods-receipts-col-po-number',
        tableWidth: 230,
        style: { width: 230, minWidth: 230 },
        headerStyle: { width: 230, minWidth: 230 },
      },
      { key: 'supplierName', label: 'Supplier Name', sortable: true },
      { key: 'productName', label: 'Product Name', sortable: true },
      { key: 'quantityReceived', label: 'Received', sortable: true },
      { key: 'price', label: 'Price', format: 'currency', sortable: true },
      { key: 'receiptDate', label: 'Date', format: 'date', sortable: true },
    ],
  },
  stock: {
    key: 'stock',
    permissionKey: 'stock',
    title: 'Stock Register',
    subtitle: 'Live stock by product, variant, warehouse, available quantity, and reservations.',
    entityName: 'Stock',
    icon: Boxes,
    endpoint: API_ENDPOINTS.stock.list,
    byId: API_ENDPOINTS.stock.byId,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
    statuslessRowsAreActive: true,
    idFields: ['stockId'],
    fields: [
      ...stockIdentityFields,
      { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: 0 },
      { name: 'reservedQuantity', label: 'Reserved Quantity', type: 'number', defaultValue: '0', min: 0 },
    ],
    columns: [
      ...stockQuantityColumns,
      { key: 'quantity', label: 'On Hand', sortable: true },
      { key: 'availableQuantity', label: 'Available', sortable: true },
    ],
  },
  stockMovements: {
    key: 'stockMovements',
    permissionKey: 'stockMovements',
    title: 'Stock Movements',
    subtitle: 'Track stock ins, outs, sales, receipts, and manual inventory movement history.',
    entityName: 'Stock Movement',
    icon: PackageSearch,
    endpoint: API_ENDPOINTS.stockMovements.list,
    byId: API_ENDPOINTS.stockMovements.byId,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
    statuslessRowsAreActive: true,
    idFields: ['movementId'],
    fields: [
      ...stockIdentityFields,
      {
        name: 'movementType',
        label: 'Movement Type',
        type: 'select',
        required: true,
        defaultValue: 'IN',
        options: [
          { value: 'IN', label: 'Stock In' },
          { value: 'OUT', label: 'Stock Out' },
          { value: 'SALE', label: 'Sale' },
          { value: 'PURCHASE', label: 'Purchase' },
          { value: 'ADJUSTMENT', label: 'Adjustment' },
          { value: 'TRANSFER', label: 'Transfer' },
          { value: 'OPENING', label: 'Opening Stock' },
        ],
      },
      { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: 0.01 },
      { name: 'referenceId', label: 'Reference ID', type: 'number', min: 1 },
      { name: 'referenceType', label: 'Reference Type' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [
      ...stockQuantityColumns,
      { key: 'movementTypeLabel', label: 'Movement Type', format: 'status', sortable: true },
      { key: 'quantity', label: 'Quantity', sortable: true },
      { key: 'referenceDisplay', label: 'Reference', sortable: true },
      { key: 'createdAt', label: 'Created Date', format: 'date', sortable: true },
    ],
  },
  stockLedger: {
    key: 'stockLedger',
    permissionKey: 'stockLedger',
    title: 'Stock Ledger',
    subtitle: 'Audit the opening, change, and closing stock quantities for every transaction.',
    entityName: 'Ledger Entry',
    icon: History,
    endpoint: API_ENDPOINTS.stockLedger.list,
    byId: API_ENDPOINTS.stockLedger.byId,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
    statuslessRowsAreActive: true,
    idFields: ['ledgerId'],
    fields: [
      ...stockIdentityFields,
      { name: 'openingQty', label: 'Opening Qty', type: 'number', required: true, min: 0 },
      { name: 'changeQty', label: 'Change Qty', type: 'number', required: true },
      { name: 'closingQty', label: 'Closing Qty', type: 'number', required: true, min: 0 },
      { name: 'transactionType', label: 'Transaction Type', required: true },
      { name: 'transactionId', label: 'Transaction ID', type: 'number', min: 1 },
    ],
    columns: [
      ...stockQuantityColumns,
      { key: 'openingQty', label: 'Opening', sortable: true },
      { key: 'changeQty', label: 'Change', sortable: true },
      { key: 'closingQty', label: 'Closing', sortable: true },
      { key: 'transactionDisplay', label: 'Transaction', sortable: true },
    ],
  },
  stockAdjustments: {
    key: 'stockAdjustments',
    permissionKey: 'stockAdjustments',
    title: 'Stock Adjustments',
    subtitle: 'Record controlled inventory corrections with reason and warehouse context.',
    entityName: 'Stock Adjustment',
    icon: ClipboardList,
    endpoint: API_ENDPOINTS.stockAdjustments.list,
    byId: API_ENDPOINTS.stockAdjustments.byId,
    idFields: ['adjustmentId'],
    fields: [
      { name: 'warehouseId', label: 'Warehouse ID', type: 'number', required: true, min: 1 },
      {
        name: 'adjustmentType',
        label: 'Adjustment Type',
        type: 'select',
        required: true,
        defaultValue: 'increase',
        options: [
          { value: 'increase', label: 'Increase' },
          { value: 'decrease', label: 'Decrease' },
          { value: 'recount', label: 'Recount' },
        ],
      },
      { name: 'reason', label: 'Reason', type: 'textarea', required: true, minLength: 3 },
    ],
    columns: [
      { key: 'adjustmentId', label: 'Adjustment ID', sortable: true },
      { key: 'warehouseId', label: 'Warehouse ID', sortable: true },
      { key: 'adjustmentType', label: 'Type', format: 'status', sortable: true },
      { key: 'reason', label: 'Reason', sortable: true },
      { key: 'createdAt', label: 'Created', format: 'date', sortable: true },
    ],
  },
  stockAdjustmentItems: {
    key: 'stockAdjustmentItems',
    permissionKey: 'stockAdjustments',
    title: 'Stock Adjustment Items',
    subtitle: 'Maintain item-level quantities attached to adjustment documents.',
    entityName: 'Adjustment Item',
    icon: ClipboardList,
    endpoint: API_ENDPOINTS.stockAdjustmentItems.list,
    byId: API_ENDPOINTS.stockAdjustmentItems.byId,
    idFields: ['adjustmentItemId', 'id'],
    fields: [
      { name: 'adjustmentId', label: 'Adjustment ID', type: 'number', required: true, min: 1 },
      { name: 'productId', label: 'Product ID', type: 'number', required: true, min: 1 },
      { name: 'variantId', label: 'Variant ID', type: 'number', min: 1 },
      { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: 0.01 },
    ],
    columns: [
      { key: 'adjustmentId', label: 'Adjustment ID', sortable: true },
      { key: 'productId', label: 'Product ID', sortable: true },
      { key: 'variantId', label: 'Variant ID', sortable: true },
      { key: 'quantity', label: 'Quantity', sortable: true },
    ],
  },
  stockTransfers: {
    key: 'stockTransfers',
    permissionKey: 'stockTransfers',
    title: 'Stock Transfers',
    subtitle: 'Move inventory between warehouses with status tracking.',
    entityName: 'Stock Transfer',
    icon: Truck,
    endpoint: API_ENDPOINTS.stockTransfers.list,
    byId: API_ENDPOINTS.stockTransfers.byId,
    idFields: ['transferId'],
    referenceEndpoints: {
      warehouses: API_ENDPOINTS.warehouses.list,
    },
    referenceListKeys: {
      warehouses: 'warehouses',
    },
    fields: [
      {
        name: 'fromWarehouseId',
        label: 'From Warehouse *',
        type: 'searchableSelect',
        valueType: 'number',
        required: true,
        min: 1,
        optionsFrom: 'warehouses',
        optionValue: ['warehouseId', 'id'],
        optionLabel: ['name', 'warehouseName', 'title'],
        placeholder: 'Select warehouse',
        searchPlaceholder: 'Search warehouses...',
      },
      {
        name: 'toWarehouseId',
        label: 'To Warehouse *',
        type: 'searchableSelect',
        valueType: 'number',
        required: true,
        min: 1,
        optionsFrom: 'warehouses',
        optionValue: ['warehouseId', 'id'],
        optionLabel: ['name', 'warehouseName', 'title'],
        placeholder: 'Select warehouse',
        searchPlaceholder: 'Search warehouses...',
      },
      { name: 'transferDate', label: 'Transfer Date', type: 'date', required: true, defaultValue: getToday },
      { name: 'status', label: 'Status', type: 'select', options: documentStatusOptions, defaultValue: 'pending' },
    ],
    columns: [
      { key: 'transferId', label: 'Transfer ID', sortable: true },
      {
        key: 'fromWarehouseId',
        label: 'From Warehouse',
        sortable: true,
        render: (row, referenceData) => {
          const id = row.fromWarehouseId ?? row.fromWarehouse?.id ?? row.sourceWarehouseId;
          const warehouses = referenceData?.warehouses ?? [];
          const warehouse = warehouses.find(w => String(w.id ?? w.warehouseId) === String(id));
          return warehouse ? warehouse.name : (row.fromWarehouseName || row.fromWarehouse?.name || `Warehouse ${id}`);
        }
      },
      {
        key: 'toWarehouseId',
        label: 'To Warehouse',
        sortable: true,
        render: (row, referenceData) => {
          const id = row.toWarehouseId ?? row.toWarehouse?.id ?? row.destinationWarehouseId;
          const warehouses = referenceData?.warehouses ?? [];
          const warehouse = warehouses.find(w => String(w.id ?? w.warehouseId) === String(id));
          return warehouse ? warehouse.name : (row.toWarehouseName || row.toWarehouse?.name || `Warehouse ${id}`);
        }
      },
      { key: 'transferDate', label: 'Date', format: 'date', sortable: true },
      { key: 'status', label: 'Status', format: 'status', sortable: true },
    ],
  },
  stockTransferItems: {
    key: 'stockTransferItems',
    permissionKey: 'stockTransfers',
    title: 'Stock Transfer Items',
    subtitle: 'Maintain product quantities attached to transfer documents.',
    entityName: 'Transfer Item',
    icon: Truck,
    endpoint: API_ENDPOINTS.stockTransferItems.list,
    byId: API_ENDPOINTS.stockTransferItems.byId,
    idFields: ['transferItemId', 'id'],
    referenceEndpoints: {
      products: API_ENDPOINTS.products.list,
    },
    referenceListKeys: {
      products: 'products',
    },
    fields: [
      { name: 'transferId', label: 'Transfer ID', type: 'number', required: true, min: 1 },
      { name: 'productId', label: 'Product ID', type: 'number', required: true, min: 1 },
      { name: 'variantId', label: 'Variant ID', type: 'number', min: 1 },
      { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: 0.01 },
    ],
    columns: [
      {
        key: 'transferId',
        label: 'Transfer ID Name',
        sortable: true,
        render: (row) => formatIdName(row, 'transferId', ['transferName', 'stockTransferName', 'transferNumber'], 'Transfer'),
      },
      {
        key: 'productId',
        label: 'Product Name',
        sortable: true,
        render: (row, referenceData) => {
          const productId = row.productId
          const products = referenceData?.products ?? []
          const product = products.find(p => String(p.id ?? p.productId) === String(productId))
          return product ? product.name : (row.productName ?? `Product ${productId}`)
        },
      },
      { key: 'variantId', label: 'Variant ID', sortable: true },
      { key: 'quantity', label: 'Quantity', sortable: true },
    ],
  },
  stockAudits: {
    key: 'stockAudits',
    permissionKey: 'inventoryAudit',
    title: 'Stock Audits',
    subtitle: 'Plan and approve warehouse stock audits with accountable ownership.',
    entityName: 'Stock Audit',
    icon: FileClock,
    endpoint: API_ENDPOINTS.stockAudits.list,
    byId: API_ENDPOINTS.stockAudits.byId,
    forceDelete: true,
    idFields: ['auditId'],
    referenceEndpoints: {
      warehouses: API_ENDPOINTS.warehouses.list,
    },
    referenceListKeys: {
      warehouses: 'warehouses',
    },
    fields: [
      {
        name: 'warehouseId',
        label: 'Warehouse Name *',
        type: 'searchableSelect',
        valueType: 'number',
        required: true,
        min: 1,
        optionsFrom: 'warehouses',
        optionValue: ['warehouseId', 'id'],
        optionLabel: ['name', 'warehouseName', 'title'],
        placeholder: 'Select warehouse',
        searchPlaceholder: 'Search warehouses...',
      },
      { name: 'auditDate', label: 'Audit Date', type: 'date', required: true, defaultValue: getToday },
      {
        name: 'auditType',
        label: 'Audit Type',
        type: 'select',
        defaultValue: 'cycle',
        options: [
          { value: 'cycle', label: 'Cycle Count' },
          { value: 'full', label: 'Full Audit' },
          { value: 'spot', label: 'Spot Check' },
        ],
      },
      { name: 'status', label: 'Status', type: 'select', options: documentStatusOptions, defaultValue: 'draft' },
      { name: 'createdBy', label: 'Created By User ID', type: 'number', min: 1 },
      { name: 'approvedBy', label: 'Approved By User ID', type: 'number', min: 1 },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [
      { key: 'auditId', label: 'Audit ID', sortable: true },
      {
        key: 'warehouseId',
        label: 'Warehouse Name',
        sortable: true,
        render: (row, referenceData) => {
          const id = row.warehouseId ?? row.warehouse?.id;
          const warehouses = referenceData?.warehouses ?? [];
          const warehouse = warehouses.find(w => String(w.id ?? w.warehouseId) === String(id));
          return warehouse ? warehouse.name : (row.warehouseName || row.warehouse?.name || `Warehouse ${id}`);
        }
      },
      { key: 'auditDate', label: 'Audit Date', format: 'date', sortable: true },
      { key: 'auditType', label: 'Type', sortable: true },
      { key: 'status', label: 'Status', format: 'status', sortable: true },
    ],
  },
  stockAuditItems: {
    key: 'stockAuditItems',
    permissionKey: 'inventoryAudit',
    title: 'Stock Audit Items',
    subtitle: 'Compare system quantity against physical quantity for audited products.',
    entityName: 'Audit Item',
    icon: FileClock,
    endpoint: API_ENDPOINTS.stockAuditItems.list,
    byId: API_ENDPOINTS.stockAuditItems.byId,
    forceDelete: true,
    idFields: ['auditItemId', 'id'],
    fields: [
      { name: 'auditId', label: 'Audit ID', type: 'number', min: 1 },
      { name: 'productId', label: 'Product ID', type: 'number', min: 1 },
      { name: 'variantId', label: 'Variant ID', type: 'number', min: 1 },
      { name: 'binId', label: 'Bin ID', type: 'number', min: 1 },
      { name: 'systemQuantity', label: 'System Quantity', type: 'number', min: 0 },
      { name: 'physicalQuantity', label: 'Physical Quantity', type: 'number', min: 0 },
    ],
    columns: [
      { key: 'auditId', label: 'Audit ID', sortable: true },
      { key: 'productId', label: 'Product ID', sortable: true },
      { key: 'systemQuantity', label: 'System', sortable: true },
      { key: 'physicalQuantity', label: 'Physical', sortable: true },
    ],
  },
  invoices: {
    key: 'invoices',
    permissionKey: 'accounting',
    title: 'Invoices',
    subtitle: 'Create invoices, download PDFs, send email copies, and track balances from the live API.',
    entityName: 'Invoice',
    icon: ReceiptText,
    endpoint: API_ENDPOINTS.invoices.list,
    byId: API_ENDPOINTS.invoices.byId,
    canUpdate: false,
    idFields: ['invoiceId'],
    fields: [
      { name: 'soId', label: 'Sales Order ID', type: 'number', min: 1 },
      { name: 'customerId', label: 'Customer ID', type: 'number', required: true, min: 1 },
      { name: 'invoiceDate', label: 'Invoice Date', type: 'date', required: true, defaultValue: getToday },
      { name: 'dueDate', label: 'Due Date', type: 'date', defaultValue: getToday },
      { name: 'paidAmount', label: 'Paid Amount', type: 'currency', defaultValue: '0', min: 0 },
      { name: 'items', label: 'Invoice Items', type: 'lineItems', required: true },
    ],
    columns: [
      { key: 'invoiceNumber', label: 'Invoice', sortable: true },
      { key: 'customerName', label: 'Customer', sortable: true },
      { key: 'invoiceDate', label: 'Invoice Date', format: 'date', sortable: true },
      { key: 'dueDate', label: 'Due Date', format: 'date', sortable: true },
      { key: 'totalAmount', label: 'Total', format: 'currency', sortable: true },
      { key: 'paidAmount', label: 'Paid', format: 'currency', sortable: true },
      { key: 'balanceAmount', label: 'Balance', format: 'currency', sortable: true },
      { key: 'status', label: 'Status', format: 'status', sortable: true },
    ],
    rowActions: [
      {
        key: 'pdf',
        label: 'PDF',
        type: 'download',
        endpoint: (row, id) => API_ENDPOINTS.invoices.pdf(id),
        filename: (row, id) => `${row.invoiceNumber || `invoice-${id}`}.pdf`,
      },
      {
        key: 'email',
        label: 'Email',
        type: 'post',
        endpoint: (row, id) => API_ENDPOINTS.invoices.sendEmail(id),
        successMessage: 'Invoice email sent successfully.',
      },
    ],
  },
  notifications: {
    key: 'notifications',
    permissionKey: 'notifications',
    title: 'Notifications',
    subtitle: 'Manage live operational alerts, unread status, and notification cleanup.',
    entityName: 'Notification',
    icon: Bell,
    endpoint: API_ENDPOINTS.notifications.list,
    byId: API_ENDPOINTS.notifications.byId,
    canUpdate: false,
    idFields: ['notificationId'],
    metricEndpoint: API_ENDPOINTS.notifications.unreadCount,
    fields: [
      { name: 'title', label: 'Title', required: true, minLength: 2 },
      { name: 'message', label: 'Message', type: 'textarea', required: true, minLength: 3 },
      { name: 'type', label: 'Type', type: 'select', options: notificationTypes, defaultValue: 'info' },
      { name: 'isRead', label: 'Read', type: 'checkbox', defaultValue: false },
    ],
    columns: [
      { key: 'title', label: 'Title', sortable: true },
      { key: 'type', label: 'Type', format: 'status', sortable: true },
      { key: 'message', label: 'Message', sortable: true },
      { key: 'isRead', label: 'Read', format: 'boolean', sortable: true },
      { key: 'createdAt', label: 'Created', format: 'date', sortable: true },
    ],
    rowActions: [
      {
        key: 'read',
        label: 'Mark Read',
        type: 'put',
        endpoint: (row, id) => API_ENDPOINTS.notifications.read(id),
        shouldShow: (row) => !row.isRead,
        successMessage: 'Notification marked as read.',
      },
    ],
  },
  auditLogs: {
    key: 'auditLogs',
    permissionKey: 'auditLogs',
    title: 'Activity Feed',
    subtitle: 'Review the latest ERP activity across products, customers, suppliers, invoices, payments and inventory.',
    entityName: 'Activity',
    icon: History,
    endpoint: API_ENDPOINTS.auditLogs.list,
    defaultQuery: { pageSize: 50 },
    idFields: ['auditLogId', 'auditId', 'id'],
    canCreate: false,
    canUpdate: false,
    canDelete: false,
    fields: [],
    columns: [
      { key: 'action', label: 'Action', sortable: true },
      { key: 'module', label: 'Module', sortable: true },
      { key: 'tableName', label: 'Table', sortable: true },
      { key: 'recordId', label: 'Record ID', sortable: true },
      { key: 'userId', label: 'User ID', sortable: true },
      { key: 'description', label: 'Description', sortable: true },
      { key: 'createdAt', label: 'Created', format: 'date', sortable: true },
    ],
  },
  users: {
    key: 'users',
    permissionKey: 'users',
    title: 'Users',
    subtitle: 'Manage backend users and account activation state.',
    entityName: 'Staff',
    icon: Users,
    endpoint: API_ENDPOINTS.users.list,
    byId: API_ENDPOINTS.users.byId,
    idFields: ['id'],
    updateMethod: 'PATCH',
    referenceEndpoints: {
      roles: API_ENDPOINTS.roles.list,
    },
    referenceListKeys: {
      roles: 'items',
    },
    fields: [
      { name: 'name', label: 'Name', required: true, minLength: 2 },
      { name: 'email', label: 'Mail', type: 'email', required: true },
      { name: 'phoneNumber', label: 'Phone No', required: true, minLength: 10, maxLength: 15 },
      { name: 'passwordHash', label: 'Password', type: 'password', requiredOnCreate: true },
      { name: 'confirmPassword', label: 'Confirm Password', type: 'password', requiredOnCreate: true, submit: false },
      {
        name: 'role',
        label: 'Role',
        type: 'select',
        required: true,
        optionsFrom: 'roles',
        optionValue: 'roleName',
        optionLabel: 'roleName',
      },
      {
        name: 'isActive',
        label: 'Status',
        type: 'select',
        valueType: 'boolean',
        required: true,
        defaultValue: 'true',
        options: [
          { value: 'true', label: 'Active' },
          { value: 'false', label: 'Inactive' },
        ],
      },
    ],
    columns: [
      { key: 'name', label: 'Name', sortable: true },
      { key: 'email', label: 'Email', sortable: true },
      { key: 'phoneNumber', label: 'Phone No', sortable: true },
      { key: 'role', label: 'Role', format: 'status', sortable: true },
      { key: 'isActive', label: 'Active', format: 'boolean', sortable: true },
    ],
  },
  roles: {
    key: 'roles',
    permissionKey: 'roles',
    title: 'Roles',
    subtitle: 'Maintain backend role records used by users and authorization workflows.',
    entityName: 'Role',
    icon: ShieldCheck,
    endpoint: API_ENDPOINTS.roles.list,
    byId: API_ENDPOINTS.roles.byId,
    idFields: ['roleId'],
    fields: [
      { name: 'roleName', label: 'Role Name', required: true, minLength: 2 },
      { name: 'description', label: 'Description', type: 'textarea' },
    ],
    columns: [
      { key: 'roleName', label: 'Role', sortable: true },
      { key: 'description', label: 'Description', sortable: true },
      { key: 'createdAt', label: 'Created', format: 'date', sortable: true },
    ],
  },
  systemSettings: {
    key: 'systemSettings',
    permissionKey: 'systemSettings',
    title: 'System Settings',
    subtitle: 'Maintain company, tax, currency, timezone, and invoice numbering preferences.',
    entityName: 'System Settings',
    icon: Settings,
    endpoint: API_ENDPOINTS.systemSettings.list,
    byId: API_ENDPOINTS.systemSettings.byId,
    idFields: ['settingId'],
    canCreate: false,
    canDelete: false,
    fields: [
      { name: 'companyName', label: 'Company Name', required: true },
      { name: 'companyEmail', label: 'Company Email', type: 'email' },
      { name: 'companyPhone', label: 'Company Phone' },
      { name: 'companyAddress', label: 'Company Address', type: 'textarea' },
      { name: 'gstNumber', label: 'GST Number' },
      { name: 'currency', label: 'Currency', defaultValue: 'INR' },
      { name: 'timezone', label: 'Timezone', defaultValue: 'Asia/Kolkata' },
      { name: 'invoicePrefix', label: 'Invoice Prefix', defaultValue: 'INV' },
    ],
    columns: [
      { key: 'companyName', label: 'Company', sortable: true },
      { key: 'companyEmail', label: 'Email', sortable: true },
      { key: 'companyPhone', label: 'Phone', sortable: true },
      { key: 'currency', label: 'Currency', sortable: true },
      { key: 'timezone', label: 'Timezone', sortable: true },
      { key: 'invoicePrefix', label: 'Invoice Prefix', sortable: true },
    ],
  },
}

export const RESOURCE_HUBS = {
  catalogExtensions: ['subCategories', 'productAttributes', 'productVariants', 'variantAttributes'],
  stockOperations: [
    'stock',
    'stockMovements',
    'stockLedger',
    'stockAdjustments',
    'stockAdjustmentItems',
    'stockTransfers',
    'stockTransferItems',
    'stockAudits',
    'stockAuditItems',
  ],
  receiving: ['goodsReceipts'],
  accounting: ['invoices'],
  administration: ['users', 'roles', 'auditLogs', 'systemSettings'],
}

export const READ_ONLY_COLUMNS = readOnlyTimestamps
