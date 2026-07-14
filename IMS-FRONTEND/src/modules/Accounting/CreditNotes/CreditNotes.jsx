import { useEffect, useMemo, useState, useCallback } from 'react'
import { FileText, Plus, Save } from 'lucide-react'
import { Header, Field, Status, DataTable } from '../../ReturnsDamage/components/Shared'
import { 
  creditNotes as mockCreditNotes,
  salesReturns as mockReturns,
  customers as mockCustomers
} from '../../ReturnsDamage/data/returnsMockData'
import { money, includes } from '../../ReturnsDamage/utils/returnsUtils'
import { getCreditNotesList, createCreditNote, updateCreditNote, getSalesReturns } from '../../../api/businessApi'
import { getCustomers } from '../../../api/customersApi'
import './CreditNotes.css'

export default function CreditNotes(){
  const [rows,setRows]=useState([])
  const [returns,setReturns]=useState([])
  const [customers,setCustomers]=useState([])
  const [isLoading,setIsLoading]=useState(true)
  const [isSubmitting,setIsSubmitting]=useState(false)
  const [search,setSearch]=useState('')
  const [form,setForm]=useState({returnId:'',returnReference:'',customerId:'',customer:'',amount:0})
  const [usage,setUsage]=useState({})

  const loadData = useCallback(async () => {
    setIsLoading(true)
    try {
      const [cnRes, retRes, custRes] = await Promise.all([
        getCreditNotesList(),
        getSalesReturns(),
        getCustomers()
      ])
      
      let creditNotesData = cnRes.success && cnRes.data?.length ? cnRes.data : mockCreditNotes
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_credit_notes') || '[]')
        creditNotesData = [...localList, ...creditNotesData]
      } catch (e) {
        console.error(e)
      }
      
      setRows(creditNotesData)
      const returnsData = retRes.success && retRes.data?.length ? retRes.data : mockReturns
      setReturns(returnsData.filter(r => ['Approved', 'Processed'].includes(r.status)))
      setCustomers(custRes.success && custRes.data?.length ? custRes.data : mockCustomers)
    } catch (err) {
      console.error(err)
      let creditNotesData = [...mockCreditNotes]
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_credit_notes') || '[]')
        creditNotesData = [...localList, ...creditNotesData]
      } catch (e) {
        console.error(e)
      }
      setRows(creditNotesData)
      setReturns(mockReturns.filter(r => ['Approved', 'Processed'].includes(r.status)))
      setCustomers(mockCustomers)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filtered=useMemo(()=>rows.filter(r=>!search||includes(`${r.creditNoteNumber || r.id} ${r.customer} ${r.returnReference} ${r.status}`,search)),[rows,search])
  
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

  const saveLocalCreditNote = () => {
    const newId = `CN-${Date.now().toString().slice(-6)}`
    const localCN = {
      id: newId,
      creditNoteNumber: newId,
      returnReference: form.returnReference || `RET-${String(form.returnId).padStart(3, '0')}`,
      returnId: form.returnId,
      customer: form.customer || 'Customer',
      customerId: form.customerId,
      amount: Number(form.amount),
      usedAmount: 0,
      remainingAmount: Number(form.amount),
      status: 'Active',
      createdDate: new Date().toISOString().split('T')[0]
    }
    
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_credit_notes') || '[]')
      localList.unshift(localCN)
      localStorage.setItem('ims_local_credit_notes', JSON.stringify(localList))
    } catch (e) {
      console.error(e)
    }
  }

  const applyLocalCreditNote = (id, used, rem, status) => {
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_credit_notes') || '[]')
      const itemIdx = localList.findIndex(x => x.id === id)
      if (itemIdx !== -1) {
        localList[itemIdx].usedAmount = used
        localList[itemIdx].remainingAmount = rem
        localList[itemIdx].status = status
        localStorage.setItem('ims_local_credit_notes', JSON.stringify(localList))
        loadData()
        return
      }
      
      setRows(prev => prev.map(r => {
        if (r.id === id) {
          return { ...r, usedAmount: used, remainingAmount: rem, status: status }
        }
        return r
      }))
    } catch (e) {
      console.error(e)
    }
  }

  const create=async e=>{
    e.preventDefault();
    if(!form.customerId || !form.returnId || Number(form.amount)<=0) {
      alert('Customer, Return reference, and positive Amount are required');
      return;
    }
    setIsSubmitting(true)
    try {
      const payload = {
        returnId: Number(form.returnId),
        customerId: Number(form.customerId),
        amount: Number(form.amount),
        status: 'Active',
        usedAmount: 0,
        remainingAmount: Number(form.amount),
        creditNoteNumber: `CN-${Date.now().toString().slice(-6)}`
      }
      const res = await createCreditNote(payload)
      if (!res.success) {
        saveLocalCreditNote()
        loadData()
        setForm({returnId:'',returnReference:'',customerId:'',customer:'',amount:0})
      } else {
        loadData()
        setForm({returnId:'',returnReference:'',customerId:'',customer:'',amount:0})
      }
    } catch (err) {
      console.error(err)
      saveLocalCreditNote()
      loadData()
      setForm({returnId:'',returnReference:'',customerId:'',customer:'',amount:0})
    } finally {
      setIsSubmitting(false)
    }
  }

  const apply=async id=>{
    const amt=Number(usage[id]||0);
    if(amt<=0) return;
    const r = rows.find(x => x.id === id)
    if (!r) return
    const used = Math.min((r.usedAmount || 0) + amt, r.amount)
    const rem = Math.max(r.amount - used, 0)
    const status = rem === 0 ? 'Used' : 'Partially Used'

    const payload = {
      ...r,
      usedAmount: used,
      remainingAmount: rem,
      status
    }
    try {
      const res = await updateCreditNote(id, payload)
      if (res.success) {
        loadData()
        setUsage(u=>({...u,[id]:''}))
      } else {
        applyLocalCreditNote(id, used, rem, status)
        setUsage(u=>({...u,[id]:''}))
      }
    } catch (err) {
      console.error(err)
      applyLocalCreditNote(id, used, rem, status)
      setUsage(u=>({...u,[id]:''}))
    }
  }

  const cols=[
    {key:'id',label:'Credit Note Number',render:r=><><strong>{r.creditNoteNumber || r.id}</strong><div className="redm-muted">{r.createdDate}</div></>},
    {key:'customer',label:'Customer'},
    {key:'returnReference',label:'Return Reference'},
    {key:'amount',label:'Amount',render:r=>money(r.amount)},
    {key:'status',label:'Status',render:r=><Status>{r.status}</Status>},
    {key:'usedAmount',label:'Used Amount',render:r=>money(r.usedAmount)},
    {key:'remainingAmount',label:'Remaining Amount',render:r=><span className="redm-money">{money(r.remainingAmount)}</span>},
    {key:'use',label:'Use Credit',render:r=><div className="redm-mini-action"><input type="number" value={usage[r.id]||''} onChange={e=>setUsage(u=>({...u,[r.id]:e.target.value}))} placeholder="Amount"/><button className="redm-iconbtn" onClick={()=>apply(r.id)}><Save size={14}/></button></div>}
  ]

  return <div className="redm-screen">
    <Header title="Credit Note Screen" subtitle="Create, track, and consume credit notes." metrics={[{label:'Credit Notes',value:rows.length},{label:'Total Amount',value:money(rows.reduce((s,r)=>s+Number(r.amount || 0),0)),tone:'blue'},{label:'Balance',value:money(rows.reduce((s,r)=>s+Number(r.remainingAmount || 0),0)),tone:'orange'}]}/>
    {isLoading ? (
      <div className="redm-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>Loading credit notes...</div>
    ) : (
      <>
        <section className="redm-grid redm-grid--2">
          <form className="redm-card redm-credit-form" onSubmit={create}><div className="redm-title"><h2>Create Credit Note</h2></div><div className="redm-form-grid redm-credit-grid">
            <Field label="Return Reference"><select value={form.returnId} onChange={e=>onReturnChange(e.target.value)} disabled={isSubmitting}><option value="">Select Return</option>{returns.map((r, idx)=><option key={r.returnId || r.id || idx} value={r.returnId || r.id}>{r.returnNumber || r.returnId || r.id}</option>)}</select></Field>
            <Field label="Customer"><select value={form.customerId} onChange={e=>setForm(f=>({...f,customerId:e.target.value}))} disabled={isSubmitting}><option value="">Select Customer</option>{customers.map((c, idx)=><option key={c.customerId || c.id || idx} value={c.customerId || c.id}>{c.name}</option>)}</select></Field>
            <Field label="Amount"><input type="number" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} disabled={isSubmitting}/></Field>
          </div><div className="redm-btnrow"><button className="redm-btn redm-btn--primary" disabled={isSubmitting}><Plus size={15}/>{isSubmitting ? 'Creating...' : 'Create Credit Note'}</button></div></form>
          <article className="redm-card redm-credit-example"><FileText size={20}/><h2>Example</h2><p><strong>CN-001</strong> Amount {money(5000)}, Used {money(2000)}, Balance {money(3000)}</p></article>
        </section>
        <section className="redm-card"><input className="redm-input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search credit note, customer, return reference..."/></section>
        <DataTable columns={cols} rows={filtered}/>
      </>
    )}
  </div>
}
