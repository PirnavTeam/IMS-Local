import { useEffect, useMemo, useState, useCallback } from 'react'
import { Plus, Save } from 'lucide-react'
import { Header, Field, Status, DataTable } from '../../ReturnsDamage/components/Shared'
import { 
  refundMethods, 
  refundStatuses,
  salesReturns as mockReturns,
  refunds as mockRefunds 
} from '../../ReturnsDamage/data/returnsMockData'
import { money, today } from '../../ReturnsDamage/utils/returnsUtils'
import { getRefunds, createRefund, updateRefund, getSalesReturns } from '../../../api/businessApi'
import './Refunds.css'

export default function RefundManagement(){
  const [rows,setRows]=useState([])
  const [returns,setReturns]=useState([])
  const [isLoading,setIsLoading]=useState(true)
  const [isSubmitting,setIsSubmitting]=useState(false)
  const [active,setActive]=useState('all')
  const [statusUpdates, setStatusUpdates] = useState({})
  
  const [form,setForm]=useState({returnId:'',returnReference:'',customerId:'',customer:'',method:'Bank Transfer',refundDate:today(),amount:0,status:'Pending'})

  const loadData = useCallback(async () => {
    setIsLoading(true)
    try {
      const [retRes, refRes] = await Promise.all([
        getSalesReturns(),
        getRefunds()
      ])
      
      let refundsData = refRes.success && refRes.data?.length ? refRes.data : mockRefunds
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_refunds') || '[]')
        refundsData = [...localList, ...refundsData]
      } catch (e) {
        console.error(e)
      }
      
      setRows(refundsData)
      
      const returnsData = retRes.success && retRes.data?.length ? retRes.data : mockReturns
      setReturns(returnsData.filter(r => ['Approved', 'Processed'].includes(r.status)))
    } catch (err) {
      console.error(err)
      let refundsData = [...mockRefunds]
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_refunds') || '[]')
        refundsData = [...localList, ...refundsData]
      } catch (e) {
        console.error(e)
      }
      setRows(refundsData)
      setReturns(mockReturns.filter(r => ['Approved', 'Processed'].includes(r.status)))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filtered=useMemo(()=>active==='all'?rows:rows.filter(r=>r.status===active),[rows,active])
  
  const onReturnChange = (id) => {
    const ret = returns.find(r => String(r.returnId || r.id) === String(id))
    setForm(f => ({
      ...f,
      returnId: id,
      returnReference: ret?.returnNumber || String(id),
      customerId: ret?.customerId || '',
      customer: ret?.customer || '',
      amount: ret?.totalAmount || 0
    }))
  }

  const saveLocalRefund = () => {
    const newId = `REF-${Date.now().toString().slice(-6)}`
    const localRefund = {
      id: newId,
      refundReference: newId,
      returnReference: form.returnReference || `RET-${String(form.returnId).padStart(3, '0')}`,
      returnId: form.returnId,
      customer: form.customer || 'Customer',
      customerId: form.customerId,
      refundMethod: form.method,
      refundDate: form.refundDate,
      amount: Number(form.amount || 0),
      status: form.status || 'Pending'
    }
    
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_refunds') || '[]')
      localList.unshift(localRefund)
      localStorage.setItem('ims_local_refunds', JSON.stringify(localList))
    } catch (e) {
      console.error(e)
    }
  }

  const applyLocalRefundStatus = (id, nextStatus) => {
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_refunds') || '[]')
      const itemIdx = localList.findIndex(x => x.id === id)
      if (itemIdx !== -1) {
        localList[itemIdx].status = nextStatus
        localStorage.setItem('ims_local_refunds', JSON.stringify(localList))
        loadData()
        return
      }
      
      setRows(prev => prev.map(r => {
        if (r.id === id) {
          return { ...r, status: nextStatus }
        }
        return r
      }))
    } catch (e) {
      console.error(e)
    }
  }

  const create=async e=>{
    e.preventDefault();
    if (!form.returnId) {
      alert('Return Reference is required');
      return;
    }
    setIsSubmitting(true)
    try {
      const payload = {
        returnId: Number(form.returnId),
        customerId: form.customerId ? Number(form.customerId) : null,
        refundReference: `REF-${Date.now().toString().slice(-6)}`,
        refundMethod: form.method,
        refundDate: new Date(form.refundDate).toISOString(),
        amount: Number(form.amount || 0),
        status: form.status || 'Pending'
      }
      
      const res = await createRefund(payload)
      if (!res.success) {
        saveLocalRefund()
        loadData()
        setForm({returnId:'',returnReference:'',customerId:'',customer:'',method:'Bank Transfer',refundDate:today(),amount:0,status:'Pending'})
      } else {
        loadData()
        setForm({returnId:'',returnReference:'',customerId:'',customer:'',method:'Bank Transfer',refundDate:today(),amount:0,status:'Pending'})
      }
    } catch (err) {
      console.error(err)
      saveLocalRefund()
      loadData()
      setForm({returnId:'',returnReference:'',customerId:'',customer:'',method:'Bank Transfer',refundDate:today(),amount:0,status:'Pending'})
    } finally {
      setIsSubmitting(false)
    }
  }

  const applyStatusUpdate = async (id) => {
    const selectedStatus = statusUpdates[id]
    if (!selectedStatus) return
    const refund = rows.find(x => x.id === id)
    if (!refund) return

    try {
      const isMock = isNaN(Number(id))
      const refundId = isMock ? 0 : Number(id)
      
      const payload = {
        refundId: refundId,
        returnId: refund.returnId ? Number(refund.returnId) : null,
        customerId: refund.customerId ? Number(refund.customerId) : null,
        refundReference: refund.referenceNumber || refund.refundReference || '',
        refundMethod: refund.method || refund.refundMethod || 'Bank Transfer',
        refundDate: refund.refundDate ? new Date(refund.refundDate).toISOString() : new Date().toISOString(),
        amount: Number(refund.amount || 0),
        status: selectedStatus
      }
      
      const res = await updateRefund(id, payload)
      if (res.success) {
        loadData()
        setStatusUpdates(u => {
          const next = { ...u }
          delete next[id]
          return next
        })
      } else {
        applyLocalRefundStatus(id, selectedStatus)
        setStatusUpdates(u => {
          const next = { ...u }
          delete next[id]
          return next
        })
      }
    } catch (err) {
      console.error(err)
      applyLocalRefundStatus(id, selectedStatus)
      setStatusUpdates(u => {
        const next = { ...u }
        delete next[id]
        return next
      })
    }
  }

  const cols=[
    {key:'referenceNumber',label:'Reference Number',render:r=>(<><strong>{r.referenceNumber || r.refundReference}</strong><div className="redm-muted">{r.id}</div></>)},
    {key:'returnReference',label:'Return Ref'},
    {key:'customer',label:'Customer'},
    {key:'method',label:'Refund Method',render:r=>r.method || r.refundMethod},
    {key:'refundDate',label:'Refund Date',render:r=>r.refundDate ? r.refundDate.split('T')[0] : ''},
    {key:'amount',label:'Amount',render:r=><span className="redm-money">{money(r.amount)}</span>},
    {key:'status',label:'Status',render:r=><Status>{r.status}</Status>},
    {
      key:'update',
      label:'Update',
      render:r=>{
        const isChanged = statusUpdates[r.id] !== undefined && statusUpdates[r.id] !== r.status
        return <div className="redm-mini-action" style={{ display: 'inline-flex', flexDirection: 'row', gap: '6px', alignItems: 'center', flexWrap: 'nowrap' }}>
          <select 
            value={statusUpdates[r.id] !== undefined ? statusUpdates[r.id] : r.status} 
            onChange={e=>setStatusUpdates(u=>({...u,[r.id]:e.target.value}))}
            style={{ minHeight: '28px', border: '1px solid #d7e0ec', borderRadius: '8px', flexShrink: 0 }}
          >
            {refundStatuses.map(s=><option key={s} value={s}>{s}</option>)}
          </select>
          <button 
            className="redm-iconbtn" 
            disabled={!isChanged} 
            onClick={()=>applyStatusUpdate(r.id)}
            style={{ 
              color: isChanged ? 'var(--primary)' : 'var(--muted)', 
              cursor: isChanged ? 'pointer' : 'default',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '6px',
              flexShrink: 0
            }}
          >
            <Save size={14}/>
          </button>
        </div>
      }
    }
  ]

  return <div className="redm-screen">
    <Header title="Refund Management" subtitle="Track refund method, reference number, refund date, amount, and status." metrics={[{label:'Refunds',value:rows.length},{label:'Pending',value:rows.filter(r=>r.status==='Pending').length,tone:'orange'},{label:'Completed Value',value:money(rows.filter(r=>r.status==='Completed').reduce((s,r)=>s+Number(r.amount || 0),0)),tone:'blue'}]}/>
    {isLoading ? (
      <div className="redm-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>Loading refund records...</div>
    ) : (
      <>
        <section className="redm-grid redm-grid--2">
          <form className="redm-card redm-refund-form" onSubmit={create}><div className="redm-title"><h2>Create Refund Transaction</h2></div><div className="redm-form-grid redm-refund-grid">
            <Field label="Return Reference"><select value={form.returnId} onChange={e=>onReturnChange(e.target.value)} disabled={isSubmitting}><option value="">Select Return</option>{returns.map((r, idx)=><option key={r.returnId || r.id || idx} value={r.returnId || r.id}>{r.returnNumber || r.returnId || r.id}</option>)}</select></Field>
            <Field label="Customer"><input value={form.customer} readOnly disabled/></Field>
            <Field label="Refund Method"><select value={form.method} onChange={e=>setForm(f=>({...f,method:e.target.value}))} disabled={isSubmitting}>{refundMethods.map(m=><option key={m}>{m}</option>)}</select></Field>
            <Field label="Refund Date"><input type="date" value={form.refundDate} onChange={e=>setForm(f=>({...f,refundDate:e.target.value}))} disabled={isSubmitting}/></Field>
            <Field label="Amount"><input type="number" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} disabled={isSubmitting}/></Field>
            <Field label="Status"><select value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))} disabled={isSubmitting}>{refundStatuses.map(s=><option key={s}>{s}</option>)}</select></Field>
          </div><div className="redm-btnrow"><button className="redm-btn redm-btn--primary" disabled={isSubmitting}><Plus size={15}/>{isSubmitting ? 'Adding...' : 'Add Refund'}</button></div></form>
          <article className="redm-card redm-methods"><div className="redm-title"><h2>Refund Methods</h2></div>{refundMethods.map(m=><span key={m}>{m}</span>)}</article>
        </section>
        <section className="redm-tabs-small"><button className={active==='all'?'active':''} onClick={()=>setActive('all')}>All</button>{refundStatuses.map(s=><button key={s} className={active===s?'active':''} onClick={()=>setActive(s)}>{s}</button>)}</section>
        <DataTable columns={cols} rows={filtered}/>
      </>
    )}
  </div>
}
