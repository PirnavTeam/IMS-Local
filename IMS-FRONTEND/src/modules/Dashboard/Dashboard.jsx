import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import {
  AlertTriangle,
  Boxes,
  DollarSign,
  Eye,
  Package,
  ShoppingCart,
  Truck,
  Users,
} from 'lucide-react'
import { getDashboardData } from '../../api/businessApi'
import { IMS_DATA_MUTATION_EVENT } from '../../api/apiClient'
import { formatCurrency, formatDate } from '../../utils/helpers'
import ActivityTimeline from './components/ActivityTimeline'
import BusinessInsights from './components/BusinessInsights'
import DashboardChart from './components/DashboardChart'
import DashboardHeader from './components/DashboardHeader'
import LowStockWidget from './components/LowStockWidget'
import SkeletonCard from './components/SkeletonCard'
import StatCard from './components/StatCard'
import TopProductsList from './components/TopProductsList'
import './Dashboard.css'

const EMPTY_DASHBOARD = {
  summary: {},
  lowStock: [],
  recentSales: [],
  topProducts: [],
  monthlySales: [],
  monthlyPurchases: [],
  recentActivities: [],
  errors: [],
}

const PRODUCT_CATALOG_UPDATED_EVENT = 'ims:product-catalog-updated'
const INVOICE_WORKFLOW_UPDATED_EVENT = 'ims:invoice-workflow-updated'

function readNumber(source, ...keys) {
  const value = keys.reduce((result, key) => (
    result === undefined ? source?.[key] : result
  ), undefined)
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function monthKey(item) {
  const year = readNumber(item, 'year', 'Year')
  const month = readNumber(item, 'month', 'Month')

  if (!year || !month) {
    return ''
  }

  return `${year}-${String(month).padStart(2, '0')}`
}

function monthLabel(key) {
  const [year, month] = key.split('-').map(Number)
  const date = new Date(year, month - 1, 1)

  if (Number.isNaN(date.getTime())) {
    return key
  }

  return date.toLocaleString('en-US', { month: 'short', year: '2-digit' })
}

function buildMonthlyTrend(monthlySales, monthlyPurchases) {
  const rows = new Map()

  monthlySales.forEach((item) => {
    const key = monthKey(item)
    if (!key) return
    rows.set(key, {
      month: monthLabel(key),
      sales: readNumber(item, 'totalSales', 'TotalSales'),
      purchases: rows.get(key)?.purchases ?? 0,
    })
  })

  monthlyPurchases.forEach((item) => {
    const key = monthKey(item)
    if (!key) return
    rows.set(key, {
      month: monthLabel(key),
      sales: rows.get(key)?.sales ?? 0,
      purchases: readNumber(item, 'totalPurchases', 'TotalPurchases'),
    })
  })

  return [...rows.entries()]
    .sort(([firstKey], [secondKey]) => firstKey.localeCompare(secondKey))
    .map(([, value]) => value)
}

function getLatestValue(rows, ...keys) {
  const latest = rows.at(-1)
  return latest ? readNumber(latest, ...keys) : 0
}

function getPreviousValue(rows, ...keys) {
  const previous = rows.at(-2)
  return previous ? readNumber(previous, ...keys) : 0
}

function getTrend(current, previous) {
  if (!previous || !Number.isFinite(current) || !Number.isFinite(previous)) {
    return null
  }

  const delta = ((current - previous) / Math.abs(previous)) * 100

  if (Math.abs(delta) < 0.1) {
    return {
      direction: 'flat',
      label: 'Flat this month',
    }
  }

  return {
    direction: delta > 0 ? 'up' : 'down',
    label: `${delta > 0 ? 'Up' : 'Down'} ${Math.abs(delta).toFixed(1)}% this month`,
  }
}

function getHealthScore(totalProducts, lowStockProducts) {
  if (totalProducts <= 0) {
    return null
  }

  return Math.max(0, Math.round((1 - lowStockProducts / totalProducts) * 100))
}

function parseActivityDate(value) {
  if (!value) {
    return null
  }

  const rawValue = String(value).trim()
  const timestamp = /^\d{4}-\d{2}-\d{2}T/.test(rawValue) && !/[zZ]|[+-]\d{2}:\d{2}$/.test(rawValue)
    ? `${rawValue}Z`
    : rawValue
  const date = new Date(timestamp)

  return Number.isNaN(date.getTime()) ? null : date
}

function isCurrentMonth(value) {
  const date = parseActivityDate(value)
  if (!date) {
    return false
  }

  const now = new Date()
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
}

function countCreatedThisMonth(activities, entity) {
  const entityValue = entity.toLowerCase()

  return activities.filter((activity) => {
    const haystack = `${activity.type || ''} ${activity.module || ''} ${activity.tableName || ''} ${activity.description || ''}`.toLowerCase()
    return isCurrentMonth(activity.date) && haystack.includes(entityValue) && haystack.includes('create')
  }).length
}

function formatMonthlyCreatedLabel(count, entityLabel) {
  return count > 0
    ? `${count} New this month`
    : `No new ${entityLabel.toLowerCase()} this month`
}

function getInvoiceStatus(sale) {
  const value = String(
    sale.status
      || sale.invoiceStatus
      || sale.paymentStatus
      || sale.Status
      || sale.InvoiceStatus
      || sale.PaymentStatus
      || 'Completed',
  ).trim()

  return value
    ? value.toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase())
    : 'Completed'
}

function getInvoiceStatusTone(status) {
  const value = String(status).toLowerCase()

  if (value.includes('paid') || value.includes('complete') || value.includes('approved')) return 'success'
  if (value.includes('pending') || value.includes('draft') || value.includes('partial')) return 'warning'
  if (value.includes('cancel') || value.includes('overdue') || value.includes('failed')) return 'danger'
  return 'info'
}

function buildInsights({
  lowStockItems,
  lowStockProducts,
  totalProducts,
  totalSales,
  totalPurchases,
  topProducts,
  salesTrend,
  healthScore,
}) {
  const insights = []
  const topRevenue = topProducts.reduce((total, product) => total + Number(product.revenue || 0), 0)
  const leadingRevenue = Number(topProducts[0]?.revenue || 0)
  const leadingShare = topRevenue > 0 ? Math.round((leadingRevenue / topRevenue) * 100) : 0

  if (lowStockProducts === 0 && totalProducts > 0) {
    insights.push({
      tone: 'success',
      title: 'Inventory healthy',
      description: 'No low-stock products are currently detected.',
    })
  } else if (lowStockProducts > 0) {
    const firstLowStockItem = lowStockItems[0]
    insights.push({
      tone: 'warning',
      title: lowStockProducts === 1 ? 'Replenishment needed' : 'Restocking required',
      description: firstLowStockItem
        ? `${firstLowStockItem.name} is below reorder level (${firstLowStockItem.stock} on hand, reorder ${firstLowStockItem.reorderLevel}).`
        : `${lowStockProducts} products require restocking.`,
    })
  }

  if (salesTrend?.direction === 'up') {
    insights.push({
      tone: 'success',
      title: 'Sales trend improving',
      description: salesTrend.label,
    })
  } else if (salesTrend?.direction === 'down') {
    insights.push({
      tone: 'warning',
      title: 'Sales softened',
      description: salesTrend.label,
    })
  }

  if (leadingShare >= 50) {
    insights.push({
      tone: 'primary',
      title: 'Revenue concentrated',
      description: `${topProducts[0]?.name || 'Top product'} contributes ${leadingShare}% of top-product revenue.`,
    })
  }

  if (totalPurchases > totalSales && totalPurchases > 0) {
    insights.push({
      tone: 'neutral',
      title: 'Procurement ahead of sales',
      description: 'Purchase value is currently higher than invoiced sales.',
    })
  }

  if (healthScore !== null && healthScore >= 90 && insights.length < 4) {
    insights.push({
      tone: 'success',
      title: 'Strong stock health',
      description: `Inventory health score is ${healthScore}%.`,
    })
  }

  return insights
}

function CompactList({ title, subtitle, items, emptyTitle, emptyText, renderItem }) {
  return (
    <section className="dashboard-panel compact-list">
      <div className="dashboard-panel__header">
        <div>
          {subtitle ? <span>{subtitle}</span> : null}
          <h2>{title}</h2>
        </div>
      </div>

      {items.length > 0 ? (
        <div className="compact-list__items">
          {items.slice(0, 5).map(renderItem)}
        </div>
      ) : (
        <div className="dashboard-empty">
          <Boxes size={22} />
          <strong>{emptyTitle}</strong>
          <p>{emptyText}</p>
        </div>
      )}
    </section>
  )
}

export default function Dashboard() {
  const { hasPermission } = useAuth()
  const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async function loadDashboard() {
    setIsLoading(true)
    setError('')

    const payload = await getDashboardData()
    setDashboard(payload)
    setError(payload.errors?.[0] ?? '')
    setIsLoading(false)
  }, [])

  useEffect(() => {
    loadDashboard()
}, [loadDashboard])

  useEffect(() => {
    let timer = null;

    function handleCatalogUpdated() {
        clearTimeout(timer);

        timer = setTimeout(() => {
            loadDashboard();
        }, 300);
    }

    window.addEventListener(PRODUCT_CATALOG_UPDATED_EVENT, handleCatalogUpdated);
    window.addEventListener(INVOICE_WORKFLOW_UPDATED_EVENT, handleCatalogUpdated);
    window.addEventListener(IMS_DATA_MUTATION_EVENT, handleCatalogUpdated);

    return () => {
        clearTimeout(timer);

        window.removeEventListener(PRODUCT_CATALOG_UPDATED_EVENT, handleCatalogUpdated);
        window.removeEventListener(INVOICE_WORKFLOW_UPDATED_EVENT, handleCatalogUpdated);
        window.removeEventListener(IMS_DATA_MUTATION_EVENT, handleCatalogUpdated);
    };
}, [loadDashboard]);

  const monthlyTrend = useMemo(
    () => buildMonthlyTrend(dashboard.monthlySales, dashboard.monthlyPurchases),
    [dashboard.monthlyPurchases, dashboard.monthlySales],
  )

  const summary = dashboard.summary
  const totalProducts = readNumber(summary, 'totalProducts', 'TotalProducts')
  const totalCustomers = readNumber(summary, 'totalCustomers', 'TotalCustomers')
  const totalSuppliers = readNumber(summary, 'totalSuppliers', 'TotalSuppliers')
  const lowStockProducts = readNumber(summary, 'lowStockProducts', 'LowStockProducts')
  const totalSales = readNumber(summary, 'totalSales', 'TotalSales')
  const totalPurchases = readNumber(summary, 'totalPurchases', 'TotalPurchases')
  const latestMonthlyRevenue = getLatestValue(dashboard.monthlySales, 'totalSales', 'TotalSales')
  const latestMonthlyPurchases = getLatestValue(dashboard.monthlyPurchases, 'totalPurchases', 'TotalPurchases')
  const previousMonthlyRevenue = getPreviousValue(dashboard.monthlySales, 'totalSales', 'TotalSales')
  const previousMonthlyPurchases = getPreviousValue(dashboard.monthlyPurchases, 'totalPurchases', 'TotalPurchases')
  const salesTrend = getTrend(latestMonthlyRevenue, previousMonthlyRevenue)
  const purchasesTrend = getTrend(latestMonthlyPurchases, previousMonthlyPurchases)
  const healthScore = getHealthScore(totalProducts, lowStockProducts)
  const productsCreatedThisMonth = countCreatedThisMonth(dashboard.recentActivities, 'product')
  const customersCreatedThisMonth = countCreatedThisMonth(dashboard.recentActivities, 'customer')
  const suppliersCreatedThisMonth = countCreatedThisMonth(dashboard.recentActivities, 'supplier')
  const insights = buildInsights({
    lowStockItems: dashboard.lowStock,
    lowStockProducts,
    totalProducts,
    totalSales,
    totalPurchases,
    topProducts: dashboard.topProducts,
    salesTrend,
    healthScore,
  })

  return (
    <div className="page dashboard-page">
      <DashboardHeader
        healthMessage={summary.inventoryHealthMessage}
        healthTone={summary.inventoryHealthTone}
        isLoading={isLoading}
        lowStockProducts={lowStockProducts}
        onRefresh={loadDashboard}
        totalProducts={totalProducts}
      />

      {error ? (
        <div className="dashboard-alert" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      ) : null}

      <section className="dashboard-kpi-grid" aria-label="Dashboard summary">
        {isLoading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : (
          <>
            {hasPermission('products', 'view') && (
              <StatCard
                title="Products"
                value={totalProducts}
                icon={Package}
                trend={formatMonthlyCreatedLabel(productsCreatedThisMonth, 'products')}
                description="Available SKUs"
                to="/inventory/products"
                tone="primary"
                tooltip="Open the product catalog"
              />
            )}
            {hasPermission('customers', 'view') && (
              <StatCard
                title="Customers"
                value={totalCustomers}
                icon={Users}
                trend={formatMonthlyCreatedLabel(customersCreatedThisMonth, 'customers')}
                description="Customer records"
                to="/people/customers"
                tone="secondary"
                tooltip="Open customer records"
              />
            )}
            {hasPermission('suppliers', 'view') && (
              <StatCard
                title="Suppliers"
                value={totalSuppliers}
                icon={Truck}
                trend={formatMonthlyCreatedLabel(suppliersCreatedThisMonth, 'suppliers')}
                description="Supplier records"
                to="/people/suppliers"
                tone="neutral"
                tooltip="Open supplier records"
              />
            )}
            {hasPermission('products', 'view') && (
              <StatCard
                title="Low Stock"
                value={lowStockProducts}
                icon={AlertTriangle}
                trend={`${lowStockProducts} ${lowStockProducts === 1 ? 'Item Needs' : 'Items Need'} Attention`}
                description="Products below threshold"
                to="/inventory/products?filter=low-stock"
                tone={lowStockProducts > 0 ? 'warning' : 'success'}
                tooltip="Open low-stock products"
              />
            )}
            {hasPermission('sales', 'view') && (
              <StatCard
                title="Sales"
                value={formatCurrency(totalSales)}
                icon={ShoppingCart}
                trend={salesTrend?.label || `${dashboard.recentSales.length} Recent invoices`}
                trendDirection={salesTrend?.direction}
                description="Total sales"
                to="/inventory/sales"
                tone="success"
                tooltip="Open sales invoices"
              />
            )}
            {hasPermission('purchases', 'view') && (
              <StatCard
                title="Purchases"
                value={formatCurrency(totalPurchases)}
                icon={DollarSign}
                trend={purchasesTrend?.label || 'Purchase orders'}
                trendDirection={purchasesTrend?.direction}
                description="Total purchases"
                to="/inventory/purchases"
                tone="warning"
                tooltip="Open purchase orders"
              />
            )}
          </>
        )}
      </section>

      <div className="dashboard-main-grid">
        {(hasPermission('sales', 'view') || hasPermission('purchases', 'view')) && (
          <DashboardChart data={monthlyTrend} isLoading={isLoading} />
        )}
        {hasPermission('auditLogs', 'view') && (
          <ActivityTimeline activities={dashboard.recentActivities} isLoading={isLoading} />
        )}
      </div>

      <div className="dashboard-secondary-grid">
        {hasPermission('products', 'view') && (
          <LowStockWidget items={dashboard.lowStock} isLoading={isLoading} />
        )}
        {(hasPermission('products', 'view') || hasPermission('sales', 'view') || hasPermission('purchases', 'view')) && (
          <BusinessInsights insights={insights} />
        )}
        {hasPermission('products', 'view') && (
          <TopProductsList products={dashboard.topProducts} />
        )}

        {hasPermission('sales', 'view') && (
          <CompactList
            title="Recent Sales"
            subtitle=""
            items={dashboard.recentSales}
            emptyTitle="No recent sales"
            emptyText="Recent invoice activity will appear here."
            renderItem={(sale) => {
              const status = getInvoiceStatus(sale)
              const tone = getInvoiceStatusTone(status)

              return (
                <Link
                  className="compact-list__row recent-sale-row"
                  key={sale.id || sale.invoiceNumber}
                  to={`/management/accounting/${sale.invoiceId || sale.id}`}
                >
                  <span className="compact-list__rank">
                    <ShoppingCart size={15} />
                  </span>
                  <div className="recent-sale-row__main">
                    <span className="recent-sale-row__title">
                      <strong>{sale.invoiceNumber || 'Invoice'}</strong>
                      <small className={`invoice-status invoice-status--${tone}`}>{status}</small>
                    </span>
                    <small>{sale.customerName || 'Customer'} - {formatDate(sale.invoiceDate)}</small>
                  </div>
                  <span className="recent-sale-row__value">
                    <em>{formatCurrency(sale.totalAmount || 0)}</em>
                    <span className="recent-sale-row__quick" aria-label={`Quick view ${sale.invoiceNumber || 'invoice'}`}>
                      <Eye size={13} />
                    </span>
                  </span>
                </Link>
              )
            }}
          />
        )}
      </div>
    </div>
  )
}
