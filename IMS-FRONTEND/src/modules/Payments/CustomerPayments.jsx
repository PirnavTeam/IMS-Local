import {
  createCustomerPayment,
  deleteCustomerPayment,
  getCustomerPayments,
  updateCustomerPayment,
} from '../../api/businessApi'
import PaymentModule from './PaymentModule'

export default function CustomerPayments({ customers }) {
  return (
    <PaymentModule
      type="customer"
      title="Customer Payments"
      subtitle="Track customer receipts, invoice allocations, and payment references."
      permissionKey="customerPayments"
      partyLabel="Customer"
      parties={customers}
      fetchPayments={getCustomerPayments}
      createPayment={createCustomerPayment}
      updatePayment={updateCustomerPayment}
      deletePayment={deleteCustomerPayment}
    />
  )
}
