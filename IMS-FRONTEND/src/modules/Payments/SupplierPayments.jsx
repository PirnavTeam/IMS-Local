import {
  createSupplierPayment,
  deleteSupplierPayment,
  getSupplierPayments,
} from '../../api/businessApi'
import PaymentModule from './PaymentModule'

export default function SupplierPayments({ suppliers }) {
  return (
    <PaymentModule
      type="supplier"
      title="Supplier Payments"
      subtitle="Track supplier disbursements, purchase-order payments, and reconciliation references."
      permissionKey="supplierPayments"
      partyLabel="Supplier"
      parties={suppliers}
      fetchPayments={getSupplierPayments}
      createPayment={createSupplierPayment}
      deletePayment={deleteSupplierPayment}
    />
  )
}
