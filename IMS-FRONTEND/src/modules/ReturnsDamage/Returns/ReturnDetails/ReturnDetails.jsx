import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { Check, PackageCheck, Repeat2, Undo2, X } from 'lucide-react'
import { Header, Status, DataTable, Workflow } from '../../components/Shared'
import { date, money } from '../../utils/returnsUtils'
import { getSalesReturn, approveSalesReturn, rejectSalesReturn, processSalesReturn, refundSalesReturn } from '../../../../api/businessApi'
import { salesReturns as mockReturns } from '../../data/returnsMockData'
import { showToast } from '../../../../components/common/toast'
import './ReturnDetails.css'

export default function ReturnDetails(){
  const {returnId}=useParams()
  const [ret,setRet]=useState(null)
  const [isLoading,setIsLoading]=useState(true)

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await getSalesReturn(returnId)
      if (res.success && res.data) {
        setRet(res.data)
        setIsLoading(false)
        return
      }
    } catch (err) {
      console.error(err)
    }

    // Fallback to local storage or mock returns
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_returns') || '[]')
      const deletedIds = JSON.parse(localStorage.getItem('ims_local_returns_deleted') || '[]')
      
      if (deletedIds.includes(String(returnId))) {
        setRet(null)
        setIsLoading(false)
        return
      }

      let found = localList.find(x => String(x.id || x.returnId) === String(returnId))
      if (!found) {
        found = mockReturns.find(x => String(x.id || x.returnId) === String(returnId))
      }
      setRet(found || null)
    } catch (e) {
      console.error(e)
    }
    setIsLoading(false)
  }, [returnId])

  useEffect(() => {
    load()
  }, [load])

  const handleActionLocally = (actionType) => {
    const statusMap = {
      approve: 'Approved',
      reject: 'Rejected',
      process: 'Processed',
      refund: 'Refunded'
    }
    const nextStatus = statusMap[actionType]
    if (!nextStatus) return

    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_returns') || '[]')
      const itemIdx = localList.findIndex(x => String(x.id || x.returnId) === String(returnId))
      
      let updatedItem
      if (itemIdx !== -1) {
        localList[itemIdx].status = nextStatus
        updatedItem = localList[itemIdx]
        localStorage.setItem('ims_local_returns', JSON.stringify(localList))
      } else {
        const baseItem = ret || mockReturns.find(x => String(x.id || x.returnId) === String(returnId))
        if (baseItem) {
          updatedItem = { ...baseItem, status: nextStatus }
          localList.push(updatedItem)
          localStorage.setItem('ims_local_returns', JSON.stringify(localList))
        }
      }
      showToast({
        type: 'success',
        title: 'Returns & Exchanges',
        message: `[Demo/Offline Mode] Return status updated to ${nextStatus}.`
      })
      setRet(updatedItem || null)
    } catch (e) {
      console.error(e)
      showToast({
        type: 'error',
        title: 'Returns & Exchanges',
        message: `Failed to perform ${actionType} locally.`
      })
    }
  }

  const handleAction = async (actionType) => {
    try {
      let res
      if (actionType === 'approve') res = await approveSalesReturn(returnId)
      else if (actionType === 'reject') res = await rejectSalesReturn(returnId)
      else if (actionType === 'process') res = await processSalesReturn(returnId)
      else if (actionType === 'refund') {
        const amt = ret?.totalAmount || 0
        res = await refundSalesReturn(returnId, {
          refundAmount: amt,
          refundMethod: 'Bank Transfer',
          notes: 'Refund processed via Return Details'
        })
      }

      if (res && res.success) {
        load()
      } else {
        handleActionLocally(actionType)
      }
    } catch (err) {
      console.error(err)
      handleActionLocally(actionType)
    }
  }

  if (isLoading) {
    return <div className="redm-screen" style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>Loading return details...</div>
  }

  if (!ret) {
    return <div className="redm-screen" style={{ padding: '24px', textAlign: 'center', color: 'var(--danger)' }}>Return record not found.</div>
  }

  const items = ret.items || []
  const history = ret.history || []
  const pair = (label,value) => <div><dt>{label}</dt><dd>{value}</dd></div>
  const productCols = [
    {key:'product',label:'Product',render:r=><strong>{r.productName || r.product}</strong>},
    {key:'qty',label:'Qty',render:r=>r.quantity || r.qty},
    {key:'price',label:'Price',render:r=>money(r.price)},
    {key:'total',label:'Total',render:r=><span className="redm-money">{money(r.total)}</span>},
    {key:'condition',label:'Condition',render:r=><Status>{r.condition || 'Good'}</Status>}
  ]

  const workflow = [
    ['Created By', ret.createdBy || 'System', date(ret.createdAt)],
    ['Approved By', ret.approvedBy || 'Not approved', ret.approvedAt ? date(ret.approvedAt) : ''],
    ['Rejected By', ret.rejectedBy || 'Not rejected', ret.rejectedAt ? date(ret.rejectedAt) : ''],
    ['Processed By', ret.processedBy || 'Not processed', ret.processedAt ? date(ret.processedAt) : ''],
    ['Refunded By', ret.refundedBy || 'Not refunded', ret.refundedAt ? date(ret.refundedAt) : '']
  ].map(([title,value,d])=>({title,value,date:d}))

  return <div className="redm-screen">
    <Header title={`${ret.returnNumber || ret.id} Return Details`} subtitle="Detailed ERP-style return overview, product, financial, inventory, and workflow view." metrics={[{label:'Type',value:ret.returnType || 'Return'},{label:'Value',value:money(ret.totalAmount || ret.returnValue),tone:'blue'},{label:'Status',value:ret.status,tone:'orange'}]} actions={<div className="redm-btnrow"><button className="redm-btn" disabled={ret.status!=='Pending'} onClick={()=>handleAction('approve')}><Check size={15}/>Approve</button><button className="redm-btn" disabled={ret.status!=='Pending'} onClick={()=>handleAction('reject')}><X size={15}/>Reject</button><button className="redm-btn" disabled={!['Approved','Received','Inspected'].includes(ret.status)} onClick={()=>handleAction('process')}><PackageCheck size={15}/>Process</button><button className="redm-btn redm-btn--primary" disabled={ret.status!=='Processed'} onClick={()=>handleAction('refund')}><Undo2 size={15}/>Refund</button></div>}/>
    <section className="redm-grid redm-grid--2">
      <article className="redm-card"><div className="redm-title"><h2>Return Overview</h2></div><dl className="redm-detail-grid">{pair('Return Number',ret.returnNumber || ret.id)}{pair('Customer',ret.customer)}{pair('Invoice',ret.invoiceNumber || ret.invoiceId || ret.invoice)}{pair('Warehouse',ret.warehouse || 'Main Warehouse')}{pair('Return Type',ret.returnType || 'Return')}{pair('Reason',ret.reason)}{pair('Status',<Status>{ret.status}</Status>)}</dl></article>
      <article className="redm-card"><div className="redm-title"><h2>Workflow</h2></div><Workflow steps={workflow}/></article>
    </section>
    <section className="redm-card"><div className="redm-title"><h2>Product Details</h2></div><DataTable columns={productCols} rows={items}/></section>
    <section className="redm-grid redm-grid--2">
      <article className="redm-card"><div className="redm-title"><h2>Financial Impact</h2></div><dl className="redm-detail-grid">{pair('Invoice Value',money(ret.invoiceValue || ret.totalAmount))}{pair('Paid Amount',money(ret.paidAmount || ret.totalAmount))}{pair('Outstanding',money(ret.outstanding || 0))}{pair('Return Value',money(ret.totalAmount || ret.returnValue))}{pair('Credit Note',money(ret.creditNote || 0))}{pair('Refund Amount',money(ret.refundedAmount || ret.refundAmount || 0))}{pair('Balance Adjustment',money(ret.balanceAdjustment || 0))}</dl></article>
      <article className="redm-card"><div className="redm-title"><h2>Inventory Impact</h2></div><dl className="redm-detail-grid">{pair('Stock Before','N/A')}{pair('Returned Qty',items.reduce((s,l)=>s+Number(l.quantity || 0),0))}{pair('Stock Added','N/A')}{pair('Stock After','N/A')}{pair('Warehouse',ret.warehouse || 'Main Warehouse')}</dl></article>
    </section>
    <section className="redm-card redm-note"><Repeat2 size={18}/><p><strong>Processing logic:</strong> Refund creates refund transaction, Exchange creates exchange request, Credit Note creates credit note, Damage moves stock to damage inventory, Repairable moves to repair stock, Scrap moves to scrap stock.</p></section>
  </div>
}
