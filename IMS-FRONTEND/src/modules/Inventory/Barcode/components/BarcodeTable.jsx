import CodePreview from './CodePreview'
import { DataTable } from '../../../../components/erp'

export default function BarcodeTable({ barcodes }) {
  const columns = [
    { key: 'date', label: 'Date', sortable: true },
    {
      key: 'productName',
      label: 'Product',
      sortable: true,
      mobilePrimary: true,
      searchValue: (item) => `${item.productName} ${item.codeType} ${item.value}`,
    },
    { key: 'codeType', label: 'Type', sortable: true, mobileStatus: true },
    {
      key: 'value',
      label: 'Value',
      sortable: true,
      className: 'barcode-page__code',
    },
    {
      key: 'preview',
      label: 'Preview',
      searchable: false,
      mobileHidden: true,
      render: (item) => <CodePreview codeType={item.codeType} value={item.value} />,
      className: 'barcode-page__preview',
    },
  ]

  return (
    <div className="card barcode-page__table-card">
      <DataTable
        rows={barcodes}
        columns={columns}
        defaultPageSize={8}
        splitToolbar
        searchPlaceholder="Search codes by product, type, or value..."
        emptyMessage="No barcode or QR records available."
      />
    </div>
  )
}
