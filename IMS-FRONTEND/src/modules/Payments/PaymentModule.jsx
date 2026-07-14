import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Eye,
  FileText,
  Pencil,
  Plus,
  Printer,
  ReceiptText,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Trash2,
  User,
  X,
  XCircle,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import CurrencyInput from '../../components/CurrencyInput'
import DatePicker from '../../components/DatePicker'
import StateBlock from '../../components/common/StateBlock'
import InputField from '../../components/InputField'
import SearchableSelect from '../../components/SearchableSelect'
import { ActionMenu, DataTable, FilterBar, StatisticsCard, StatusBadge } from '../../components/erp'
import { showToast } from '../../components/common/toast'
import PortalDropdown from '../../components/layout/PortalDropdown'
import FormModal from '../../layouts/FormModal'
import { useAuth } from '../../hooks/useAuth'
import { formatCurrency, formatDate, getNumberError, getRequiredError, getToday } from '../../utils/helpers'
import { getInvoices, getPurchaseOrders } from '../../api/businessApi'
import './Payments.css'

const PAYMENT_METHODS = [
  { value: 'Cash', label: 'Cash' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'UPI', label: 'UPI' },
  { value: 'Card', label: 'Card' },
  { value: 'Cheque', label: 'Cheque' },
]

const PAYMENT_FILTER_OPTIONS = [
  { value: 'all', label: 'All Payments' },
  { value: 'success', label: 'Success' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'reversed', label: 'Reversed' },
  { value: 'month', label: 'This Month' },
  { value: 'last30', label: 'Last 30 Days' },
  { value: 'large', label: 'Large Payments' },
]

const LARGE_PAYMENT_THRESHOLD = 50000
const RECEIPT_COMPANY_NAME = 'StockPilot IMS'
const RECEIPT_SYSTEM_NAME = 'IMS'
const RECEIPT_COMPANY_PROFILE = {
  name: RECEIPT_COMPANY_NAME,
  address: '',
  email: '',
  phone: '',
  gstNumber: '',
}
const PDF_PAGE_WIDTH = 595.28
const PDF_PAGE_HEIGHT = 841.89
const PDF_CANVAS_WIDTH = 794
const PDF_CANVAS_HEIGHT = 1123

const CUSTOMER_PAYMENT_BASE_COLUMNS = [
  'paymentNumber',
  'paymentDate',
  'partyName',
  'invoiceNumber',
  'invoiceStatus',
  'amount',
  'status',
  'actions',
]

const SUPPLIER_PAYMENT_BASE_COLUMNS = [
  'paymentNumber',
  'paymentDate',
  'partyName',
  'poId',
  'amount',
  'paymentMethod',
  'status',
  'actions',
]

const DEFAULT_PAYMENT_COLUMNS = CUSTOMER_PAYMENT_BASE_COLUMNS
const LOCKED_PAYMENT_COLUMNS = ['paymentNumber', 'actions']
const PAYMENT_COLUMNS_STORAGE_VERSION = 'v12'
const PAYMENT_COLUMNS_STORAGE_KEYS = {
  customer: `ims.customerPayments.visibleColumns.${PAYMENT_COLUMNS_STORAGE_VERSION}`,
  supplier: `ims.supplierPayments.visibleColumns.${PAYMENT_COLUMNS_STORAGE_VERSION}`,
}
const ENABLE_PAYMENT_SELECTION_DEBUG = import.meta.env.DEV
const PAYMENT_COLUMN_WIDTHS = {
  paymentNumber: 176,
  paymentDate: 126,
  partyName: 176,
  invoiceNumber: 176,
  poId: 180,
  invoiceStatus: 116,
  amount: 124,
  paymentMethod: 132,
  referenceNumber: 160,
  status: 104,
  createdBy: 130,
  notes: 220,
  cancelledAt: 140,
  cancellationReason: 220,
  actions: 70,
}
const SUPPLIER_PAYMENT_COLUMN_WIDTHS = {
  paymentNumber: 160,
  paymentDate: 118,
  partyName: 160,
  poId: 72,
  amount: 124,
  paymentMethod: 108,
  referenceNumber: 170,
  status: 96,
  createdBy: 130,
  notes: 200,
  cancelledAt: 140,
  cancellationReason: 200,
  actions: 64,
}

function toApiId(value, label) {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const parsed = Number(value)

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} must be selected from live API records.`)
  }

  return parsed
}

function paymentNumberFrom(payment) {
  if (payment.paymentNumber) {
    return payment.paymentNumber
  }

  const datePart = String(payment.paymentDate || getToday()).replaceAll('-', '')
  const idPart = String(payment.paymentId || payment.id || 0).padStart(3, '0')
  return `PAY-${datePart}-${idPart}`
}

function getPaymentRowId(payment) {
  return String(payment?.paymentRowId || payment?.id || payment?.paymentId || paymentNumberFrom(payment))
}

function buildStablePaymentRowId(payment) {
  const primaryId = payment?.paymentId || payment?.id
  if (primaryId !== null && primaryId !== undefined && String(primaryId).trim()) {
    return `payment-${String(primaryId).trim()}`
  }

  const paymentNumber = paymentNumberFrom(payment)
  if (paymentNumber && !paymentNumber.endsWith('-000')) {
    return `number-${paymentNumber}`
  }

  return [
    'payment',
    payment?.invoiceId || 'no-invoice',
    payment?.paymentDate || 'no-date',
    payment?.amount || 0,
    payment?.referenceNumber || 'no-reference',
    payment?.partyName || 'no-party',
  ].map((part) => String(part).trim().toLowerCase().replace(/\s+/g, '-')).join('|')
}

function withPaymentRowId(payment) {
  return {
    ...payment,
    paymentRowId: buildStablePaymentRowId(payment),
  }
}

function logPaymentSelectionDebug(eventName, payload) {
  if (!ENABLE_PAYMENT_SELECTION_DEBUG) {
    return
  }

  console.info(`[CustomerPaymentsSelection] ${eventName}`, payload)
}

function getPaymentSelectionDomSnapshot(event) {
  const row = event.currentTarget.closest('tr')
  const displayedPaymentNumber = row?.querySelector?.('.payments-page__record-number')?.textContent?.trim() || ''

  return {
    domRowKey: row?.dataset?.rowKey || '',
    domRowIndex: row?.dataset?.rowIndex || '',
    displayedPaymentNumber,
    checkboxPaymentRowId: event.currentTarget.dataset.paymentRowId || '',
    checkboxPaymentNumber: event.currentTarget.dataset.paymentNumber || '',
  }
}

function normalizePaymentStatus(payment) {
  const status = String(payment.status || '').trim().toLowerCase()

  if (status === 'cancelled' || status === 'canceled') return 'Cancelled'
  if (status === 'reversed' || status === 'voided') return 'Reversed'
  if (status === 'failed') return 'Failed'
  if (status === 'completed' || status === 'success' || status === 'paid' || status === 'reconciled' || status === 'posted' || status === 'received') return 'Completed'
  return 'Pending'
}

function getPaymentStatusMeta(status) {
  const normalizedStatus = normalizePaymentStatus({ status })

  if (normalizedStatus === 'Completed') {
    return { label: 'Success', type: 'success', icon: CheckCircle2 }
  }

  if (normalizedStatus === 'Cancelled') {
    return { label: 'Cancelled', type: 'cancelled', icon: XCircle }
  }

  if (normalizedStatus === 'Reversed') {
    return { label: 'Reversed', type: 'draft', icon: RefreshCw }
  }

  if (normalizedStatus === 'Failed') {
    return { label: 'Failed', type: 'failed', icon: XCircle }
  }

  return { label: 'Pending', type: 'pending', icon: CalendarDays }
}

function PaymentStatusBadge({ status }) {
  const meta = getPaymentStatusMeta(status)
  return <StatusBadge type={meta.type} icon={meta.icon}>{meta.label}</StatusBadge>
}

function formatCompactPaymentCurrency(value) {
  const amount = Number(value || 0)
  const absoluteAmount = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''

  if (absoluteAmount >= 10000000) {
    return `${sign}₹${(absoluteAmount / 10000000).toFixed(1)} Cr`
  }

  if (absoluteAmount >= 100000) {
    return `${sign}₹${(absoluteAmount / 100000).toFixed(1)} L`
  }

  return formatCurrency(amount)
}

function normalizeInvoiceStatus(value) {
  const status = String(value || '').trim().toLowerCase()

  if (status === 'draft' || status === 'sent' || status === 'unpaid') return 'Unpaid'
  if (status === 'partially paid' || status === 'partial') return 'Partial'
  if (status === 'paid') return 'Paid'
  if (status === 'overdue') return 'Overdue'
  if (status === 'cancelled' || status === 'canceled') return 'Cancelled'
  return value ? String(value).trim() : 'Unpaid'
}

function getInvoiceStatusMeta(status) {
  const normalizedStatus = normalizeInvoiceStatus(status)

  if (normalizedStatus === 'Paid') return { label: 'Paid', type: 'success', icon: CheckCircle2 }
  if (normalizedStatus === 'Partial') return { label: 'Partial', type: 'received', icon: CreditCard }
  if (normalizedStatus === 'Unpaid') return { label: 'Unpaid', type: 'pending', icon: CalendarDays }
  if (normalizedStatus === 'Overdue') return { label: 'Overdue', type: 'failed', icon: AlertTriangle }
  if (normalizedStatus === 'Cancelled') return { label: 'Cancelled', type: 'cancelled', icon: XCircle }
  return { label: normalizedStatus, type: 'info', icon: FileText }
}

function InvoiceStatusBadge({ status }) {
  const meta = getInvoiceStatusMeta(status)
  return <StatusBadge type={meta.type} icon={meta.icon}>{meta.label}</StatusBadge>
}

function isWithinDateRange(dateValue, range, customRange = {}) {
  if (!dateValue || range === 'all') {
    return true
  }

  const paymentDate = new Date(`${dateValue}T00:00:00`)
  if (Number.isNaN(paymentDate.getTime())) {
    return true
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  if (range === 'today') {
    return paymentDate.getTime() === today.getTime()
  }

  if (range === 'last7' || range === 'last30') {
    const days = range === 'last7' ? 7 : 30
    const startDate = new Date(today)
    startDate.setDate(today.getDate() - days + 1)
    return paymentDate >= startDate && paymentDate <= today
  }

  if (range === 'month') {
    return dateValue.startsWith(today.toISOString().slice(0, 7))
  }

  if (range === 'custom') {
    const from = customRange.from ? new Date(`${customRange.from}T00:00:00`) : null
    const to = customRange.to ? new Date(`${customRange.to}T23:59:59`) : null
    if (from && paymentDate < from) return false
    if (to && paymentDate > to) return false
  }

  return true
}

function escapeCsvValue(value) {
  const textValue = String(value ?? '')
  return /[",\n]/.test(textValue) ? `"${textValue.replaceAll('"', '""')}"` : textValue
}

function exportPaymentsToCsv(rows, fileName) {
  const headers = ['Payment No', 'Payment Date', 'Customer', 'Invoice', 'Invoice Status', 'Amount', 'Method', 'Reference', 'Payment Status', 'Created By']
  const lines = rows.map((payment) => [
    paymentNumberFrom(payment),
    payment.paymentDate,
    payment.partyName,
    payment.invoiceNumber,
    getInvoiceStatusMeta(payment.invoiceStatus).label,
    payment.amount,
    payment.paymentMethod,
    payment.referenceNumber,
    getPaymentStatusMeta(payment.status).label,
    payment.createdBy,
  ].map(escapeCsvValue).join(','))
  const blob = new Blob([[headers.map(escapeCsvValue).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  URL.revokeObjectURL(url)
}

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function sanitizeFileName(value) {
  return String(value || 'Receipt')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

async function copyToClipboard(value) {
  const text = String(value || '').trim()
  if (!text) return false

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return true
  }

  if (typeof document === 'undefined') return false

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.top = '-1000px'
  document.body.appendChild(textarea)
  textarea.select()

  try {
    return document.execCommand('copy')
  } finally {
    document.body.removeChild(textarea)
  }
}

function getGeneratedTimestamp() {
  return new Date().toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatReceiptCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

function formatReceiptDate(value) {
  if (!value) return 'N/A'

  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) {
    return formatDate(value) || 'N/A'
  }

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).replaceAll(' ', '-')
}

function getReceiptCompanyLines() {
  return [
    RECEIPT_COMPANY_PROFILE.address,
    RECEIPT_COMPANY_PROFILE.email ? `Email: ${RECEIPT_COMPANY_PROFILE.email}` : '',
    RECEIPT_COMPANY_PROFILE.phone ? `Phone: ${RECEIPT_COMPANY_PROFILE.phone}` : '',
    RECEIPT_COMPANY_PROFILE.gstNumber ? `GST: ${RECEIPT_COMPANY_PROFILE.gstNumber}` : '',
  ].filter(Boolean)
}

function getInvoiceReceiptStatusClass(status) {
  const normalizedStatus = normalizeInvoiceStatus(status)
  if (normalizedStatus === 'Paid') return 'badge-green'
  if (normalizedStatus === 'Partial') return 'badge-amber'
  return 'badge-red'
}

function getPaymentReceiptStatusClass(status) {
  const normalizedStatus = normalizePaymentStatus({ status })
  if (normalizedStatus === 'Completed') return 'badge-green'
  if (normalizedStatus === 'Pending') return 'badge-amber'
  return 'badge-red'
}

function wrapSvgText(value, maxLength = 44, maxLines = 2) {
  const words = String(value || '-')
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => {
      if (word.length <= maxLength) return [word]
      const chunks = []
      for (let index = 0; index < word.length; index += maxLength) {
        chunks.push(word.slice(index, index + maxLength))
      }
      return chunks
    })
  const lines = []
  let currentLine = ''

  words.forEach((word) => {
    const nextLine = currentLine ? `${currentLine} ${word}` : word
    if (nextLine.length > maxLength && currentLine) {
      lines.push(currentLine)
      currentLine = word
      return
    }

    currentLine = nextLine
  })

  if (currentLine) {
    lines.push(currentLine)
  }

  const visibleLines = lines.slice(0, maxLines)
  if (lines.length > maxLines) {
    visibleLines[maxLines - 1] = `${visibleLines[maxLines - 1].slice(0, Math.max(0, maxLength - 1)).trim()}...`
  }

  return visibleLines.length > 0 ? visibleLines : ['-']
}

function renderSvgMultilineText(value, x, y, options = {}) {
  const {
    maxLength = 44,
    maxLines = 2,
    lineHeight = 18,
    className = 'value',
    anchor = 'start',
  } = options
  const lines = wrapSvgText(value, maxLength, maxLines)

  return `
    <text x="${x}" y="${y}" class="${className}" text-anchor="${anchor}">
      ${lines.map((line, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`).join('')}
    </text>
  `
}

function renderReceiptInfoCell(label, value, x, y, width, options = {}) {
  const { maxLength = 30, valueClass = 'cell-value', badgeClass = '', badgeTextClass = 'badge-text' } = options
  return `
    <g>
      <text x="${x}" y="${y}" class="cell-label">${escapeXml(label)}</text>
      ${badgeClass
        ? `<rect x="${x}" y="${y + 12}" width="${Math.min(width - 16, 112)}" height="26" rx="13" class="${badgeClass}"/><text x="${x + Math.min(width - 16, 112) / 2}" y="${y + 30}" class="${badgeTextClass}" text-anchor="middle">${escapeXml(value || '-')}</text>`
        : renderSvgMultilineText(value, x, y + 25, { maxLength, maxLines: 2, lineHeight: 17, className: valueClass })}
    </g>
  `
}

function buildReceiptSvg({ payment, invoice, metrics, generatedBy }) {
  const paymentStatus = getPaymentStatusMeta(payment.status).label
  const invoiceStatus = getInvoiceStatusMeta(payment.invoiceStatus).label
  const receiptNumber = paymentNumberFrom(payment)
  const invoiceNumber = getInvoiceNumber(payment, invoice)
  const generatedOn = getGeneratedTimestamp()
  const companyLines = getReceiptCompanyLines()
  const invoiceDate = formatReceiptDate(invoice?.invoiceDate || payment.invoiceDate || payment.paymentDate)
  const remainingBalanceTone = Number(metrics.outstandingAfter || 0) > 0 ? 'summary-balance-open' : 'summary-balance-paid'
  const summaryRows = [
    ['Invoice Total', formatReceiptCurrency(metrics.invoiceTotal), ''],
    ['Previous Payments', formatReceiptCurrency(metrics.previousPayments), ''],
    ['Current Payment', formatReceiptCurrency(payment.amount), 'summary-current'],
    ['Remaining Balance', formatReceiptCurrency(metrics.outstandingAfter), remainingBalanceTone],
  ]

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${PDF_CANVAS_WIDTH}" height="${PDF_CANVAS_HEIGHT}" viewBox="0 0 ${PDF_CANVAS_WIDTH} ${PDF_CANVAS_HEIGHT}">
      <style>
        .page { fill: #ffffff; }
        .sheet { fill: #ffffff; stroke: #d6dde8; stroke-width: 1; }
        .muted-bg { fill: #f8fafc; }
        .header-card { fill: #ffffff; stroke: #e2e8f0; stroke-width: 1; }
        .section-card { fill: #ffffff; stroke: #dbe3ef; stroke-width: 1; }
        .soft-border { stroke: #e7edf5; stroke-width: 1; }
        .brand-title { fill: #0f172a; font: 800 18px Arial, sans-serif; }
        .brand-subtitle { fill: #475569; font: 800 12px Arial, sans-serif; }
        .company-line { fill: #64748b; font: 600 11px Arial, sans-serif; }
        .receipt-title { fill: #0f172a; font: 900 20px Arial, sans-serif; letter-spacing: .7px; }
        .receipt-meta-label { fill: #64748b; font: 800 11px Arial, sans-serif; letter-spacing: .5px; }
        .receipt-meta-value { fill: #111827; font: 800 12.5px Arial, sans-serif; }
        .section-title { fill: #0f172a; font: 900 14px Arial, sans-serif; letter-spacing: .6px; }
        .cell-label { fill: #64748b; font: 800 10.5px Arial, sans-serif; letter-spacing: .7px; text-transform: uppercase; }
        .cell-value { fill: #111827; font: 800 14.5px Arial, sans-serif; }
        .value { fill: #111827; font: 800 14.5px Arial, sans-serif; }
        .table-label { fill: #334155; font: 800 15px Arial, sans-serif; }
        .table-value { fill: #111827; font: 900 16.5px Arial, sans-serif; }
        .summary-current-bg { fill: #ecfdf5; stroke: #86efac; stroke-width: 1; }
        .summary-balance-open-bg { fill: #fff7ed; stroke: #fdba74; stroke-width: 1; }
        .summary-balance-paid-bg { fill: #ecfdf5; stroke: #86efac; stroke-width: 1; }
        .summary-current-text { fill: #047857; font: 900 17px Arial, sans-serif; }
        .summary-balance-open-text { fill: #c2410c; font: 900 17px Arial, sans-serif; }
        .summary-balance-paid-text { fill: #047857; font: 900 17px Arial, sans-serif; }
        .badge-green { fill: #dcfce7; stroke: #86efac; stroke-width: 1; }
        .badge-amber { fill: #fff7ed; stroke: #fdba74; stroke-width: 1; }
        .badge-red { fill: #fef2f2; stroke: #fca5a5; stroke-width: 1; }
        .badge-text-green { fill: #166534; font: 900 12px Arial, sans-serif; }
        .badge-text-amber { fill: #9a3412; font: 900 12px Arial, sans-serif; }
        .badge-text-red { fill: #b91c1c; font: 900 12px Arial, sans-serif; }
        .footer-note { fill: #475569; font: 800 12px Arial, sans-serif; }
        .footer { fill: #64748b; font: 650 11.5px Arial, sans-serif; }
        .logo-box { fill: #0f172a; }
        .logo-text { fill: #ffffff; font: 900 20px Arial, sans-serif; letter-spacing: 1px; }
      </style>

      <rect class="page" width="${PDF_CANVAS_WIDTH}" height="${PDF_CANVAS_HEIGHT}"/>
      <rect x="48" y="42" width="698" height="1038" rx="10" class="sheet"/>

      <g>
        <rect x="72" y="70" width="360" height="88" rx="8" class="header-card"/>
        <rect x="92" y="86" width="52" height="52" rx="11" class="logo-box"/>
        <text x="118" y="120" text-anchor="middle" class="logo-text">IMS</text>
        ${renderSvgMultilineText(RECEIPT_COMPANY_PROFILE.name || RECEIPT_COMPANY_NAME, 160, 94, { maxLength: 30, maxLines: 2, lineHeight: 18, className: 'brand-title' })}
        <text x="160" y="136" class="brand-subtitle">Inventory Management System</text>
        ${companyLines.slice(0, 1).map((line) => `<text x="160" y="151" class="company-line">${escapeXml(wrapSvgText(line, 38, 1)[0])}</text>`).join('')}

        <rect x="454" y="70" width="268" height="88" rx="8" class="header-card"/>
        <text x="588" y="94" text-anchor="middle" class="receipt-title">CUSTOMER PAYMENT</text>
        <text x="588" y="118" text-anchor="middle" class="receipt-title">RECEIPT</text>
        <text x="474" y="140" class="receipt-meta-label">Receipt No:</text>
        ${renderSvgMultilineText(receiptNumber, 722, 140, { maxLength: 26, maxLines: 1, className: 'receipt-meta-value', anchor: 'end' })}
        <text x="474" y="156" class="receipt-meta-label">Receipt Date:</text>
        <text x="722" y="156" text-anchor="end" class="receipt-meta-value">${escapeXml(formatReceiptDate(payment.paymentDate))}</text>
      </g>

      <line x1="72" y1="178" x2="722" y2="178" class="soft-border"/>

      <text x="72" y="214" class="section-title">CUSTOMER INFORMATION</text>
      <rect x="72" y="232" width="650" height="118" rx="8" class="muted-bg soft-border"/>
      <line x1="397" y1="232" x2="397" y2="350" class="soft-border"/>
      <line x1="72" y1="291" x2="722" y2="291" class="soft-border"/>
      ${renderReceiptInfoCell('Customer Name', payment.partyName || 'Customer', 94, 258, 260, { maxLength: 34 })}
      ${renderReceiptInfoCell('Invoice Number', invoiceNumber, 419, 258, 230, { maxLength: 26 })}
      ${renderReceiptInfoCell('Invoice Date', invoiceDate, 94, 317, 260, { maxLength: 22 })}
      ${renderReceiptInfoCell('Invoice Status', invoiceStatus, 419, 317, 230, {
        badgeClass: getInvoiceReceiptStatusClass(invoiceStatus),
        badgeTextClass: getInvoiceReceiptStatusClass(invoiceStatus).replace('badge-', 'badge-text-'),
      })}

      <text x="72" y="396" class="section-title">PAYMENT SUMMARY</text>
      <rect x="72" y="414" width="650" height="224" rx="8" fill="#ffffff" class="soft-border"/>
      ${summaryRows.map(([label, value, tone], index) => {
        const y = 414 + (index * 56)
        const rowClass = tone ? `${tone}-bg` : ''
        const valueClass = tone ? `${tone}-text` : 'table-value'
        return `
          ${rowClass ? `<rect x="84" y="${y + 8}" width="626" height="40" rx="6" class="${rowClass}"/>` : ''}
          ${index > 0 ? `<line x1="92" y1="${y}" x2="702" y2="${y}" class="soft-border"/>` : ''}
          <text x="104" y="${y + 35}" class="table-label">${escapeXml(label)}</text>
          <text x="692" y="${y + 35}" text-anchor="end" class="${valueClass}">${escapeXml(value)}</text>
        `
      }).join('')}

      <text x="72" y="684" class="section-title">PAYMENT INFORMATION</text>
      <rect x="72" y="702" width="650" height="102" rx="8" class="muted-bg soft-border"/>
      <line x1="288" y1="702" x2="288" y2="804" class="soft-border"/>
      <line x1="505" y1="702" x2="505" y2="804" class="soft-border"/>
      ${renderReceiptInfoCell('Payment Method', payment.paymentMethod || '-', 94, 730, 170, { maxLength: 20 })}
      ${renderReceiptInfoCell('Reference Number', payment.referenceNumber || 'N/A', 310, 730, 170, { maxLength: 22 })}
      ${renderReceiptInfoCell('Payment Status', paymentStatus, 527, 730, 170, {
        badgeClass: getPaymentReceiptStatusClass(payment.status),
        badgeTextClass: getPaymentReceiptStatusClass(payment.status).replace('badge-', 'badge-text-'),
      })}

      <line x1="72" y1="852" x2="722" y2="852" class="soft-border"/>
      <text x="72" y="880" class="footer-note">This receipt is system generated and does not require a signature.</text>
      <text x="72" y="916" class="footer">Generated On: ${escapeXml(generatedOn)}</text>
      <text x="72" y="939" class="footer">Generated By: ${escapeXml(generatedBy || 'System')}</text>
      <text x="722" y="939" text-anchor="end" class="footer">System: ${escapeXml(RECEIPT_SYSTEM_NAME)}</text>
    </svg>
  `
}

function getImageSizeFromDataUrl(dataUrl) {
  const [, base64 = ''] = dataUrl.split(',')
  const binary = atob(base64)
  return binary
}

function buildSingleImagePdf(jpegDataUrl) {
  const imageBinary = getImageSizeFromDataUrl(jpegDataUrl)
  const contentStream = `q\n${PDF_PAGE_WIDTH} 0 0 ${PDF_PAGE_HEIGHT} 0 0 cm\n/Im1 Do\nQ\n`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_WIDTH} ${PDF_PAGE_HEIGHT}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>`,
    `<< /Type /XObject /Subtype /Image /Width ${PDF_CANVAS_WIDTH} /Height ${PDF_CANVAS_HEIGHT} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imageBinary.length} >>\nstream\n${imageBinary}\nendstream`,
    `<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream`,
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = [0]

  objects.forEach((object, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  })

  const xrefOffset = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`

  const bytes = new Uint8Array(pdf.length)
  for (let index = 0; index < pdf.length; index += 1) {
    bytes[index] = pdf.charCodeAt(index) & 0xff
  }

  return new Blob([bytes], { type: 'application/pdf' })
}

async function renderSvgToJpegDataUrl(svgMarkup) {
  const image = new Image()
  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)

  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = reject
      image.src = url
    })

    const canvas = document.createElement('canvas')
    canvas.width = PDF_CANVAS_WIDTH
    canvas.height = PDF_CANVAS_HEIGHT
    const context = canvas.getContext('2d')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.96)
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function downloadPaymentReceiptPdf({ payment, invoice, allPayments, generatedBy }) {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('PDF generation is only available in the browser.')
  }

  const metrics = getReceiptAllocationMetrics(payment, invoice, allPayments)
  const svgMarkup = buildReceiptSvg({ payment, invoice, metrics, generatedBy })
  const jpegDataUrl = await renderSvgToJpegDataUrl(svgMarkup)
  const pdfBlob = buildSingleImagePdf(jpegDataUrl)
  const url = URL.createObjectURL(pdfBlob)
  const anchor = document.createElement('a')
  const receiptNumber = sanitizeFileName(paymentNumberFrom(payment))
  anchor.href = url
  anchor.download = `Customer-Payment-Receipt-${receiptNumber}.pdf`
  anchor.click()
  URL.revokeObjectURL(url)
}

function getPaymentLoadErrorMessage(message) {
  const rawMessage = String(message || '').trim()

  if (!rawMessage) {
    return 'Unable to load payment data right now.'
  }

  if (/unknown column|unknown table|sql|mysql|database|exception|stack|system\.|microsoft\./i.test(rawMessage)) {
    return 'Unable to load payment data right now.'
  }

  return rawMessage
}

function getInvoiceId(invoice) {
  return String(invoice?.invoiceId || invoice?.id || '')
}

function getInvoiceNumber(payment, invoice) {
  return payment.invoiceNumber || invoice?.invoiceNumber || (payment.invoiceId ? `INV-${String(payment.invoiceId).padStart(3, '0')}` : 'Not applied')
}

function getInvoiceMetrics(payment, invoice) {
  const invoiceTotal = Number(payment.invoiceAmount || invoice?.totalAmount || 0)
  const outstandingAfter = Number(payment.outstandingAfter || invoice?.balanceAmount || 0)
  const outstandingBefore = Number(payment.outstandingBefore || outstandingAfter + Number(payment.amount || 0))

  return {
    invoiceTotal,
    alreadyPaid: Math.max(0, invoiceTotal - Number(invoice?.balanceAmount || 0)),
    outstandingBefore,
    outstandingAfter: Math.max(0, outstandingAfter),
  }
}

function getPaymentSequenceValue(payment) {
  const rawId = payment?.paymentId ?? payment?.id
  const numericId = Number(rawId)
  if (Number.isFinite(numericId) && numericId > 0) {
    return numericId
  }

  const paymentNumberMatch = String(paymentNumberFrom(payment)).match(/(\d+)(?!.*\d)/)
  return paymentNumberMatch ? Number(paymentNumberMatch[1]) : 0
}

function getPaymentSortKey(payment) {
  return [
    payment?.createdAt || payment?.paymentDate || '',
    payment?.paymentDate || '',
    String(getPaymentSequenceValue(payment)).padStart(12, '0'),
    paymentNumberFrom(payment),
  ].join('|')
}

function isSameInvoicePayment(payment, selectedPayment, invoice) {
  const selectedInvoiceId = String(selectedPayment?.invoiceId || invoice?.invoiceId || invoice?.id || '').trim()
  const paymentInvoiceId = String(payment?.invoiceId || '').trim()

  if (selectedInvoiceId && paymentInvoiceId) {
    return paymentInvoiceId === selectedInvoiceId
  }

  const selectedInvoiceNumber = getInvoiceNumber(selectedPayment, invoice)
  const paymentInvoiceNumber = getInvoiceNumber(payment, null)
  return selectedInvoiceNumber !== 'Not applied' && paymentInvoiceNumber === selectedInvoiceNumber
}

function isEffectiveReceiptPayment(payment) {
  const status = normalizePaymentStatus(payment)
  return status !== 'Cancelled' && status !== 'Failed' && status !== 'Reversed'
}

function getReceiptAllocationMetrics(payment, invoice, allPayments = []) {
  const baseMetrics = getInvoiceMetrics(payment, invoice)
  const selectedSortKey = getPaymentSortKey(payment)
  const selectedRowId = getPaymentRowId(payment)
  const previousPayments = allPayments
    .filter((candidate) => (
      getPaymentRowId(candidate) !== selectedRowId
      && isEffectiveReceiptPayment(candidate)
      && isSameInvoicePayment(candidate, payment, invoice)
      && getPaymentSortKey(candidate) < selectedSortKey
    ))
    .reduce((sum, candidate) => sum + Number(candidate.amount || 0), 0)
  const currentPayment = Number(payment.amount || 0)
  const outstandingAfter = Math.max(0, baseMetrics.invoiceTotal - previousPayments - currentPayment)

  return {
    ...baseMetrics,
    previousPayments,
    outstandingAfter,
  }
}

function getInvoicePaymentHistory(payment, invoice, allPayments = []) {
  return allPayments
    .filter((candidate) => isEffectiveReceiptPayment(candidate) && isSameInvoicePayment(candidate, payment, invoice))
    .sort((firstPayment, secondPayment) => getPaymentSortKey(firstPayment).localeCompare(getPaymentSortKey(secondPayment)))
}

function getBalanceTone(metrics, invoiceStatus) {
  if (Number(metrics.outstandingAfter || 0) <= 0) return 'paid'
  return normalizeInvoiceStatus(invoiceStatus) === 'Overdue' ? 'overdue' : 'partial'
}

function getPaymentProgressPercent(metrics, payment) {
  const invoiceTotal = Number(metrics.invoiceTotal || 0)
  if (invoiceTotal <= 0) return 0

  const paidAmount = Math.min(invoiceTotal, Number(metrics.previousPayments || 0) + Number(payment.amount || 0))
  return Math.round((paidAmount / invoiceTotal) * 100)
}

function readStoredPaymentColumns(storageKey) {
  try {
    if (typeof window === 'undefined') {
      return null
    }

    const storedValue = window.localStorage.getItem(storageKey)
    const parsedValue = storedValue ? JSON.parse(storedValue) : null
    if (!Array.isArray(parsedValue)) {
      return null
    }

    return parsedValue.filter(Boolean)
  } catch {
    return null
  }
}

function PaymentSummaryCard({ icon: Icon, label, value, helper }) {
  return (
    <StatisticsCard
      icon={Icon}
      label={label}
      value={value}
      helper={helper}
      className="payments-page__summary-card"
    />
  )
}

function DetailItem({ label, value, wide = false }) {
  return (
    <div className={`payment-detail-item ${wide ? 'payment-detail-item--wide' : ''}`.trim()}>
      <dt>{label}</dt>
      <dd>{value || '-'}</dd>
    </div>
  )
}

function PaymentDetailsDrawer({ payment, invoice, allPayments = [], onClose, onPrint, onDownloadReceipt, onOpenInvoice }) {
  const [activePayment, setActivePayment] = useState(payment)
  const [copiedKey, setCopiedKey] = useState('')

  useEffect(() => {
    setActivePayment(payment)
  }, [payment])

  useEffect(() => {
    if (!copiedKey) return undefined

    const timeoutId = window.setTimeout(() => {
      setCopiedKey('')
    }, 1200)

    return () => window.clearTimeout(timeoutId)
  }, [copiedKey])

  const status = normalizePaymentStatus(activePayment)
  const invoiceStatus = normalizeInvoiceStatus(activePayment.invoiceStatus)
  const metrics = getReceiptAllocationMetrics(activePayment, invoice, allPayments)
  const paymentHistory = getInvoicePaymentHistory(activePayment, invoice, allPayments)
  const balanceTone = getBalanceTone(metrics, invoiceStatus)
  const progressPercent = getPaymentProgressPercent(metrics, activePayment)
  const invoiceTotal = Number(metrics.invoiceTotal || 0)
  const paidAmount = Math.max(0, Math.min(invoiceTotal, invoiceTotal - Number(metrics.outstandingAfter || 0)))
  const timelineTotalCollected = paymentHistory.reduce((sum, historyPayment) => sum + Number(historyPayment.amount || 0), 0)
  const activePaymentRowId = getPaymentRowId(activePayment)
  const invoiceNumber = getInvoiceNumber(activePayment, invoice)
  const referenceNumber = activePayment.referenceNumber || ''
  const paymentSummaryRows = [
    { label: 'Invoice Total', value: formatCurrency(metrics.invoiceTotal) },
    { label: 'Previous Payments', value: formatCurrency(metrics.previousPayments) },
    { label: 'Current Payment', value: formatCurrency(activePayment.amount), emphasis: true },
    { label: 'Remaining Balance', value: formatCurrency(metrics.outstandingAfter), strong: true, tone: balanceTone },
  ]
  const handleCopy = async (value, key) => {
    try {
      const didCopy = await copyToClipboard(value)
      if (didCopy) {
        setCopiedKey(key)
        showToast({ type: 'success', title: 'Receipt', message: 'Copied to clipboard' })
      }
    } catch {
      showToast({ type: 'error', title: 'Receipt', message: 'Unable to copy value.' })
    }
  }

  return (
    <div className="payment-drawer" role="dialog" aria-modal="true" aria-labelledby="payment-drawer-title">
      <button type="button" className="payment-drawer__backdrop" aria-label="Close payment details" onClick={onClose} />
      <aside className="payment-drawer__panel">
        <header className="payment-drawer__header">
          <div className="payment-drawer__title-group">
            <p className="payment-drawer__eyebrow">Receipt</p>
            <h2 id="payment-drawer-title">{paymentNumberFrom(activePayment)}</h2>
            <div className="payment-drawer__header-meta">
              <PaymentStatusBadge status={status} />
              <span>{formatDate(activePayment.paymentDate)}</span>
            </div>
          </div>
          <button type="button" className="button button-secondary payment-drawer__close" onClick={onClose} aria-label="Close payment details">
            <X size={17} />
          </button>
        </header>

        <section className="payment-drawer__summary-card" aria-label="Payment summary">
          <div className="payment-drawer__summary-main">
            <div>
              <h3>
                <span>{paymentNumberFrom(activePayment)}</span>
                <button
                  type="button"
                  className={`payment-copy-button ${copiedKey === 'payment-number' ? 'is-copied' : ''}`.trim()}
                  onClick={() => handleCopy(paymentNumberFrom(activePayment), 'payment-number')}
                  aria-label="Copy payment number"
                  title={copiedKey === 'payment-number' ? 'Copied' : 'Copy payment number'}
                >
                  <Copy size={13} />
                </button>
              </h3>
              <div className="payment-drawer__summary-meta">
                <PaymentStatusBadge status={status} />
                <span>{formatDate(activePayment.paymentDate)}</span>
              </div>
            </div>
            <strong>{formatCurrency(activePayment.amount)}</strong>
          </div>
          <div className="payment-drawer__summary-customer">
            <span>Customer</span>
            <strong>{activePayment.partyName || 'Customer'}</strong>
          </div>
        </section>

        <div className="payment-drawer__content">
          <section className="payment-drawer__finance-card" aria-label="Financial summary">
            <div className="payment-drawer__section-header">
              <h3>Financial Summary</h3>
              <InvoiceStatusBadge status={invoiceStatus} />
            </div>

            <div className="payment-drawer__progress">
              <div className="payment-drawer__progress-copy">
                <span>Payment Progress</span>
              </div>
              <div className={`payment-drawer__progress-track payment-drawer__progress-track--${balanceTone}`} aria-label={`Payment progress ${progressPercent}%`}>
                <span style={{ width: `${progressPercent}%` }} />
              </div>
              <div className="payment-drawer__progress-values">
                <span>Paid <strong>{formatCurrency(paidAmount)}</strong></span>
                <span>Remaining <strong>{formatCurrency(metrics.outstandingAfter)}</strong></span>
              </div>
            </div>

            <div className="payment-receipt__summary" aria-label="Payment allocation summary">
              {paymentSummaryRows.map((row) => (
                <div
                  key={row.label}
                  className={[
                    'payment-receipt__summary-row',
                    row.emphasis ? 'payment-receipt__summary-row--emphasis' : '',
                    row.strong ? 'payment-receipt__summary-row--strong' : '',
                    row.tone ? `payment-receipt__summary-row--${row.tone}` : '',
                  ].filter(Boolean).join(' ')}
                >
                  <span>{row.label}</span>
                  <strong>{row.value}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="payment-drawer__section payment-drawer__section--compact">
            <div className="payment-drawer__section-header">
              <h3>Payment Information</h3>
              <span className="payment-drawer__invoice-actions">
                <button type="button" className="payment-drawer__invoice-link" onClick={() => onOpenInvoice?.(activePayment, invoice)}>
                  {invoiceNumber}
                </button>
                <button
                  type="button"
                  className={`payment-copy-button ${copiedKey === 'invoice-number' ? 'is-copied' : ''}`.trim()}
                  onClick={() => handleCopy(invoiceNumber, 'invoice-number')}
                  aria-label="Copy invoice number"
                  title={copiedKey === 'invoice-number' ? 'Copied' : 'Copy invoice number'}
                >
                  <Copy size={13} />
                </button>
              </span>
            </div>
            <dl className="payment-info-inline">
              <DetailItem label="Method" value={activePayment.paymentMethod || 'Not Provided'} />
              <DetailItem
                label="Reference Number"
                value={referenceNumber ? (
                  <span className="payment-detail-copy-value">
                    <span>{referenceNumber}</span>
                    <button
                      type="button"
                      className={`payment-copy-button ${copiedKey === 'reference-number' ? 'is-copied' : ''}`.trim()}
                      onClick={() => handleCopy(referenceNumber, 'reference-number')}
                      aria-label="Copy reference number"
                      title={copiedKey === 'reference-number' ? 'Copied' : 'Copy reference number'}
                    >
                      <Copy size={13} />
                    </button>
                  </span>
                ) : 'Not Provided'}
              />
              <DetailItem label="Notes" value={activePayment.notes || 'No Notes Available'} wide />
            </dl>
          </section>

          <section className="payment-drawer__section payment-drawer__timeline-card">
            <div className="payment-drawer__timeline-header">
              <div>
                <h3>Payment History</h3>
                <span>{paymentHistory.length} Payment{paymentHistory.length === 1 ? '' : 's'} Recorded</span>
              </div>
              <strong>Total Collected: {formatCurrency(timelineTotalCollected)}</strong>
            </div>
            {paymentHistory.length > 0 ? (
              <ol className="payment-drawer__timeline-list">
                {paymentHistory.map((historyPayment) => {
                  const historyPaymentRowId = getPaymentRowId(historyPayment)
                  const isActiveTimelinePayment = historyPaymentRowId === activePaymentRowId

                  return (
                    <li key={historyPaymentRowId} className={isActiveTimelinePayment ? 'is-active' : ''}>
                      <span aria-hidden="true" />
                      <button type="button" onClick={() => setActivePayment(historyPayment)} aria-current={isActiveTimelinePayment ? 'true' : undefined}>
                        <strong>{paymentNumberFrom(historyPayment)}</strong>
                        <span className="payment-drawer__timeline-amount">{formatCurrency(historyPayment.amount)}</span>
                        <time>{formatDate(historyPayment.paymentDate || historyPayment.createdAt)}</time>
                      </button>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <div className="payment-drawer__empty-state">
                No Previous Payments
              </div>
            )}
          </section>
        </div>

        <footer className="payment-drawer__footer">
          <p className="payment-drawer__recorded-line">
            Recorded on {formatDate(activePayment.createdAt || activePayment.paymentDate)} by {activePayment.createdBy || 'System'}
          </p>
          <div className="payment-drawer__actions">
            <button type="button" className="button button-secondary" onClick={() => onDownloadReceipt(activePayment)}>
              <FileText size={16} />
              Download PDF
            </button>
            <button type="button" className="button button-primary" onClick={() => onPrint([activePayment])}>
              <Printer size={16} />
              Print Receipt
            </button>
          </div>
        </footer>
      </aside>
    </div>
  )
}

// Kept briefly as a rollback reference while this drawer UX is being verified.
function LegacyPaymentDetailsDrawer({ payment, invoice, onClose, onPrint, onExport }) {
  const status = normalizePaymentStatus(payment)
  const invoiceStatus = normalizeInvoiceStatus(payment.invoiceStatus)
  const metrics = getInvoiceMetrics(payment, invoice)
  const allocationRows = [
    { label: 'Invoice total', value: formatCurrency(metrics.invoiceTotal) },
    { label: 'Outstanding before', value: formatCurrency(metrics.outstandingBefore) },
    { label: 'Applied amount', value: formatCurrency(payment.amount) },
    { label: 'Outstanding after', value: formatCurrency(metrics.outstandingAfter) },
  ]

  return (
    <div className="payment-drawer" role="dialog" aria-modal="true" aria-labelledby="payment-drawer-title">
      <button type="button" className="payment-drawer__backdrop" aria-label="Close payment details" onClick={onClose} />
      <aside className="payment-drawer__panel">
        <header className="payment-drawer__header">
          <div>
            <p className="payment-drawer__eyebrow">Receipt</p>
            <h2 id="payment-drawer-title">{paymentNumberFrom(payment)}</h2>
            <p>{payment.partyName || 'Customer'} · {formatDate(payment.paymentDate)}</p>
          </div>
          <button type="button" className="button button-secondary payment-drawer__close" onClick={onClose} aria-label="Close payment details">
            <X size={17} />
          </button>
        </header>

        <div className="payment-drawer__amount">
          <span>Payment amount</span>
          <strong>{formatCurrency(payment.amount)}</strong>
          <PaymentStatusBadge status={status} />
        </div>

        <section className="payment-drawer__section">
          <div className="payment-drawer__section-header">
            <h3>Payment Details</h3>
          </div>
          <dl className="payment-drawer__definition-list">
            <DetailItem label="Method" value={payment.paymentMethod} />
            <DetailItem label="Payment Status" value={getPaymentStatusMeta(status).label} />
            <DetailItem label="Reference" value={payment.referenceNumber || 'Not provided'} />
            <DetailItem label="Created By" value={payment.createdBy || 'System'} />
            <DetailItem label="Created Date" value={formatDate(payment.createdAt || payment.paymentDate)} />
          </dl>
        </section>

        <section className="payment-drawer__section">
          <div className="payment-drawer__section-header">
            <h3>Customer Details</h3>
          </div>
          <dl className="payment-drawer__definition-list">
            <DetailItem label="Customer" value={payment.partyName} />
            <DetailItem label="Invoice" value={getInvoiceNumber(payment, invoice)} />
            <DetailItem label="Invoice Status" value={invoiceStatus} />
          </dl>
        </section>

        <section className="payment-drawer__section">
          <div className="payment-drawer__section-header">
            <h3>Invoice Allocations</h3>
          </div>
          <div className="payment-drawer__allocation-list">
            {allocationRows.map((row) => (
              <div key={row.label}>
                <span>{row.label}</span>
                <strong>{row.value}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="payment-drawer__section">
          <div className="payment-drawer__section-header">
            <h3>Audit History</h3>
          </div>
          <ol className="payment-drawer__timeline">
            <li>
              <span />
              <div>
                <strong>Payment recorded</strong>
                <p>{formatDate(payment.createdAt || payment.paymentDate)} by {payment.createdBy || 'System'}</p>
              </div>
            </li>
            {status === 'Cancelled' ? (
              <li>
                <span />
                <div>
                  <strong>Payment voided</strong>
                  <p>{formatDate(payment.cancelledAt)} · {payment.cancellationReason || 'No reason recorded'}</p>
                </div>
              </li>
            ) : null}
          </ol>
        </section>

        <footer className="payment-drawer__footer">
          <button type="button" className="button button-secondary" onClick={() => onExport([payment])}>
            <Download size={16} />
            Download Receipt
          </button>
          <button type="button" className="button button-primary" onClick={() => onPrint([payment])}>
            <Printer size={16} />
            Print Receipt
          </button>
        </footer>
      </aside>
    </div>
  )
}

function PaymentEditModal({ payment, invoice, onSubmit, onClose, isSubmitting }) {
  const [formData, setFormData] = useState({
    amount: String(payment.amount || ''),
    paymentMethod: payment.paymentMethod || 'Bank Transfer',
    referenceNumber: payment.referenceNumber || '',
    notes: payment.notes || '',
  })
  const [touched, setTouched] = useState({})
  const metrics = getInvoiceMetrics(payment, invoice)
  const editableOutstanding = metrics.outstandingAfter + Number(payment.amount || 0)

  const errors = {
    amount:
      getNumberError(formData.amount, 'Amount', { allowZero: false }) ||
      (Number(formData.amount) > editableOutstanding ? `Amount cannot exceed ${formatCurrency(editableOutstanding)}.` : ''),
    referenceNumber: formData.referenceNumber.length > 100 ? 'Reference number must be 100 characters or fewer.' : '',
    notes: formData.notes.length > 500 ? 'Notes must be 500 characters or fewer.' : '',
  }
  const isFormValid = Object.values(errors).every((value) => !value)

  function handleChange(event) {
    const { name, value } = event.target
    setFormData((currentValue) => ({ ...currentValue, [name]: value }))
  }

  function handleBlur(event) {
    setTouched((currentValue) => ({ ...currentValue, [event.target.name]: true }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    setTouched({ amount: true, referenceNumber: true, notes: true })

    if (!isFormValid || isSubmitting) {
      return
    }

    onSubmit(payment, formData)
  }

  return (
    <FormModal
      title="Edit Payment"
      subtitle="Update receipt values without changing the customer, invoice, or payment number."
      onClose={onClose}
    >
      <form className="payment-form payment-edit-form" onSubmit={handleSubmit}>
        <div className="payment-form__readonly-grid">
          <DetailItem label="Payment Number" value={paymentNumberFrom(payment)} />
          <DetailItem label="Customer" value={payment.partyName} />
          <DetailItem label="Invoice Number" value={getInvoiceNumber(payment, invoice)} />
        </div>

        <div className="form-grid">
          <CurrencyInput
            id="payment-edit-amount"
            name="amount"
            label="Amount"
            value={formData.amount}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.amount ? errors.amount : ''}
          />
          <SearchableSelect
            id="payment-edit-method"
            name="paymentMethod"
            label="Payment method"
            value={formData.paymentMethod}
            onChange={handleChange}
            options={PAYMENT_METHODS}
          />
          <InputField
            id="payment-edit-reference"
            name="referenceNumber"
            label="Reference number"
            value={formData.referenceNumber}
            maxLength={100}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.referenceNumber ? errors.referenceNumber : ''}
          />
          <InputField
            id="payment-edit-notes"
            name="notes"
            label="Notes"
            textarea
            rows={4}
            maxLength={500}
            className="field--full"
            value={formData.notes}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.notes ? errors.notes : ''}
          />
        </div>

        <div className="button-row payment-form__footer">
          <button type="submit" className="button button-primary" disabled={!isFormValid || isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
          <button type="button" className="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </button>
        </div>
      </form>
    </FormModal>
  )
}

function PaymentForm({
  type,
  partyLabel,
  parties,
  invoices,
  purchaseOrders,
  existingPayments,
  onSubmit,
  onCancel,
  isSubmitting,
}) {
  const isSupplier = type === 'supplier'
  const [formData, setFormData] = useState({
    partyId: '',
    invoiceId: '',
    poId: '',
    amount: '',
    paymentDate: getToday(),
    paymentMethod: 'Bank Transfer',
    referenceNumber: '',
    notes: '',
  })
  const [touched, setTouched] = useState({})

  const selectedInvoice = useMemo(
    () => invoices.find((invoice) => getInvoiceId(invoice) === String(formData.invoiceId)),
    [formData.invoiceId, invoices],
  )
  const invoiceTotal = Number(selectedInvoice?.totalAmount || 0)
  const alreadyPaid = Number(selectedInvoice?.paidAmount || 0)
  const outstandingBalance = Number(selectedInvoice?.balanceAmount || 0)
  const currentPayment = Number(formData.amount || 0)
  const balanceAfterPayment = Math.max(0, outstandingBalance - currentPayment)

  const normalizedReference = formData.referenceNumber.trim().toLowerCase()
  const duplicateReference =
    normalizedReference &&
    existingPayments.some((payment) =>
      payment.referenceNumber.trim().toLowerCase() === normalizedReference,
    )

  const errors = {
    partyId: getRequiredError(formData.partyId, partyLabel),
    invoiceId: !isSupplier ? getRequiredError(formData.invoiceId, 'Invoice') : '',
    poId: isSupplier ? getRequiredError(formData.poId, 'Purchase order') : '',
    amount:
      getNumberError(formData.amount, 'Amount', { allowZero: false }) ||
      (!isSupplier && selectedInvoice && Number(formData.amount) > outstandingBalance
        ? 'Amount cannot exceed outstanding balance.'
        : ''),
    paymentDate: getRequiredError(formData.paymentDate, 'Payment date'),
    referenceNumber:
      formData.referenceNumber.length > 100
        ? 'Reference number must be 100 characters or fewer.'
        : duplicateReference
          ? 'This reference number is already used.'
          : '',
    notes: formData.notes.length > 500 ? 'Notes must be 500 characters or fewer.' : '',
  }
  const isFormValid = Object.values(errors).every((value) => !value)

  const poOptions = useMemo(
    () => purchaseOrders.map((order) => ({
      value: order.poId || order.id,
      label: `${order.poNumber || `PO ${order.poId}`} - ${order.supplier || 'Supplier'} - ${formatCurrency(order.totalAmount)}`,
    })),
    [purchaseOrders],
  )

  const invoiceOptions = useMemo(
    () => invoices
      .filter((invoice) =>
        formData.partyId ? String(invoice.customerId) === String(formData.partyId) : true,
      )
      .map((invoice) => {
        const invoiceId = Number(invoice.invoiceId || invoice.id)

        return {
          value: invoiceId,
          label: `${invoice.invoiceNumber || `Invoice ${invoice.invoiceId || invoice.id}`} - ${invoice.customerName || invoice.customer || 'Customer'} - ${formatCurrency(invoice.balanceAmount)}`,
        }
      })
      .filter((option) => Number.isInteger(option.value) && option.value > 0),
    [formData.partyId, invoices],
  )

  function handleChange(event) {
    const { name, value } = event.target
    setFormData((currentValue) => ({ ...currentValue, [name]: value }))
  }

  function handlePartyChange(event) {
    const { value } = event.target
    setFormData((currentValue) => ({
      ...currentValue,
      partyId: value,
      invoiceId:
        !isSupplier &&
        currentValue.invoiceId &&
        !invoices.some((invoice) =>
          String(invoice.customerId) === String(value) &&
          getInvoiceId(invoice) === String(currentValue.invoiceId),
        )
          ? ''
          : currentValue.invoiceId,
    }))
  }

  function handleBlur(event) {
    setTouched((currentValue) => ({ ...currentValue, [event.target.name]: true }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    setTouched({
      partyId: true,
      invoiceId: true,
      poId: true,
      amount: true,
      paymentDate: true,
      referenceNumber: true,
      notes: true,
    })

    if (!isFormValid || isSubmitting) {
      return
    }

    onSubmit(formData)
  }

  return (
    <form className="payment-form" onSubmit={handleSubmit} autoComplete="off">
      <div className="payment-form__section">
        <div className="payment-form__section-header">
          
        </div>

        <div className="form-grid">
          <SearchableSelect
            id="payment-party"
            name="partyId"
            label={partyLabel}
            value={formData.partyId}
            onChange={handlePartyChange}
            onBlur={handleBlur}
            options={parties}
            placeholder={`Select ${partyLabel.toLowerCase()}`}
            error={errors.partyId}
            showError={touched.partyId}
          />

          {isSupplier ? (
            <SearchableSelect
              id="payment-po"
              name="poId"
              label="Purchase order"
              value={formData.poId}
              onChange={handleChange}
              onBlur={handleBlur}
              options={poOptions}
              placeholder="Select purchase order"
              error={errors.poId}
              showError={touched.poId}
            />
          ) : (
            <div className="payment-form__invoice-field">
              <SearchableSelect
                id="payment-invoice"
                name="invoiceId"
                label="Invoice"
                value={formData.invoiceId}
                onChange={handleChange}
                onBlur={handleBlur}
                options={invoiceOptions}
                placeholder="Select invoice"
                searchPlaceholder="Search invoices..."
                error={errors.invoiceId}
                showError={touched.invoiceId}
              />
              {selectedInvoice ? (
                <dl className="payment-form__invoice-metrics">
                  <div>
                    <dt>Invoice Total</dt>
                    <dd>{formatCurrency(invoiceTotal)}</dd>
                  </div>
                  <div>
                    <dt>Already Paid</dt>
                    <dd>{formatCurrency(alreadyPaid)}</dd>
                  </div>
                  <div>
                    <dt>Outstanding Balance</dt>
                    <dd>{formatCurrency(outstandingBalance)}</dd>
                  </div>
                </dl>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <div className="payment-form__section">
        <div className="payment-form__section-header">
          <h3>Payment details</h3>
        
        </div>

        <div className="form-grid">
          <CurrencyInput
            id="payment-amount"
            name="amount"
            label="Amount"
            value={formData.amount}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.amount ? errors.amount : ''}
          />

          <DatePicker
            id="payment-date"
            name="paymentDate"
            label="Payment date"
            icon={null}
            value={formData.paymentDate}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.paymentDate ? errors.paymentDate : ''}
          />

          <SearchableSelect
            id="payment-method"
            name="paymentMethod"
            label="Payment method"
            value={formData.paymentMethod}
            onChange={handleChange}
            onBlur={handleBlur}
            options={PAYMENT_METHODS}
          />

          <InputField
            id="payment-reference"
            name="referenceNumber"
            label="Reference number"
            value={formData.referenceNumber}
            maxLength={100}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.referenceNumber ? errors.referenceNumber : ''}
            
          />

          <InputField
            id="payment-notes"
            name="notes"
            label="Notes"
            textarea
            rows={3}
            maxLength={500}
            className="field--full"
            value={formData.notes}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.notes ? errors.notes : ''}
          />
        </div>
      </div>

      <dl className="payment-form__summary-panel">
        <div>
          <dt>Invoice Total</dt>
          <dd>{formatCurrency(invoiceTotal)}</dd>
        </div>
        <div>
          <dt>Already Paid</dt>
          <dd>{formatCurrency(alreadyPaid)}</dd>
        </div>
        <div>
          <dt>Current Payment</dt>
          <dd>{formatCurrency(currentPayment)}</dd>
        </div>
        <div>
          <dt>Balance After Payment</dt>
          <dd>{formatCurrency(balanceAfterPayment)}</dd>
        </div>
      </dl>

      <div className="button-row payment-form__footer">
        <button type="submit" className="button button-primary" disabled={!isFormValid || isSubmitting}>
          {isSubmitting ? 'Posting...' : 'Post Payment'}
        </button>
        <button type="button" className="button" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default function PaymentModule({
  type,
  title,
  subtitle,
  permissionKey,
  partyLabel,
  parties,
  fetchPayments,
  createPayment,
  updatePayment,
  deletePayment,
}) {
  const { hasPermission, user } = useAuth()
  const navigate = useNavigate()
  const isSupplier = type === 'supplier'
  const defaultVisiblePaymentColumns = isSupplier ? SUPPLIER_PAYMENT_BASE_COLUMNS : CUSTOMER_PAYMENT_BASE_COLUMNS
  const paymentColumnsStorageKey = isSupplier ? PAYMENT_COLUMNS_STORAGE_KEYS.supplier : PAYMENT_COLUMNS_STORAGE_KEYS.customer
  const [payments, setPayments] = useState([])
  const [invoices, setInvoices] = useState([])
  const [purchaseOrders, setPurchaseOrders] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [detailTarget, setDetailTarget] = useState(null)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [selectedPaymentIds, setSelectedPaymentIds] = useState([])
  const [visibleColumnKeys, setVisibleColumnKeys] = useState(() =>
    readStoredPaymentColumns(paymentColumnsStorageKey) ?? defaultVisiblePaymentColumns)
  const [isColumnMenuOpen, setIsColumnMenuOpen] = useState(false)
  const columnMenuRef = useRef(null)
  const columnButtonRef = useRef(null)

  const canCreate = hasPermission(permissionKey, 'create')
  const canEdit = Boolean(updatePayment) && (hasPermission(permissionKey, 'edit') || hasPermission(permissionKey, 'create'))
  const canDelete = hasPermission(permissionKey, 'delete')

  const invoiceById = useMemo(
    () => new Map(invoices.map((invoice) => [getInvoiceId(invoice), invoice])),
    [invoices],
  )

  const loadPayments = useCallback(async ({ updateLoading = true, isMounted = () => true } = {}) => {
    if (updateLoading) {
      setIsLoading(true)
    }
    setError('')

    try {
      const [paymentsResponse, purchaseOrdersResponse, invoicesResponse] = await Promise.all([
        fetchPayments(),
        isSupplier ? getPurchaseOrders() : Promise.resolve({ success: true, data: [] }),
        isSupplier ? Promise.resolve({ success: true, data: [] }) : getInvoices(),
      ])

      if (!isMounted()) {
        return
      }

      if (!paymentsResponse.success) {
        setError(getPaymentLoadErrorMessage(paymentsResponse.error || paymentsResponse.message))
        setPayments([])
        return
      }

      setPayments((paymentsResponse.data ?? []).map(withPaymentRowId))

      if (purchaseOrdersResponse.success) {
        setPurchaseOrders(purchaseOrdersResponse.data ?? [])
      } else if (isSupplier) {
        setError(getPaymentLoadErrorMessage(purchaseOrdersResponse.error || 'Unable to load purchase orders.'))
      }

      if (invoicesResponse.success) {
        setInvoices(invoicesResponse.data ?? [])
      } else if (!isSupplier) {
        setError(getPaymentLoadErrorMessage(invoicesResponse.error || 'Unable to load invoices.'))
      }
    } catch (loadError) {
      if (isMounted()) {
        setPayments([])
        setError(getPaymentLoadErrorMessage(loadError instanceof Error ? loadError.message : 'Unable to load payment data right now.'))
      }
    } finally {
      if (isMounted()) {
        setIsLoading(false)
      }
    }
  }, [fetchPayments, isSupplier])

  useEffect(() => {
    let isMounted = true
    loadPayments({ isMounted: () => isMounted })
    return () => {
      isMounted = false
    }
  }, [loadPayments])

  useEffect(() => {
    setVisibleColumnKeys(readStoredPaymentColumns(paymentColumnsStorageKey) ?? defaultVisiblePaymentColumns)
  }, [defaultVisiblePaymentColumns, paymentColumnsStorageKey])

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(paymentColumnsStorageKey, JSON.stringify(visibleColumnKeys))
      }
    } catch {
      // localStorage can be unavailable in restricted browsing modes.
    }
  }, [paymentColumnsStorageKey, visibleColumnKeys])

  useEffect(() => {
    const livePaymentIds = new Set(payments.map(getPaymentRowId))
    setSelectedPaymentIds((currentValue) =>
      currentValue.filter((paymentId) => livePaymentIds.has(paymentId)))
  }, [payments])

  useEffect(() => {
    function handlePointerDown(event) {
      if (!columnMenuRef.current?.contains(event.target)) {
        setIsColumnMenuOpen(false)
      }

    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [])

  const filteredPayments = useMemo(
    () => payments.filter((payment) => {
      const status = normalizePaymentStatus(payment)
      if (paymentFilter === 'success' && status !== 'Completed') return false
      if (paymentFilter === 'pending' && status !== 'Pending') return false
      if (paymentFilter === 'failed' && status !== 'Failed') return false
      if (paymentFilter === 'cancelled' && status !== 'Cancelled') return false
      if (paymentFilter === 'reversed' && status !== 'Reversed') return false
      if (paymentFilter === 'month' && !isWithinDateRange(payment.paymentDate, 'month')) return false
      if (paymentFilter === 'last30' && !isWithinDateRange(payment.paymentDate, 'last30')) return false
      if (paymentFilter === 'large' && Number(payment.amount || 0) < LARGE_PAYMENT_THRESHOLD) return false
      return true
    }),
    [paymentFilter, payments],
  )

  const selectedPayments = useMemo(
    () => payments.filter((payment) => selectedPaymentIds.includes(getPaymentRowId(payment))),
    [payments, selectedPaymentIds],
  )

  const selectedFilteredPayments = useMemo(
    () => filteredPayments.filter((payment) => selectedPaymentIds.includes(getPaymentRowId(payment))),
    [filteredPayments, selectedPaymentIds],
  )

  const summary = useMemo(() => {
    const totalAmount = filteredPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
    const currentMonth = new Date().toISOString().slice(0, 7)

    return {
      count: filteredPayments.length,
      totalAmount,
      thisMonth: filteredPayments.filter((payment) => String(payment.paymentDate).startsWith(currentMonth)).length,
      reconciled: filteredPayments.filter((payment) => normalizePaymentStatus(payment) === 'Completed').length,
      pending: filteredPayments.filter((payment) => normalizePaymentStatus(payment) === 'Pending').length,
    }
  }, [filteredPayments])

  const handleTogglePaymentSelection = useCallback((paymentId) => {
    const normalizedId = String(paymentId)
    setSelectedPaymentIds((currentValue) => {
      const nextValue = currentValue.includes(normalizedId)
        ? currentValue.filter((id) => id !== normalizedId)
        : [...currentValue, normalizedId]

      logPaymentSelectionDebug('toggle-row', {
        clickedPaymentId: normalizedId,
        clickedPaymentNumber: payments.find((payment) => getPaymentRowId(payment) === normalizedId)?.paymentNumber || '',
        selectedBefore: currentValue,
        selectedAfter: nextValue,
        selectedPaymentNumbersAfter: nextValue.map((id) =>
          payments.find((payment) => getPaymentRowId(payment) === id)?.paymentNumber || id),
      })

      return nextValue
    })
  }, [payments])

  const handleToggleAllFilteredPayments = useCallback(() => {
    const filteredIds = filteredPayments.map(getPaymentRowId)

    setSelectedPaymentIds((currentValue) => {
      const allSelected = filteredIds.length > 0 && filteredIds.every((id) => currentValue.includes(id))

      if (allSelected) {
        return currentValue.filter((id) => !filteredIds.includes(id))
      }

      return Array.from(new Set([...currentValue, ...filteredIds]))
    })
  }, [filteredPayments])

  const handleExport = useCallback((rows = filteredPayments) => {
    const exportRows = rows.length > 0 ? rows : filteredPayments
    exportPaymentsToCsv(exportRows, `${type}-payments-${getToday()}.csv`)
    showToast({ type: 'success', title, message: `${exportRows.length} payment${exportRows.length === 1 ? '' : 's'} exported.` })
  }, [filteredPayments, title, type])

  const handleDownloadReceipt = useCallback(async (payment) => {
    try {
      await downloadPaymentReceiptPdf({
        payment,
        invoice: invoiceById.get(String(payment.invoiceId)),
        allPayments: payments,
        generatedBy: user?.email || user?.name || 'System',
      })
      showToast({ type: 'success', title, message: 'Receipt PDF downloaded.' })
    } catch (downloadError) {
      showToast({
        type: 'error',
        title,
        message: downloadError instanceof Error ? downloadError.message : 'Unable to generate receipt PDF.',
      })
    }
  }, [invoiceById, payments, title, user])

  function handlePrint(rows = selectedPayments) {
    const printRows = rows.length > 0 ? rows : filteredPayments.slice(0, 1)
    if (printRows.length === 0) {
      showToast({ type: 'warning', title, message: 'Select a payment to print.' })
      return
    }

    const receiptHtml = printRows.map((payment) => {
      const invoice = invoiceById.get(String(payment.invoiceId))
      const metrics = getReceiptAllocationMetrics(payment, invoice, payments)
      const remainingBalance = Number(metrics.outstandingAfter || 0)
      const invoiceStatusLabel = getInvoiceStatusMeta(payment.invoiceStatus).label
      const paymentStatusLabel = getPaymentStatusMeta(payment.status).label
      const companyLines = getReceiptCompanyLines()
      const summaryRows = [
        ['Invoice Total', formatReceiptCurrency(metrics.invoiceTotal)],
        ['Previous Payments', formatReceiptCurrency(metrics.previousPayments)],
        ['Current Payment', formatReceiptCurrency(payment.amount)],
        ['Remaining Balance', formatReceiptCurrency(metrics.outstandingAfter)],
      ]

      return `
        <section class="receipt-sheet">
          <header class="receipt-header">
            <div class="receipt-brand">
              <div class="receipt-logo">IMS</div>
              <div>
                <strong>${escapeXml(RECEIPT_COMPANY_PROFILE.name || RECEIPT_COMPANY_NAME)}</strong>
                ${companyLines.map((line) => `<span>${escapeXml(line)}</span>`).join('')}
              </div>
            </div>
            <div class="receipt-title">
              <h1>CUSTOMER PAYMENT RECEIPT</h1>
              <p><b>Receipt No:</b> ${escapeXml(paymentNumberFrom(payment))}</p>
              <p><b>Receipt Date:</b> ${escapeXml(formatReceiptDate(payment.paymentDate))}</p>
            </div>
          </header>

          <h2>Customer Information</h2>
          <dl class="receipt-grid receipt-grid--four">
            <div><dt>Customer Name</dt><dd>${escapeXml(payment.partyName || 'Customer')}</dd></div>
            <div><dt>Invoice Number</dt><dd>${escapeXml(getInvoiceNumber(payment, invoice))}</dd></div>
            <div><dt>Invoice Date</dt><dd>${escapeXml(formatReceiptDate(invoice?.invoiceDate || payment.invoiceDate || payment.paymentDate))}</dd></div>
            <div><dt>Invoice Status</dt><dd><span class="badge ${getInvoiceReceiptStatusClass(invoiceStatusLabel)}">${escapeXml(invoiceStatusLabel)}</span></dd></div>
          </dl>

          <h2>Payment Summary</h2>
          <table>
            <tbody>
              ${summaryRows.map(([label, value]) => `
                <tr class="${label === 'Current Payment' ? 'is-current' : label === 'Remaining Balance' ? remainingBalance > 0 ? 'is-balance-open' : 'is-balance-paid' : ''}">
                  <th>${escapeXml(label)}</th>
                  <td>${escapeXml(value)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <h2>Payment Information</h2>
          <dl class="receipt-grid receipt-grid--three">
            <div><dt>Payment Method</dt><dd>${escapeXml(payment.paymentMethod || '-')}</dd></div>
            <div><dt>Reference Number</dt><dd>${escapeXml(payment.referenceNumber || 'N/A')}</dd></div>
            <div><dt>Payment Status</dt><dd><span class="badge ${getPaymentReceiptStatusClass(payment.status)}">${escapeXml(paymentStatusLabel)}</span></dd></div>
          </dl>

          <footer>
            <p>This receipt is system generated and does not require a signature.</p>
            <div>
              <span>Generated On: ${escapeXml(getGeneratedTimestamp())}</span>
              <span>Generated By: ${escapeXml(user?.email || user?.name || 'System')}</span>
              <span>System: ${escapeXml(RECEIPT_SYSTEM_NAME)}</span>
            </div>
          </footer>
        </section>
      `
    }).join('')
    const printWindow = window.open('', '_blank', 'noopener,noreferrer,width=720,height=640')
    if (!printWindow) {
      showToast({ type: 'error', title, message: 'Unable to open print window.' })
      return
    }

    printWindow.document.write(`<!doctype html><html><head><title>Payment Receipt</title><style>
      @page { size: A4; margin: 16mm; }
      * { box-sizing: border-box; }
      body { margin: 0; background: #fff; color: #0f172a; font-family: Inter, Arial, sans-serif; }
      .receipt-sheet { min-height: 100vh; padding: 0; page-break-after: always; }
      .receipt-sheet:last-child { page-break-after: auto; }
      .receipt-header { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(240px, .75fr); gap: 22px; align-items: stretch; padding-bottom: 20px; border-bottom: 1px solid #d8e0ec; }
      .receipt-brand { display: flex; align-items: center; gap: 14px; }
      .receipt-logo { width: 48px; height: 48px; border-radius: 10px; display: grid; place-items: center; background: #0f172a; color: #fff; font-weight: 900; letter-spacing: 1px; }
      .receipt-brand strong { display: block; font-size: 21px; }
      .receipt-brand span { display: block; margin-top: 4px; color: #64748b; font-size: 12px; }
      .receipt-title p, footer { color: #64748b; font-size: 12px; }
      .receipt-title { text-align: right; }
      h1 { margin: 0 0 10px; font-size: 22px; letter-spacing: .04em; line-height: 1.18; overflow-wrap: anywhere; }
      h2 { margin: 28px 0 10px; font-size: 14px; letter-spacing: .04em; text-transform: uppercase; }
      .receipt-grid { display: grid; gap: 0; border: 1px solid #d8e0ec; border-radius: 8px; overflow: hidden; }
      .receipt-grid--three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .receipt-grid--four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      .receipt-grid div { min-height: 70px; padding: 14px; border-right: 1px solid #e7edf5; background: #f8fafc; }
      .receipt-grid div:last-child { border-right: 0; }
      dt { margin: 0 0 8px; color: #64748b; font-size: 10px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
      dd { margin: 0; font-size: 14px; font-weight: 800; overflow-wrap: anywhere; }
      .badge { display: inline-flex; align-items: center; min-height: 24px; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 900; }
      .badge-green { color: #166534; background: #dcfce7; border: 1px solid #86efac; }
      .badge-amber { color: #9a3412; background: #fff7ed; border: 1px solid #fdba74; }
      .badge-red { color: #b91c1c; background: #fef2f2; border: 1px solid #fca5a5; }
      table { width: 100%; border-collapse: collapse; border: 1px solid #d8e0ec; border-radius: 8px; overflow: hidden; font-size: 14px; }
      th, td { padding: 14px 16px; border-bottom: 1px solid #e7edf5; }
      tr:last-child th, tr:last-child td { border-bottom: 0; }
      th { text-align: left; color: #334155; }
      td { text-align: right; font-weight: 900; font-variant-numeric: tabular-nums; }
      tr.is-current { background: #ecfdf5; color: #047857; }
      tr.is-balance-open { background: #fff7ed; color: #c2410c; }
      tr.is-balance-paid { background: #ecfdf5; color: #047857; }
      footer { margin-top: 48px; padding-top: 18px; border-top: 1px solid #d8e0ec; }
      footer p { margin: 0 0 14px; color: #475569; font-weight: 800; }
      footer div { display: flex; justify-content: space-between; gap: 12px; }
    </style></head><body>${receiptHtml}</body></html>`)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  async function handleBulkDelete() {
    if (selectedPayments.length === 0) {
      return
    }

    setIsSaving(true)
    try {
      await Promise.all(selectedPayments.map((payment) => deletePayment(payment.id)))
      await loadPayments({ updateLoading: false })
      setSelectedPaymentIds([])
      showToast({ type: 'success', title, message: 'Selected payments deleted.' })
    } catch (bulkError) {
      showToast({ type: 'error', title, message: bulkError instanceof Error ? bulkError.message : 'Unable to delete selected payments.' })
    } finally {
      setIsSaving(false)
    }
  }

  async function handleCreate(formData) {
    setIsSaving(true)

    try {
      const payload = isSupplier
        ? {
            supplierId: toApiId(formData.partyId, 'Supplier'),
            poId: toApiId(formData.poId, 'Purchase order'),
            amount: Number(formData.amount),
            paymentDate: formData.paymentDate,
            paymentMethod: formData.paymentMethod,
            referenceNumber: formData.referenceNumber.trim(),
            notes: formData.notes.trim(),
          }
        : {
            customerId: toApiId(formData.partyId, 'Customer'),
            invoiceId: toApiId(formData.invoiceId, 'Invoice'),
            amount: Number(formData.amount),
            paymentDate: formData.paymentDate,
            paymentMethod: formData.paymentMethod,
            referenceNumber: formData.referenceNumber.trim(),
            notes: formData.notes.trim(),
            status: 'Completed',
            createdBy: user?.email || user?.name || 'System',
          }

      const response = await createPayment(payload)
      if (!response.success) throw new Error(response.error || 'Unable to post payment.')

      await loadPayments()
      showToast({ type: 'success', title, message: 'Payment posted successfully.' })
      setIsFormOpen(false)
    } catch (saveError) {
      showToast({
        type: 'error',
        title,
        message: saveError instanceof Error ? saveError.message : 'Unable to post payment.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  async function handleUpdate(payment, formData) {
    if (!updatePayment) {
      return
    }

    setIsSaving(true)
    try {
      const response = await updatePayment(payment.id, {
        amount: Number(formData.amount),
        paymentMethod: formData.paymentMethod,
        referenceNumber: formData.referenceNumber.trim(),
        notes: formData.notes.trim(),
        status: 'Completed',
      })

      if (!response.success) throw new Error(response.error || 'Unable to update payment.')

      await loadPayments()
      setEditTarget(null)
      showToast({ type: 'success', title, message: 'Payment updated successfully.' })
    } catch (saveError) {
      showToast({
        type: 'error',
        title,
        message: saveError instanceof Error ? saveError.message : 'Unable to update payment.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return

    const previousPayments = payments
    setPayments((currentValue) =>
      currentValue.map((payment) =>
        String(payment.id) === String(deleteTarget.id)
          ? { ...payment, status: 'Cancelled' }
          : payment,
      ),
    )
    setDeleteTarget(null)

    const response = await deletePayment(deleteTarget.id)
    if (!response.success) {
      setPayments(previousPayments)
      showToast({ type: 'error', title, message: response.error || 'Unable to delete payment.' })
      return
    }

    await loadPayments({ updateLoading: false })
    showToast({ type: 'success', title, message: 'Payment deleted successfully.' })
  }

  function handleToggleColumn(columnKey) {
    if (LOCKED_PAYMENT_COLUMNS.includes(columnKey)) {
      return
    }

    setVisibleColumnKeys((currentValue) => {
      const baseColumnKeys = isSupplier ? SUPPLIER_PAYMENT_BASE_COLUMNS : CUSTOMER_PAYMENT_BASE_COLUMNS
      const workingValue = currentValue.length > 0 ? currentValue : baseColumnKeys
      const nextValue = workingValue.includes(columnKey)
        ? workingValue.filter((key) => key !== columnKey)
        : [...workingValue, columnKey]

      return LOCKED_PAYMENT_COLUMNS.reduce((result, key) => (
        result.includes(key) ? result : [...result, key]
      ), nextValue)
    })
  }

  function handleResetColumns() {
    setVisibleColumnKeys(isSupplier ? SUPPLIER_PAYMENT_BASE_COLUMNS : CUSTOMER_PAYMENT_BASE_COLUMNS)
  }

  const columns = useMemo(() => [
    {
      key: 'paymentNumber',
      label: 'Payment No',
      className: 'payments-col-number',
      mobilePrimary: true,
      sortable: true,
      sortValue: (payment) => paymentNumberFrom(payment),
      render: (payment) => (
        <strong className="payments-page__record-number payments-readable-cell" title={paymentNumberFrom(payment)}>
          {paymentNumberFrom(payment)}
        </strong>
      ),
      searchValue: (payment) => `${paymentNumberFrom(payment)} ${payment.partyName} ${payment.invoiceNumber} ${payment.invoiceStatus} ${payment.referenceNumber} ${payment.status}`,
    },
    {
      key: 'paymentDate',
      label: 'Payment Date',
      className: 'payments-col-date',
      sortable: true,
      sortValue: (payment) => payment.paymentDate,
      render: (payment) => {
        const paymentDateText = formatDate(payment.paymentDate)

        return (
          <span className="payments-readable-cell" title={paymentDateText}>
            {paymentDateText}
          </span>
        )
      },
    },
    {
      key: 'partyName',
      label: partyLabel,
      className: 'payments-col-party',
      sortable: true,
      render: (payment) => payment.partyName || '-',
    },
    ...(isSupplier
      ? [{
          key: 'poId',
          label: 'PO ID',
          className: 'payments-col-document',
          sortable: true,
          render: (payment) => {
            const documentNumber = payment.poId || '-'
            return (
              <span className="payments-page__document-number payments-readable-cell" title={documentNumber}>
                {documentNumber}
              </span>
            )
          },
        }]
      : [{
          key: 'invoiceNumber',
          label: 'Invoice No',
          className: 'payments-col-document',
          sortable: true,
          sortValue: (payment) => getInvoiceNumber(payment, invoiceById.get(String(payment.invoiceId))),
          render: (payment) => {
            const documentNumber = getInvoiceNumber(payment, invoiceById.get(String(payment.invoiceId)))
            return (
              <span className="payments-page__document-number payments-readable-cell" title={documentNumber}>
                {documentNumber}
              </span>
            )
          },
        },
        {
          key: 'invoiceStatus',
          label: 'Invoice Status',
          className: 'payments-col-invoice-status',
          mobileStatus: true,
          sortable: true,
          sortValue: (payment) => normalizeInvoiceStatus(payment.invoiceStatus),
          render: (payment) => <InvoiceStatusBadge status={payment.invoiceStatus} />,
        }]),
    {
      key: 'amount',
      label: 'Amount',
      className: 'is-numeric payments-col-amount',
      sortable: true,
      sortValue: (payment) => Number(payment.amount || 0),
      render: (payment) => formatCurrency(payment.amount),
    },
    { key: 'paymentMethod', label: 'Method', className: 'payments-col-method', sortable: true },
    {
      key: 'referenceNumber',
      label: 'Reference Number',
      className: 'payments-col-reference',
      sortable: true,
      render: (payment) => payment.referenceNumber || 'Not provided',
    },
    {
      key: 'status',
      label: 'Status',
      className: 'payments-col-status',
      mobileStatus: true,
      sortable: true,
      sortValue: (payment) => normalizePaymentStatus(payment),
      render: (payment) => {
        const status = normalizePaymentStatus(payment)

        return (
          <div className="payments-status-menu" data-row-click-ignore="true">
            <PaymentStatusBadge status={status} />
          </div>
        )
      },
    },
    {
      key: 'createdBy',
      label: 'Created By',
      className: 'payments-col-created-by',
      sortable: true,
      render: (payment) => payment.createdBy || 'System',
    },
    {
      key: 'notes',
      label: 'Notes',
      className: 'payments-col-notes',
      sortable: true,
      render: (payment) => payment.notes || 'No notes',
    },
    {
      key: 'cancelledAt',
      label: 'Cancelled At',
      className: 'payments-col-cancelled-at',
      sortable: true,
      render: (payment) => payment.cancelledAt ? formatDate(payment.cancelledAt) : 'Not cancelled',
    },
    {
      key: 'cancellationReason',
      label: 'Cancellation Reason',
      className: 'payments-col-cancellation-reason',
      sortable: true,
      render: (payment) => payment.cancellationReason || 'Not provided',
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'payments-col-actions',
      searchable: false,
      render: (payment) => (
        <ActionMenu
          iconOnly
          label={`Actions for ${paymentNumberFrom(payment)}`}
          actions={[
            {
              key: 'view',
              label: 'View',
              icon: Eye,
              onClick: () => setDetailTarget(payment),
            },
            canEdit ? {
              key: 'edit',
              label: 'Edit',
              icon: Pencil,
              onClick: () => setEditTarget(payment),
            } : null,
            {
              key: 'download',
              label: 'Download receipt',
              icon: Download,
              onClick: () => handleDownloadReceipt(payment),
            },
          ]}
        />
      ),
    },
  ], [
    canEdit,
    filteredPayments,
    handleDownloadReceipt,
    invoiceById,
    isSupplier,
    partyLabel,
  ])

  const visibleColumns = useMemo(() => {
    const allowedKeys = new Set(columns.map((column) => column.key))
    const baseColumnKeys = isSupplier ? SUPPLIER_PAYMENT_BASE_COLUMNS : CUSTOMER_PAYMENT_BASE_COLUMNS
    const storedKeys = visibleColumnKeys.filter((key) => allowedKeys.has(key))
    const nextKeys = storedKeys.length > 0
      ? storedKeys
      : baseColumnKeys.filter((key) => allowedKeys.has(key))

    LOCKED_PAYMENT_COLUMNS.forEach((key) => {
      if (allowedKeys.has(key) && !nextKeys.includes(key)) {
        nextKeys.push(key)
      }
    })

    return columns.filter((column) => nextKeys.includes(column.key))
  }, [columns, isSupplier, visibleColumnKeys])

  const compactColumnKeys = isSupplier ? SUPPLIER_PAYMENT_BASE_COLUMNS : CUSTOMER_PAYMENT_BASE_COLUMNS
  const compactColumnKeySet = useMemo(() => new Set(compactColumnKeys), [compactColumnKeys])
  const hasExpandedColumns = visibleColumns.some((column) => !compactColumnKeySet.has(column.key))
  const visibleColumnSignature = visibleColumns.map((column) => column.key).join('|')
  const visiblePaymentColumnCount = visibleColumns.length
  const sizedVisibleColumns = useMemo(() => (
    visibleColumns.map((column) => {
      const width = (isSupplier ? SUPPLIER_PAYMENT_COLUMN_WIDTHS : PAYMENT_COLUMN_WIDTHS)[column.key]

      if (!width) {
        return column
      }

      const widthStyle = {
        width: `${width}px`,
        minWidth: `${width}px`,
        maxWidth: `${width}px`,
      }

      return {
        ...column,
        tableWidth: width,
        style: {
          ...(column.style || {}),
          ...widthStyle,
        },
        headerStyle: {
          ...(column.headerStyle || column.style || {}),
          ...widthStyle,
        },
      }
    })
  ), [isSupplier, visibleColumns])
  const paymentTableCardClassName = [
    'card',
    'payments-page__table-card',
    isSupplier ? 'payments-page__table-card--supplier' : 'payments-page__table-card--customer',
    hasExpandedColumns ? 'payments-page__table-card--expanded-columns' : '',
    'payments-page__table-card--overflow-columns',
    `payments-page__table-card--${visiblePaymentColumnCount}-columns`,
  ].filter(Boolean).join(' ')

  const columnOptions = columns.filter((column) =>
    !LOCKED_PAYMENT_COLUMNS.includes(column.key) &&
    typeof column.label === 'string')

  const toolbarContent = (
    <FilterBar className="payments-page__toolbar-actions" ariaLabel={`${title} table actions`}>
      {selectedPaymentIds.length > 0 ? (
        <>
          <div className="payments-selection-summary" aria-live="polite" data-selection-mode="true">
            <Check size={15} />
            <strong>{selectedPaymentIds.length} selected</strong>
          </div>

          <button type="button" className="button button-secondary payments-toolbar-button" onClick={() => handleExport(selectedPayments)}>
            <Download size={15} />
            Export
          </button>

          <button type="button" className="button button-secondary payments-toolbar-button" onClick={() => handlePrint(selectedPayments)}>
            <Printer size={15} />
            Print
          </button>

          {canDelete ? (
            <button type="button" className="button button-secondary payments-toolbar-button payments-toolbar-button--danger" onClick={handleBulkDelete} disabled={isSaving}>
              <Trash2 size={15} />
              Delete
            </button>
          ) : null}

          <button type="button" className="button button-secondary payments-toolbar-button" onClick={() => setSelectedPaymentIds([])}>
            Clear
          </button>
        </>
      ) : null}

      <label className="payments-toolbar-select">
        <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)}>
          {PAYMENT_FILTER_OPTIONS.map((filter) => (
            <option key={filter.value} value={filter.value}>{filter.label}</option>
          ))}
        </select>
      </label>

      {selectedPaymentIds.length === 0 ? (
        <>
          <div className="payments-column-filter" ref={columnMenuRef}>
            <button
              ref={columnButtonRef}
              type="button"
              className="button button-secondary payments-column-filter__trigger"
              aria-haspopup="menu"
              aria-expanded={isColumnMenuOpen}
              onClick={() => setIsColumnMenuOpen((currentValue) => !currentValue)}
            >
              <SlidersHorizontal size={15} />
              Columns
            </button>

            {isColumnMenuOpen ? (
              <PortalDropdown anchorRef={columnButtonRef} className="payments-column-filter__menu payments-column-filter__menu--portal" width={230}>
                <div className="payments-column-filter__menu-header">
                  <strong>Visible columns</strong>
                  <button type="button" onClick={handleResetColumns}>Reset</button>
                </div>
                <div className="payments-column-filter__options">
                  {columnOptions.map((column) => {
                    const isChecked = visibleColumns.some((visibleColumn) => visibleColumn.key === column.key)

                    return (
                      <label key={column.key} className="payments-column-filter__option">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleColumn(column.key)}
                        />
                        <span className="payments-column-filter__check" aria-hidden="true">
                          {isChecked ? <Check size={13} /> : null}
                        </span>
                        <span>{column.label}</span>
                      </label>
                    )
                  })}
                </div>
              </PortalDropdown>
            ) : null}
          </div>

          <button type="button" className="button button-secondary payments-toolbar-button" onClick={() => handleExport(filteredPayments)} disabled={filteredPayments.length === 0}>
            <Download size={15} />
            Export
          </button>

        </>
      ) : null}

      {canCreate ? (
        <button type="button" className="button button-primary payments-toolbar-button payments-toolbar-button--primary" onClick={() => setIsFormOpen(true)}>
          <Plus size={15} />
          New Payment
        </button>
      ) : null}

    </FilterBar>
  )

  const hasFatalError = Boolean(error) && !isLoading
  const compactMetrics = [
    { key: 'count', label: 'Payments', value: summary.count, tone: 'success' },
    { key: 'success', label: 'Success', value: summary.reconciled, tone: 'success' },
    { key: 'pending', label: 'Pending', value: summary.pending, tone: 'warning' },
    { key: 'collected', label: 'Collected', value: formatCompactPaymentCurrency(summary.totalAmount), tone: 'info' },
  ]

  return (
    <div className="page payments-page">
      <header className="payments-workspace-header" aria-label={`${title} summary`}>
        <div className="payments-workspace-header__main">
          <h1>{title}</h1>
          <div className="payments-workspace-header__metrics" aria-label={`${title} metrics`}>
            {compactMetrics.map((metric) => (
              <span
                key={metric.key}
                className={`payments-metric-badge payments-metric-badge--${metric.tone}`}
              >
                {metric.value} {metric.label}
              </span>
            ))}
          </div>
        </div>
      </header>

      {hasFatalError ? (
        <div className="card payments-page__state-card">
          <StateBlock
            type="server"
            title="Unable to load payment data"
            message={`${error} Please try again in a few moments.`}
            actionLabel="Retry"
            onAction={() => loadPayments()}
            compact
          />
        </div>
      ) : (
        <>
          <div className={paymentTableCardClassName}>
            <DataTable
              key={visibleColumnSignature}
              rows={filteredPayments}
              columns={sizedVisibleColumns}
              keyField="paymentRowId"
              loading={isLoading}
              defaultPageSize={20}
              allowSortReset
              showSearch={selectedPaymentIds.length === 0}
              searchKeys={['paymentNumber', 'partyName', 'invoiceNumber', 'invoiceStatus', 'referenceNumber']}
              searchPlaceholder="Search payments"
              emptyMessage={`No ${isSupplier ? 'supplier' : 'customer'} payments available.`}
              toolbarContent={toolbarContent}
              rowClassName={(payment) => selectedPaymentIds.includes(getPaymentRowId(payment)) ? 'is-selected' : ''}
              showColumnControls={false}
              enableRowSelection
              selectedRowKeys={selectedPaymentIds}
              onSelectionChange={setSelectedPaymentIds}
              fitExplicitColumnsToContainer={isSupplier ? false : !hasExpandedColumns}
            />
          </div>
        </>
      )}

      {isFormOpen ? (
        <FormModal title={`Post ${partyLabel} Payment`}  onClose={() => setIsFormOpen(false)}>
          <PaymentForm
            type={type}
            partyLabel={partyLabel}
            parties={parties}
            invoices={invoices}
            purchaseOrders={purchaseOrders}
            existingPayments={payments}
            onSubmit={handleCreate}
            onCancel={() => setIsFormOpen(false)}
            isSubmitting={isSaving}
          />
        </FormModal>
      ) : null}

      {detailTarget ? (
        <PaymentDetailsDrawer
          payment={detailTarget}
          invoice={invoiceById.get(String(detailTarget.invoiceId))}
          allPayments={payments}
          onClose={() => setDetailTarget(null)}
          onPrint={handlePrint}
          onDownloadReceipt={handleDownloadReceipt}
          onOpenInvoice={(selectedPayment) => {
            const invoiceId = selectedPayment?.invoiceId
            navigate(invoiceId ? `/management/accounting/${invoiceId}` : '/management/accounting')
          }}
        />
      ) : null}

      {editTarget ? (
        <PaymentEditModal
          payment={editTarget}
          invoice={invoiceById.get(String(editTarget.invoiceId))}
          onSubmit={handleUpdate}
          onClose={() => setEditTarget(null)}
          isSubmitting={isSaving}
        />
      ) : null}

      {deleteTarget ? (
        <FormModal
          title={deleteTarget.deleteMode === 'void' ? 'Void Payment' : 'Delete Payment'}
          subtitle="Confirm before changing this payment record."
          onClose={() => setDeleteTarget(null)}
        >
          <div className="payment-delete-dialog">
            <div className="payment-delete-dialog__icon">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h3>{deleteTarget.deleteMode === 'void' ? 'Void this payment?' : 'Delete this payment?'}</h3>
              <p>
                Payment <strong>{paymentNumberFrom(deleteTarget)}</strong> for <strong>{deleteTarget.partyName}</strong> worth{' '}
                <strong>{formatCurrency(deleteTarget.amount)}</strong> will be cancelled and the ledger balances will be reversed.
              </p>
            </div>
            <div className="button-row payment-delete-dialog__actions">
              <button type="button" className="button button-danger" onClick={confirmDelete}>
                {deleteTarget.deleteMode === 'void' ? 'Void Payment' : 'Delete Payment'}
              </button>
              <button type="button" className="button" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}

    </div>
  )
}
