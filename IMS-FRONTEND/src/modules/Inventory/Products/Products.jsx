// Products.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Archive, RotateCcw, Trash2 } from 'lucide-react'
import { useAuth } from '../../../hooks/useAuth'
import FormModal from '../../../layouts/FormModal'
import { showToast } from '../../../components/common/toast'
import ProductIdentity from '../../../components/ProductIdentity'
import { apiRequest, getResponseData, getResponseList } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import {
  createFullProduct,
  deleteProduct,
  getProductCatalog,
  normalizeProduct,
  patchProduct,
  uploadProductImage,
} from '../../../api/productApi'
import {
  createVariant,
  deleteVariant,
  getVariantsByProduct,
  updateVariant,
} from '../../../api/productVariantsApi'
import ProductsTable from './components/ProductsTable'
import ProductForm from './components/ProductForm'
import { StatusBadge } from '../../../components/erp'
import { formatCurrency } from '../../../utils/helpers'
import './Products.css'

const PRODUCT_CATALOG_UPDATED_EVENT = 'ims:product-catalog-updated'

const PRODUCT_STATUS_FILTER_OPTIONS = [
  { value: 'Active', label: 'Active' },
  { value: 'Low Stock', label: 'Low Stock' },
  { value: 'Out Of Stock', label: 'Out Of Stock' },
  { value: 'Archived', label: 'Archived' },
]

function getEntityId(entity) {
  return entity?.id ?? entity?._id ?? entity?.productId ?? entity?.variantId ?? ''
}

function toNullableId(value) {
  if (value === '' || value === null || value === undefined) {
    return null
  }

  const numberValue = Number(value)
  return Number.isInteger(numberValue) && numberValue > 0 ? numberValue : null
}

function toSafeNumber(value, fallback = 0) {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : fallback
}

const editableProductFields = new Set([
  'name',
  'sku',
  'barcode',
  'categoryId',
  'subCategoryId',
  'brandId',
  'unitId',
  'price',
  'costPrice',
  'reorderLevel',
  'supplierId',
  'warehouseId',
  'status',
  'description',
  'image',
])

function toOptionalNumber(value) {
  if (value === '' || value === null || value === undefined) {
    return null
  }

  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : null
}

function prepareProductPayload(values) {
  let variants = Array.isArray(values?.variants) ? values.variants : []

  if (variants.length === 0) {
    variants = [
      {
        variantName: 'Default',
        sku: values.sku || '',
        priceDelta: 0,
        attributes: [],
      },
    ]
  }

  return {
    name: values.name || '',
    sku: values.sku || '',
    barcode: values.barcode || '',

    categoryId: toNullableId(values.categoryId),
    subCategoryId: toNullableId(values.subCategoryId),
    brandId: toNullableId(values.brandId),
    unitId: toNullableId(values.unitId),

    price: toSafeNumber(values.price),
    costPrice: toSafeNumber(values.costPrice),
    reorderLevel: toSafeNumber(values.reorderLevel),

    supplierId: toNullableId(values.supplierId),
    warehouseId: toNullableId(values.warehouseId),

    status: values.status || '',
    description: values.description || '',
    imageUrl: values.imageFile ? '' : values.image || '',
    image: values.imageFile ? '' : values.image || '',

    variants: variants.map((variant, index) => ({
      variantName: variant.variantName || `Variant-${index + 1}`,
      sku: variant.sku || values.sku || '',
      priceDelta: toSafeNumber(variant.priceDelta, 0),

      attributes: (Array.isArray(variant.attributes) ? variant.attributes : [])
        .map((attribute) => ({
          attributeId: toNullableId(attribute.attributeId),
          valueId: toNullableId(attribute.valueId),
        }))
        .filter((attribute) => attribute.attributeId && attribute.valueId),
    })),
  }
}

function prepareProductPatchPayload(values, changedFields = []) {
  return changedFields.reduce((payload, field) => {
    if (!editableProductFields.has(field)) {
      return payload
    }

    if (['categoryId', 'subCategoryId', 'brandId', 'unitId', 'supplierId', 'warehouseId'].includes(field)) {
      return {
        ...payload,
        [field]: toNullableId(values[field]),
      }
    }

    if (['price', 'costPrice', 'reorderLevel'].includes(field)) {
      return {
        ...payload,
        [field]: toOptionalNumber(values[field]),
      }
    }

    return {
      ...payload,
      [field]: values[field] ?? '',
    }
  }, {})
}

function getProductDeleteBlocker(_product) {
  return ''
}

function getProductDeleteError(error) {
  const message = error instanceof Error ? error.message : String(error ?? '')

  if (/stock|transaction|conflict|foreign key|constraint/i.test(message)) {
    return 'Product cannot be deleted because stock history, purchases, or inventory transactions exist.'
  }

  return message || 'Delete failed'
}

function uniqueValues(values) {
  return [...new Set(values.filter((value) => value !== undefined && value !== null && value !== '').map(String))]
}

function normalizeFilterValue(value) {
  return String(value ?? '').trim()
}

function getProductStock(product) {
  return toSafeNumber(product?.stock ?? product?.currentStock ?? product?.availableQty)
}

function getProductCost(product) {
  return toSafeNumber(product?.costPrice ?? product?.cost ?? product?.price)
}

function getProductDisplayStatus(product) {
  if (isProductArchived(product)) {
    return 'Archived'
  }

  const rawStatus = String(product?.status ?? '').trim()

  if (/inactive|archived/i.test(rawStatus)) {
    return 'Inactive'
  }

  if (getProductStock(product) <= 0) {
    return 'Out Of Stock'
  }

  if (/low/i.test(rawStatus) || getProductStock(product) <= toSafeNumber(product?.reorderLevel)) {
    return 'Low Stock'
  }

  return rawStatus || 'Active'
}

function isProductArchived(product) {
  return Boolean(product?.isArchived ?? product?.IsArchived ?? product?.is_archived)
}

function getOptionList(records, key) {
  return uniqueValues(records.map((record) => normalizeFilterValue(record?.[key])))
    .sort((first, second) => first.localeCompare(second))
    .map((value) => ({ value, label: value }))
}

function formatCompactCount(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value) || 0)
}

function formatCompactInventoryValue(value) {
  const amount = Number(value) || 0
  const absoluteAmount = Math.abs(amount)

  if (absoluteAmount >= 10000000) {
    const croreValue = amount / 10000000
    return `₹${croreValue.toLocaleString('en-IN', {
      minimumFractionDigits: croreValue >= 10 ? 0 : 1,
      maximumFractionDigits: 1,
    })} Cr`
  }

  if (absoluteAmount >= 100000) {
    const lakhValue = amount / 100000
    return `₹${lakhValue.toLocaleString('en-IN', {
      minimumFractionDigits: lakhValue >= 10 ? 0 : 1,
      maximumFractionDigits: 1,
    })} L`
  }

  return formatCurrency(amount)
}

function readId(item, keys) {
  for (const key of keys) {
    const value = item?.[key]
    if (value !== undefined && value !== null && value !== '') {
      return String(value)
    }
  }

  return ''
}

async function listEndpoint(endpoint) {
  const response = await apiRequest(endpoint, { query: { page: 1, pageSize: 1000 } })

  if (!response.success) {
    throw new Error(response.error || 'Unable to load dependency records.')
  }

  return getResponseList(response)
}

async function deleteEndpoint(endpoint, label) {
  const response = await apiRequest(endpoint, { method: 'DELETE' })

  if (!response.success && response.status !== 404) {
    throw new Error(response.error || `${label} could not be deleted.`)
  }

  return response
}

async function deleteMany(records, idKeys, byId, label) {
  let deleted = 0

  for (const id of uniqueValues(records.map((record) => readId(record, idKeys)))) {
    await deleteEndpoint(byId(id), label)
    deleted += 1
  }

  return deleted
}

async function cleanupProductInventoryDependencies(productId) {
  const [
    stockAuditItems,
    stockAudits,
    stockMovements,
    stockLedger,
    stockRows,
    goodsReceipts,
    purchaseOrders,
  ] = await Promise.all([
    listEndpoint(API_ENDPOINTS.stockAuditItems.list),
    listEndpoint(API_ENDPOINTS.stockAudits.list),
    listEndpoint(API_ENDPOINTS.stockMovements.list),
    listEndpoint(API_ENDPOINTS.stockLedger.list),
    listEndpoint(API_ENDPOINTS.stock.list),
    listEndpoint(API_ENDPOINTS.goodsReceipts.list),
    listEndpoint(API_ENDPOINTS.purchaseOrders.list),
  ])

  const productKey = String(productId)
  const productAuditItems = stockAuditItems.filter((item) =>
    String(item.productId ?? item.ProductId ?? '') === productKey,
  )
  const affectedAuditIds = uniqueValues(productAuditItems.map((item) => item.auditId ?? item.AuditId))
  const auditIdsSafeToDelete = affectedAuditIds.filter((auditId) =>
    stockAuditItems.every((item) =>
      String(item.auditId ?? item.AuditId ?? '') !== auditId ||
      String(item.productId ?? item.ProductId ?? '') === productKey,
    ),
  )
  const productMovements = stockMovements.filter((item) =>
    String(item.productId ?? item.ProductId ?? '') === productKey,
  )
  const productLedger = stockLedger.filter((item) =>
    String(item.productId ?? item.ProductId ?? '') === productKey,
  )
  const productStock = stockRows.filter((item) =>
    String(item.productId ?? item.ProductId ?? '') === productKey,
  )
  const productReceipts = goodsReceipts.filter((item) =>
    String(item.productId ?? item.ProductId ?? '') === productKey,
  )
  const receiptPoIds = uniqueValues(productReceipts.map((item) => item.poId ?? item.PoId))
  const productPurchaseOrders = purchaseOrders.filter((item) =>
    String(item.productId ?? item.ProductId ?? '') === productKey ||
    receiptPoIds.includes(String(item.poId ?? item.PoId ?? '')),
  )

  const deleted = {
    stockAuditItems: await deleteMany(productAuditItems, ['id', 'Id', 'auditItemId', 'AuditItemId'], API_ENDPOINTS.stockAuditItems.byId, 'Stock audit item'),
    stockAudits: await deleteMany(
      stockAudits.filter((item) => auditIdsSafeToDelete.includes(String(item.auditId ?? item.AuditId ?? ''))),
      ['auditId', 'AuditId', 'id', 'Id'],
      API_ENDPOINTS.stockAudits.byId,
      'Stock audit',
    ),
    stockMovements: await deleteMany(productMovements, ['movementId', 'MovementId', 'id', 'Id'], API_ENDPOINTS.stockMovements.byId, 'Stock movement'),
    stockLedger: await deleteMany(productLedger, ['ledgerId', 'LedgerId', 'id', 'Id'], API_ENDPOINTS.stockLedger.byId, 'Stock ledger entry'),
    stock: await deleteMany(productStock, ['stockId', 'StockId', 'id', 'Id'], API_ENDPOINTS.stock.byId, 'Stock register entry'),
    goodsReceipts: await deleteMany(productReceipts, ['grnId', 'GrnId', 'grId', 'receiptId', 'id', 'Id'], API_ENDPOINTS.goodsReceipts.byId, 'Goods receipt'),
    purchaseOrders: await deleteMany(productPurchaseOrders, ['poId', 'PoId', 'id', 'Id'], API_ENDPOINTS.purchaseOrders.byId, 'Purchase order'),
  }

  return deleted
}

export default function Products({
  products: initialProducts = [],
  suppliers = [],
  warehouses = [],
  onQuickAddSupplier,
  onQuickAddWarehouse,
}) {
  const { hasPermission } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [products, setProducts] = useState(initialProducts)
  const [editingProduct, setEditingProduct] = useState(null)
  const [formInitialValues, setFormInitialValues] = useState(null)
  const [formMode, setFormMode] = useState('create')
  const [viewTarget, setViewTarget] = useState(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [bulkDeleteTarget, setBulkDeleteTarget] = useState(null)
  const [archiveTarget, setArchiveTarget] = useState(null)
  const [isArchiving, setIsArchiving] = useState(false)
  const [isRestoring, setIsRestoring] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [filters, setFilters] = useState({
    category: 'all',
    brand: 'all',
    status: 'all',
  })
  const productsLengthRef = useRef(products.length)

  const canCreate = hasPermission('products', 'create')
  const canEdit = hasPermission('products', 'edit')
  const canDelete = hasPermission('products', 'delete')
  const isLowStockView = searchParams.get('filter') === 'low-stock'

  useEffect(() => {
    productsLengthRef.current = products.length
  }, [products.length])

  const hasProductsCache = useCallback(function hasProductsCache() {
    return (
      getProductCatalog.hasCache?.({ isArchived: false }) &&
      getProductCatalog.hasCache?.({ isArchived: true })
    )
  }, [])

  const fetchProducts = useCallback(async function fetchProducts(options = {}) {
    const force = Boolean(options.force)
    const shouldShowLoading = options.showLoading ?? (force || (!hasProductsCache() && productsLengthRef.current === 0))

    if (shouldShowLoading) {
      setIsLoading(true)
    }

    setErrorMessage('')

    try {
      const [activeResponse, archivedResponse] = await Promise.all([
        getProductCatalog({ isArchived: false }, { force }),
        getProductCatalog({ isArchived: true }, { force }),
      ])

      if (!activeResponse.success) {
        throw new Error(activeResponse.error || 'Active products could not be loaded from the IMS API.')
      }

      if (!archivedResponse.success) {
        throw new Error(archivedResponse.error || 'Archived products could not be loaded from the IMS API.')
      }

      setProducts(
        [...getResponseList(activeResponse, 'products'), ...getResponseList(archivedResponse, 'products')]
          .map((product) => normalizeProduct(product, { suppliers, warehouses })),
      )
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Products could not be loaded from the IMS API.'
      setErrorMessage(message)
      showToast({ type: 'error', title: 'Products', message })
    } finally {
      setIsLoading(false)
    }
  }, [hasProductsCache, suppliers, warehouses])

  useEffect(() => {
    fetchProducts({ showLoading: !hasProductsCache() && productsLengthRef.current === 0 })
  }, [fetchProducts, hasProductsCache])

  useEffect(() => {
    if (!isLoading && products.length === 0 && initialProducts.length > 0) {
      setProducts(initialProducts)
    }
  }, [initialProducts, isLoading, products.length])

  function getVariantList(response) {
    const data = getResponseList(response, 'variants')
    return Array.isArray(data) ? data : []
  }

  async function runVariantRequest(request) {
    const response = await request()

    if (!response.success) {
      throw new Error(response.error || 'Variant request failed')
    }

    return getResponseData(response)
  }

  async function loadProductVariants(productId) {
    const response = await getVariantsByProduct(productId)

    if (!response.success) {
      throw new Error(response.error || 'Failed to load product variants')
    }

    return getVariantList(response)
  }

  async function syncProductVariants(productId, variantDrafts) {
    const drafts = Array.isArray(variantDrafts) ? variantDrafts : []
    const existingList = await loadProductVariants(productId)
    const existingIds = new Set(existingList.map((item) => String(getEntityId(item))))
    const draftIds = new Set(drafts.map((item) => String(item.id)))

    for (const existing of existingList) {
      const existingId = String(getEntityId(existing))
      if (!draftIds.has(existingId)) {
        await runVariantRequest(() => deleteVariant(existingId))
      }
    }

    for (const draft of drafts) {
      const payload = {
        variantName: draft.variantName || '',
        sku: draft.sku || '',
        priceDelta: toSafeNumber(draft.priceDelta, 0),
        attributes: (Array.isArray(draft.attributes) ? draft.attributes : [])
          .map((attribute) => ({
            attributeId: toNullableId(attribute.attributeId),
            valueId: toNullableId(attribute.valueId),
          }))
          .filter((attribute) => attribute.attributeId && attribute.valueId),
      }

      if (existingIds.has(String(draft.id))) {
        await runVariantRequest(() => updateVariant(String(draft.id), payload))
      } else {
        await runVariantRequest(() => createVariant(productId, payload))
      }
    }
  }

  async function saveProduct(submission, id = null) {
    const values = submission?.values ?? submission
    const changedFields = submission?.changedFields ?? Object.keys(values ?? {})
    const variantsChanged = Boolean(submission?.variantsChanged)
    const imageFile = values?.imageFile
    const imageRemoved = Boolean(values?.imageRemoved)
    const productChangedFields =
      imageFile && !imageRemoved
        ? changedFields.filter((field) => field !== 'image')
        : changedFields

    if (id) {
      const payload = prepareProductPatchPayload(values, productChangedFields)
      const hasProductChanges = Object.keys(payload).length > 0

      if (hasProductChanges) {
        const response = await patchProduct(id, payload)

        if (!response.success) {
          throw new Error(response.error || 'Save failed')
        }
      }

      if (variantsChanged) {
        await syncProductVariants(id, values.variants)
      }

      if (imageFile && !imageRemoved) {
        const uploadResponse = await uploadProductImage(id, imageFile)

        if (!uploadResponse.success) {
          throw new Error(uploadResponse.error || 'Product image upload failed')
        }
      }

      return null
    }

    const payload = prepareProductPayload(values)
    if (import.meta.env.DEV) {
      console.debug('[Products] CreateFull payload', payload)
    }

    const response = await createFullProduct(payload)

    if (!response.success) {
      throw new Error(response.error || 'Save failed')
    }

    const savedProduct = getResponseData(response)
    const productId = getEntityId(savedProduct)

    if (imageFile && !imageRemoved && productId) {
      const uploadResponse = await uploadProductImage(productId, imageFile)

      if (!uploadResponse.success) {
        throw new Error(uploadResponse.error || 'Product image upload failed')
      }
    }

    return savedProduct
  }

  async function handleSave(values, id = null) {
    setIsSaving(true)

    try {
      await saveProduct(values, id)
      showToast({ type: 'success', title: 'Products', message: 'Saved successfully' })
      await fetchProducts({ force: true })
      window.dispatchEvent(
        new CustomEvent(PRODUCT_CATALOG_UPDATED_EVENT, {
          detail: { action: id ? 'updated' : 'created' },
        }),
      )
      setIsFormOpen(false)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Save failed'
      showToast({ type: 'error', title: 'Products', message })
    } finally {
      setIsSaving(false)
    }
  }

  function handleDeleteRequest(product) {
    setDeleteTarget(product)
  }

  function handleBulkDeleteRequest(selectedProducts, onComplete) {
    if (!Array.isArray(selectedProducts) || selectedProducts.length === 0) {
      return
    }

    setBulkDeleteTarget({ products: selectedProducts, onComplete })
  }

  function handleView(product) {
    setViewTarget(product)
  }

  function handleAdjustStock(product) {
    const productId = getEntityId(product)
    navigate(productId ? `/inventory/stock?productId=${encodeURIComponent(productId)}` : '/inventory/stock')
    showToast({
      type: 'info',
      title: 'Stock adjustment',
      message: 'Opening Stock Operations for this product.',
    })
  }

  function handleArchive(product) {
    setArchiveTarget(product)
  }

  async function confirmArchive() {
    if (!archiveTarget) {
      return
    }

    const product = archiveTarget
    const id = getEntityId(product)

    if (!id) {
      showToast({ type: 'error', title: 'Products', message: 'Product identifier is missing.' })
      return
    }

    if (isProductArchived(product)) {
      showToast({ type: 'info', title: 'Products', message: 'This product is already archived.' })
      setArchiveTarget(null)
      return
    }

    setIsArchiving(true)

    try {
      const response = await patchProduct(id, { isArchived: true, status: 'inactive' })

      if (!response.success) {
        throw new Error(response.error || 'Archive failed')
      }

      showToast({ type: 'success', title: 'Products', message: 'Product archived successfully.' })
      setArchiveTarget(null)
      await fetchProducts({ force: true })
      window.dispatchEvent(new CustomEvent(PRODUCT_CATALOG_UPDATED_EVENT))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Archive failed'
      showToast({ type: 'error', title: 'Products', message })
    } finally {
      setIsArchiving(false)
    }
  }

  async function handleRestore(product) {
    const id = getEntityId(product)

    if (!id) {
      showToast({ type: 'error', title: 'Products', message: 'Product identifier is missing.' })
      return
    }

    setIsRestoring(true)

    try {
      const response = await patchProduct(id, { isArchived: false, status: 'active' })

      if (!response.success) {
        throw new Error(response.error || 'Restore failed')
      }

      showToast({ type: 'success', title: 'Products', message: 'Product restored successfully.' })
      await fetchProducts({ force: true })
      window.dispatchEvent(new CustomEvent(PRODUCT_CATALOG_UPDATED_EVENT))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Restore failed'
      showToast({ type: 'error', title: 'Products', message })
    } finally {
      setIsRestoring(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) {
      return
    }

    const blocker = getProductDeleteBlocker(deleteTarget)

    if (blocker) {
      showToast({ type: 'error', title: 'Products', message: blocker })
      return
    }

    setIsDeleting(true)

    try {
      const id = getEntityId(deleteTarget)
      const cleanup = await cleanupProductInventoryDependencies(id)
      const response = await deleteProduct(id)

      if (!response.success) {
        throw new Error(response.error || 'Delete failed')
      }

      const cleanedCount = Object.values(cleanup).reduce((sum, count) => sum + count, 0)
      showToast({
        type: 'success',
        title: 'Products',
        message: cleanedCount > 0
          ? `Deleted successfully after cleaning ${cleanedCount} inventory record${cleanedCount === 1 ? '' : 's'}.`
          : 'Deleted successfully.',
      })
      setDeleteTarget(null)
      await fetchProducts({ force: true })
      window.dispatchEvent(new CustomEvent(PRODUCT_CATALOG_UPDATED_EVENT))
    } catch (error) {
      const message = getProductDeleteError(error)
      showToast({ type: 'error', title: 'Products', message })
    } finally {
      setIsDeleting(false)
    }
  }

  async function confirmBulkDelete() {
    if (!bulkDeleteTarget?.products?.length) {
      return
    }

    const blocker = bulkDeleteTarget.products.map(getProductDeleteBlocker).find(Boolean)

    if (blocker) {
      showToast({ type: 'error', title: 'Products', message: blocker })
      return
    }

    setIsDeleting(true)

    try {
      let cleanedCount = 0

      for (const product of bulkDeleteTarget.products) {
        const id = getEntityId(product)

        if (!id) {
          throw new Error(`Product identifier is missing for ${product.name || 'one selected product'}.`)
        }

        const cleanup = await cleanupProductInventoryDependencies(id)
        cleanedCount += Object.values(cleanup).reduce((sum, count) => sum + count, 0)

        const response = await deleteProduct(id)

        if (!response.success) {
          throw new Error(response.error || `Delete failed for ${product.name || 'selected product'}`)
        }
      }

      showToast({
        type: 'success',
        title: 'Products',
        message: cleanedCount > 0
          ? `Deleted ${bulkDeleteTarget.products.length} products after cleaning ${cleanedCount} inventory records.`
          : `Deleted ${bulkDeleteTarget.products.length} products.`,
      })
      bulkDeleteTarget.onComplete?.()
      setBulkDeleteTarget(null)
      await fetchProducts({ force: true })
      window.dispatchEvent(new CustomEvent(PRODUCT_CATALOG_UPDATED_EVENT))
    } catch (error) {
      const message = getProductDeleteError(error)
      showToast({ type: 'error', title: 'Products', message })
    } finally {
      setIsDeleting(false)
    }
  }

  function handleEdit(product) {
    setEditingProduct(product)
    setFormInitialValues(product)
    setFormMode('edit')
    setIsFormOpen(true)
  }

  function handleOpenCreate() {
    setEditingProduct(null)
    setFormInitialValues(null)
    setFormMode('create')
    setIsFormOpen(true)
  }

  function handleCloseForm() {
    setEditingProduct(null)
    setFormInitialValues(null)
    setFormMode('create')
    setIsFormOpen(false)
  }

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const displayStatus = getProductDisplayStatus(p)
      if (filters.category !== 'all' && normalizeFilterValue(p.category) !== filters.category) return false
      if (filters.brand !== 'all' && normalizeFilterValue(p.brand) !== filters.brand) return false
      if (filters.status !== 'all' && displayStatus !== filters.status) return false
      if (isLowStockView && displayStatus !== 'Low Stock') return false
      return true
    })
  }, [products, filters, isLowStockView])

  const filterOptions = useMemo(() => ({
    categories: getOptionList(products, 'category'),
    brands: getOptionList(products, 'brand'),
    statuses: PRODUCT_STATUS_FILTER_OPTIONS,
  }), [products])

  function handleFilterChange(name, value) {
    setFilters((currentValue) => ({
      ...currentValue,
      [name]: value,
    }))
  }

  const productSummary = useMemo(() => {
    const activeInventoryProducts = products.filter((product) => !isProductArchived(product))

    return {
      total: products.length,
      lowStock: activeInventoryProducts.filter((product) => getProductDisplayStatus(product) === 'Low Stock').length,
      outOfStock: activeInventoryProducts.filter((product) => getProductDisplayStatus(product) === 'Out Of Stock').length,
      inventoryValue: activeInventoryProducts.reduce(
        (total, product) => total + getProductStock(product) * getProductCost(product),
        0,
      ),
    }
  }, [products])

  return (
    <div className="page products-page">
      {errorMessage ? (
        <div className="message-box message-box--error">{errorMessage}</div>
      ) : null}

      <header className="products-workspace-header" aria-label="Products workspace summary">
        <div className="products-workspace-header__title-row">
          <h1>Products</h1>
          <div className="products-workspace-header__metrics" aria-label="Inventory summary">
            <span className="products-metric-badge products-metric-badge--total">
              <strong>{formatCompactCount(productSummary.total)}</strong>
              Products
            </span>
            <span className="products-metric-badge products-metric-badge--warning">
              <strong>{formatCompactCount(productSummary.lowStock)}</strong>
              Low Stock
            </span>
            <span className="products-metric-badge products-metric-badge--danger">
              <strong>{formatCompactCount(productSummary.outOfStock)}</strong>
              Out Of Stock
            </span>
            <span className="products-metric-badge products-metric-badge--value" aria-label="Inventory value">
              <strong>{formatCompactInventoryValue(productSummary.inventoryValue)}</strong>
            </span>
          </div>
        </div>
      </header>

      <ProductsTable
        products={filteredProducts}
        canEdit={canEdit}
        canDelete={canDelete}
        filters={filters}
        filterOptions={filterOptions}
        onFilterChange={handleFilterChange}
        onView={handleView}
        onEdit={handleEdit}
        onAdjustStock={handleAdjustStock}
        onArchive={handleArchive}
        onRestore={handleRestore}
        onDelete={handleDeleteRequest}
        onBulkDelete={handleBulkDeleteRequest}
        canCreate={canCreate}
        onCreate={handleOpenCreate}
        isRestoreDisabled={isRestoring}
        emptyMessage={
          isLoading
            ? 'Loading products...'
            : errorMessage
              ? 'Products could not be loaded. Check the API connection and try again.'
              : isLowStockView
                ? 'No low-stock products found.'
                : filters.status === 'Archived'
                  ? 'No archived products found.'
                  : filters.status === 'Active'
                    ? 'No active products available.'
                    : 'No products available.'
        }
        loading={isLoading}
      />

      {isFormOpen && (
        <FormModal
          title={formMode === 'edit' ? 'Edit Product' : 'Add Product'}
          onClose={handleCloseForm}
          dialogClassName="product-modal"
          bodyClassName="product-modal__body"
        >
          <ProductForm
            initialValues={formInitialValues}
            modeOverride={formMode}
            suppliers={suppliers}
            warehouses={warehouses}
            canSubmit={formMode === 'edit' ? canEdit : canCreate}
            isSaving={isSaving}
            onQuickAddSupplier={onQuickAddSupplier}
            onQuickAddWarehouse={onQuickAddWarehouse}
            onSubmit={(data) => handleSave(data, getEntityId(editingProduct))}
            onCancel={handleCloseForm}
          />
        </FormModal>
      )}

      {viewTarget ? (
        <FormModal
          title="Product Details"
          subtitle={viewTarget.sku || viewTarget.productId || 'Product master record'}
          onClose={() => setViewTarget(null)}
          dialogClassName="product-modal"
          bodyClassName="product-modal__body"
        >
          <div className="products-detail-drawer">
            <ProductIdentity
              name={viewTarget.name}
              image={viewTarget.image}
              meta={viewTarget.brand || viewTarget.category || 'Product'}
              size="lg"
            />
            <div className="products-detail-drawer__status-row">
              <StatusBadge status={getProductDisplayStatus(viewTarget)}>
                {getProductDisplayStatus(viewTarget)}
              </StatusBadge>
            </div>
            
            {/* Expanded details grid containing the total data added when the product was created */}
            <dl className="products-detail-drawer__grid">
              <div>
                <dt>Category</dt>
                <dd>{viewTarget.category || 'Uncategorized'}</dd>
              </div>
              <div>
                <dt>SubCategory</dt>
                <dd>{viewTarget.subCategory || 'No subcategory'}</dd>
              </div>
              <div>
                <dt>Brand</dt>
                <dd>{viewTarget.brand || 'No brand'}</dd>
              </div>
              <div>
                <dt>SKU</dt>
                <dd>{viewTarget.sku || 'No SKU'}</dd>
              </div>
              <div>
                <dt>Barcode</dt>
                <dd>{viewTarget.barcode || 'No barcode'}</dd>
              </div>
              <div>
                <dt>Unit</dt>
                <dd>{viewTarget.unit || 'Not set'}</dd>
              </div>
              <div>
                <dt>Variant Size / Spec</dt>
                <dd>{viewTarget.variantSize || 'Standard'}</dd>
              </div>
              <div>
                <dt>Variant Color / Finish</dt>
                <dd>{viewTarget.variantColor || 'Standard'}</dd>
              </div>
              <div>
                <dt>Supplier</dt>
                <dd>{viewTarget.supplierName || 'No supplier'}</dd>
              </div>
              <div>
                <dt>Stock</dt>
                <dd>{getProductStock(viewTarget)}</dd>
              </div>
              <div>
                <dt>Reorder Level</dt>
                <dd>{viewTarget.reorderLevel ?? 0}</dd>
              </div>
              <div>
                <dt>Cost</dt>
                <dd>{formatCurrency(getProductCost(viewTarget))}</dd>
              </div>
              <div>
                <dt>Price (MRP)</dt>
                <dd>{formatCurrency(viewTarget.price)}</dd>
              </div>
            </dl>
            
            {viewTarget.description ? (
              <section className="products-detail-drawer__notes">
                <h3>Description</h3>
                <p>{viewTarget.description}</p>
              </section>
            ) : null}
            
            <div className="product-form__footer" style={{ marginTop: '20px' }}>
              {isProductArchived(viewTarget) && canEdit ? (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setViewTarget(null)
                    handleRestore(viewTarget)
                  }}
                  disabled={isRestoring}
                >
                  <RotateCcw size={16} />
                  {isRestoring ? 'Restoring...' : 'Restore Product'}
                </button>
              ) : canEdit ? (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setViewTarget(null)
                    handleEdit(viewTarget)
                  }}
                >
                  Edit Product
                </button>
              ) : null}
              <button
                type="button"
                className="button"
                onClick={() => setViewTarget(null)}
              >
                Close
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}

      {deleteTarget ? (
        <FormModal
          title={isProductArchived(deleteTarget) ? 'Delete Product Permanently' : 'Delete Product'}
          subtitle={
            isProductArchived(deleteTarget)
              ? 'This archived product will be permanently removed from IMS.'
              : 'Products with stock or transaction history are protected from accidental removal.'
          }
          onClose={() => setDeleteTarget(null)}
        >
          <div className="product-delete-dialog">
            <p>
              {getProductDeleteBlocker(deleteTarget) ||
                `${isProductArchived(deleteTarget) ? 'Permanently delete' : 'Delete'} ${deleteTarget.name || 'this product'} and clean inventory dependencies in the required order? This cannot be undone.`}
            </p>
            <div className="button-row">
              {getProductDeleteBlocker(deleteTarget) ? null : (
                <button
                  type="button"
                  className="button button-danger"
                  onClick={confirmDelete}
                  disabled={isDeleting}
                >
                  <Trash2 size={16} />
                  {isDeleting
                    ? 'Deleting...'
                    : isProductArchived(deleteTarget)
                      ? 'Delete Permanently'
                      : 'Delete'}
                </button>
              )}
              <button
                type="button"
                className="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                {getProductDeleteBlocker(deleteTarget) ? 'Close' : 'Cancel'}
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}

      {bulkDeleteTarget ? (
        <FormModal
          title="Delete Selected Products"
          subtitle="Selected products and their inventory dependencies will be removed in order."
          onClose={() => setBulkDeleteTarget(null)}
        >
          <div className="product-delete-dialog">
            <p>
              Delete {bulkDeleteTarget.products.length} selected product{bulkDeleteTarget.products.length === 1 ? '' : 's'}?
              This cannot be undone.
            </p>
            <ul className="product-delete-dialog__list">
              {bulkDeleteTarget.products.slice(0, 5).map((product) => (
                <li key={getEntityId(product) || product.name}>
                  {product.name || product.sku || 'Unnamed product'}
                </li>
              ))}
              {bulkDeleteTarget.products.length > 5 ? (
                <li>+{bulkDeleteTarget.products.length - 5} more</li>
              ) : null}
            </ul>
            <div className="button-row">
              <button
                type="button"
                className="button button-danger"
                onClick={confirmBulkDelete}
                disabled={isDeleting}
              >
                <Trash2 size={16} />
                {isDeleting ? 'Deleting...' : 'Delete Selected'}
              </button>
              <button
                type="button"
                className="button"
                onClick={() => setBulkDeleteTarget(null)}
                disabled={isDeleting}
              >
                Cancel
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}

      {archiveTarget ? (
        <FormModal
          title="Archive Product?"
          subtitle="This product will be hidden from active inventory but can be restored later."
          onClose={() => setArchiveTarget(null)}
        >
          <div className="product-delete-dialog">
            <p>
              Archive {archiveTarget.name || 'this product'}? It will move to Archived Products and remain available for restore.
            </p>
            <div className="button-row">
              <button
                type="button"
                className="button button-warning"
                onClick={confirmArchive}
                disabled={isArchiving}
              >
                <Archive size={16} />
                {isArchiving ? 'Archiving...' : 'Archive'}
              </button>
              <button
                type="button"
                className="button"
                onClick={() => setArchiveTarget(null)}
                disabled={isArchiving}
              >
                Cancel
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}
    </div>
  )
}
