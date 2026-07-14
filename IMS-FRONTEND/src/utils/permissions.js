import {
  BarChart3,
  Bell,
  Boxes,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileText,
  GitBranch,
  History,
  LayoutDashboard,
  Layers3,
  Package,
  PackageCheck,
  ReceiptText,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  SlidersHorizontal,
  ShoppingCart,
  Settings,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react'
import defaultRoles from '../data/roles.json'

export const PERMISSION_OPTIONS = [
  { key: 'dashboard', label: 'Dashboard', actions: ['view'], icon: LayoutDashboard },
  {
    key: 'products',
    label: 'Products',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Package,
  },
  {
    key: 'categories',
    label: 'Categories',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Boxes,
  },
  {
    key: 'subCategories',
    label: 'SubCategories',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Layers3,
  },
  {
    key: 'brands',
    label: 'Brands',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Package,
  },
  {
    key: 'units',
    label: 'Units',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: ClipboardList,
  },
  {
    key: 'productAttributes',
    label: 'Attributes',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: SlidersHorizontal,
  },
  {
    key: 'productVariants',
    label: 'Product Variants',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: GitBranch,
  },
  { key: 'stock', label: 'Stock', actions: ['view', 'create', 'edit', 'delete'], icon: Boxes },
  {
    key: 'stockMovements',
    label: 'Stock Movements',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Package,
  },
  {
    key: 'stockLedger',
    label: 'Stock Ledger',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: History,
  },
  {
    key: 'stockAdjustments',
    label: 'Stock Adjustments',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: ClipboardList,
  },
  {
    key: 'stockTransfers',
    label: 'Stock Transfers',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Truck,
  },
  {
    key: 'goodsReceipts',
    label: 'Goods Receipts',
    actions: ['view', 'create', 'delete'],
    icon: PackageCheck,
  },
  {
    key: 'purchaseIndents',
    label: 'Purchase Indent',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: FileText,
  },
  {
    key: 'purchases',
    label: 'Purchases',
    actions: ['view', 'create', 'delete'],
    icon: ReceiptText,
  },
  {
    key: 'sales',
    label: 'Sales',
    actions: ['view', 'create', 'delete'],
    icon: ShoppingCart,
  },
  {
    key: 'inventoryAudit',
    label: 'Inventory Audit',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: ClipboardList,
  },
  {
    key: 'barcode',
    label: 'Barcode / QR',
    actions: ['view', 'create'],
    icon: ScanLine,
  },
  {
    key: 'suppliers',
    label: 'Suppliers',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Truck,
  },
  {
    key: 'customers',
    label: 'Customers',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Users,
  },
  {
    key: 'customerPayments',
    label: 'Customer Payments',
    actions: ['view', 'create', 'delete'],
    icon: CreditCard,
  },
  {
    key: 'supplierPayments',
    label: 'Supplier Payments',
    actions: ['view', 'create', 'delete'],
    icon: CreditCard,
  },
  {
    key: 'warehouses',
    label: 'Warehouses',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Warehouse,
  },
  { key: 'reports', label: 'Reports', actions: ['view'], icon: BarChart3 },
  {
    key: 'notifications',
    label: 'Notifications',
    actions: ['view', 'create'],
    icon: Bell,
  },
  {
    key: 'accounting',
    label: 'Accounting',
    actions: ['view', 'create'],
    icon: FileText,
  },
  {
    key: 'returns',
    label: 'Returns & Exchanges',
    actions: ['view', 'create', 'approve', 'reject', 'process', 'refund', 'delete'],
    icon: RotateCcw,
  },
  {
    key: 'users',
    label: 'Users',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: Users,
  },
  {
    key: 'roles',
    label: 'Roles',
    actions: ['view', 'create', 'edit', 'delete'],
    icon: ShieldCheck,
  },
  {
    key: 'auditLogs',
    label: 'Audit Logs',
    actions: ['view'],
    icon: History,
  },
  {
    key: 'systemSettings',
    label: 'System Settings',
    actions: ['view', 'edit'],
    icon: Settings,
  },
]

export const NAV_ITEMS = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    category: 'dashboard',
  },
  {
    key: 'categories',
    label: 'Categories',
    path: '/inventory/categories',
    icon: Boxes,
    category: 'masters',
  },
  {
    key: 'subCategories',
    label: 'SubCategories',
    path: '/inventory/subcategories',
    icon: Layers3,
    category: 'masters',
  },
  {
    key: 'brands',
    label: 'Brands',
    path: '/inventory/brands',
    icon: Package,
    category: 'masters',
  },
  {
    key: 'products',
    label: 'Products',
    path: '/inventory/products',
    icon: Package,
    category: 'masters',
  },
  {
    key: 'productAttributes',
    label: 'Attributes',
    path: '/inventory/attributes',
    icon: SlidersHorizontal,
    category: 'masters',
  },
  {
    key: 'productVariants',
    label: 'Product Variants',
    path: '/inventory/product-variants',
    icon: GitBranch,
    category: 'masters',
  },
  {
    key: 'units',
    label: 'Units',
    path: '/inventory/units',
    icon: ClipboardList,
    category: 'masters',
  },
  {
    key: 'suppliers',
    label: 'Suppliers',
    path: '/people/suppliers',
    icon: Truck,
    category: 'masters',
  },
  {
    key: 'customers',
    label: 'Customers',
    path: '/people/customers',
    icon: Users,
    category: 'masters',
  },
  {
    key: 'purchaseIndents',
    label: 'Purchase Indent',
    path: '/inventory/purchase-indents',
    icon: FileText,
    category: 'inventory',
  },
  {
    key: 'purchases',
    label: 'Purchase Order',
    path: '/inventory/purchases',
    icon: ReceiptText,
    category: 'inventory',
  },
  {
    key: 'goodsReceipts',
    label: 'Goods Receipt',
    path: '/inventory/goods-receipts',
    icon: PackageCheck,
    category: 'inventory',
  },
  {
    key: 'stock',
    label: 'Stock',
    path: '/inventory/stock',
    icon: Boxes,
    category: 'inventory',
    children: [
      { key: 'stock', label: 'Stock Register', path: '/inventory/stock?tab=stock' },
      { key: 'stockMovements', label: 'Stock Movements', path: '/inventory/stock?tab=stockMovements' },
      { key: 'stockLedger', label: 'Stock Ledger', path: '/inventory/stock?tab=stockLedger' },
      { key: 'stockAdjustments', label: 'Stock Adjustments', path: '/inventory/stock?tab=stockAdjustments' },
      { key: 'stockAdjustmentItems', label: 'Stock Adjustment Items', path: '/inventory/stock?tab=stockAdjustmentItems' },
      { key: 'stockTransfers', label: 'Stock Transfers', path: '/inventory/stock?tab=stockTransfers' },
      { key: 'stockTransferItems', label: 'Stock Transfer Items', path: '/inventory/stock?tab=stockTransferItems' },
      { key: 'stockAudits', label: 'Stock Audits', path: '/inventory/stock?tab=stockAudits' },
      { key: 'stockAuditItems', label: 'Stock Audit Items', path: '/inventory/stock?tab=stockAuditItems' },
    ],
  },
  {
    key: 'sales',
    label: 'Sales',
    path: '/inventory/sales',
    icon: ShoppingCart,
    category: 'inventory',
  },
  {
    key: 'inventoryAudit',
    label: 'Inventory Audit',
    path: '/inventory/audit',
    icon: ClipboardList,
    category: 'inventory',
  },
  {
    key: 'barcode',
    label: 'Barcode',
    path: '/inventory/barcode',
    icon: ScanLine,
    category: 'inventory',
  },
  {
    key: 'customerPayments',
    label: 'Customer Payments',
    path: '/people/customer-payments',
    icon: CreditCard,
    category: 'billing',
  },
  {
    key: 'supplierPayments',
    label: 'Supplier Payments',
    path: '/people/supplier-payments',
    icon: CreditCard,
    category: 'billing',
  },
  {
    key: 'warehouses',
    label: 'Warehouses',
    path: '/management/warehouses',
    aliases: ['/warehouses'],
    icon: Warehouse,
    category: 'management',
  },
  {
    key: 'reports',
    label: 'Reports',
    path: '/management/reports',
    aliases: ['/reports'],
    icon: BarChart3,
    category: 'management',
  },
  {
    key: 'notifications',
    label: 'Notifications',
    path: '/management/notifications',
    aliases: ['/notifications'],
    icon: Bell,
    category: 'management',
  },
  {
    key: 'accounting',
    label: 'Accounting',
    path: '/management/accounting',
    aliases: ['/accounting'],
    icon: FileText,
    category: 'management',
  },
  {
    key: 'returns',
    label: 'Returns',
    path: '/extra/returns/returns',
    aliases: ['/returns'],
    icon: RotateCcw,
    category: 'returns',
  },
  {
    key: 'returns',
    label: 'Create Return',
    path: '/extra/returns/create',
    icon: FileText,
    category: 'returns',
  },
  {
    key: 'returns',
    label: 'Exchanges',
    path: '/extra/returns/exchanges',
    icon: GitBranch,
    category: 'returns',
  },
  {
    key: 'returns',
    label: 'Damage',
    path: '/extra/returns/damage',
    icon: Package,
    category: 'returns',
  },
  {
    key: 'returns',
    label: 'Damage Inventory',
    path: '/extra/returns/damage-inventory',
    icon: Warehouse,
    category: 'returns',
  },
  {
    key: 'returns',
    label: 'Inspection',
    path: '/extra/returns/inspection',
    icon: ClipboardCheck,
    category: 'returns',
  },
  {
    key: 'returns',
    label: 'Credit Notes',
    path: '/extra/returns/credit-notes',
    icon: ShieldCheck,
    category: 'returns',
  },
  {
    key: 'returns',
    label: 'Refunds',
    path: '/extra/returns/refunds',
    icon: CreditCard,
    category: 'returns',
  },
  {
    key: 'returns',
    label: 'Reports',
    path: '/extra/returns/reports',
    icon: BarChart3,
    category: 'returns',
  },
  {
    key: 'returns',
    label: 'Portal Plan',
    path: '/extra/returns/portal-plan',
    icon: Users,
    category: 'returns',
  },
  {
    key: 'users',
    label: 'Users',
    path: '/administration/users',
    aliases: ['/users'],
    icon: Users,
    category: 'admin',
  },
  {
    key: 'roles',
    label: 'Roles',
    path: '/administration/roles',
    aliases: ['/roles'],
    icon: ShieldCheck,
    category: 'admin',
  },
  {
    key: 'auditLogs',
    label: 'Audit Logs',
    path: '/administration/audit-logs',
    aliases: ['/audit-logs'],
    icon: History,
    category: 'admin',
  },
  {
    key: 'systemSettings',
    label: 'System Settings',
    path: '/administration/system-settings',
    aliases: ['/system-settings'],
    icon: Settings,
    category: 'admin',
  },
]

function getNavPaths(item) {
  return [item.path, ...(item.aliases ?? [])]
}

export function isNavItemMatch(item, pathname = '') {
  return getNavPaths(item).some((path) =>
    pathname === path || pathname.startsWith(`${path}/`),
  )
}

function mergeDefaultRole(roleObject) {
  const defaultRole = defaultRoles.find((item) => item.name === roleObject?.name)


  if (!defaultRole) {
    return roleObject
  }

  const mergedPermissions = { ...defaultRole.permissions }
  if (roleObject.permissions) {
    Object.keys(roleObject.permissions).forEach((key) => {
      mergedPermissions[key] = roleObject.permissions[key]
    })
  }

  return {
    ...defaultRole,
    ...roleObject,
    permissions: mergedPermissions,
  }
}

function resolveRole(role, roleList = defaultRoles) {
  if (!role) return null

  if (typeof role === 'object' && role.permissions) {
    return mergeDefaultRole(role)
  }

  const normalizedRole = String(role).toLowerCase()
  const matchedRole = roleList.find((item) => item.name.toLowerCase() === normalizedRole) ?? null

  return matchedRole ? mergeDefaultRole(matchedRole) : null
}

export function normalizePermissions(permissions = {}) {
  return PERMISSION_OPTIONS.reduce((result, moduleItem) => {
    result[moduleItem.key] = moduleItem.actions.filter((action) =>
      permissions[moduleItem.key]?.includes(action),
    )
    return result
  }, {})
}

export function canAccess(moduleKey, action, role, roleList = defaultRoles) {
  if (moduleKey === 'purchaseIndents') return true
  const roleObject = resolveRole(role, roleList)
  if (!roleObject) return false

  return roleObject.permissions?.[moduleKey]?.includes(action) ?? false
}

export function getDefaultPath(role, roleList = defaultRoles) {
  const allowedItem = NAV_ITEMS.find((item) =>
    canAccess(item.key, 'view', role, roleList),
  )

  return allowedItem?.path ?? '/login'
}

export function getPageTitle(pathname) {
  const matchedItem = NAV_ITEMS.find((item) =>
    isNavItemMatch(item, pathname),
  )
  return matchedItem?.label ?? 'Workspace'
}

export function getNavItem(pathname) {
  return NAV_ITEMS.find((item) =>
    isNavItemMatch(item, pathname),
  ) ?? null
}
