import { useEffect, useMemo, useState, useCallback } from 'react'
import { CheckCircle2, Plus } from 'lucide-react'
import { Header, Field, Status, DataTable } from '../components/Shared'
import { 
  exchangeStatuses,
  exchanges as mockExchanges,
  products as mockProducts,
  salesReturns as mockReturns
} from '../data/returnsMockData'
import { money } from '../utils/returnsUtils'
import { getExchanges, createExchange, moveExchangeNext, getSalesReturns } from '../../../api/businessApi'
import { getProducts } from '../../../api/productApi'
import './Exchange.css'

export default function ExchangeManagement(){
  const [rows,setRows]=useState([])
  const [products,setProducts]=useState([])
  const [returns,setReturns]=useState([])
  const [isLoading,setIsLoading]=useState(true)
  const [isSubmitting,setIsSubmitting]=useState(false)

  const [form,setForm]=useState({returnId:'',returnReference:'',customerId:'',customer:'',oldProductId:'',oldProduct:'',oldQty:1,oldValue:0,oldStatus:'Returned',newProductId:'',newProduct:'',newQty:1,newPrice:0,status:'Pending'})

  const diff=Number(form.newQty||0)*Number(form.newPrice||0)-Number(form.oldValue||0)
  const settlement=diff>0?`Collect ${money(diff)}`:diff<0?`Refund ${money(Math.abs(diff))}`:'No settlement required'
  const totals=useMemo(()=>({total:rows.length,open:rows.filter(r=>r.status!=='Completed').length,value:rows.reduce((s,r)=>s+Number(r.newPrice || 0)*Number(r.newQty || 0),0)}),[rows])
  
  const loadData = useCallback(async () => {
    setIsLoading(true)
    try {
      const [exRes, prodRes, retRes] = await Promise.all([
        getExchanges(),
        getProducts(),
        getSalesReturns()
      ])
      
      let exchangesData = exRes.success && exRes.data?.length ? exRes.data : mockExchanges
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_exchanges') || '[]')
        exchangesData = [...localList, ...exchangesData]
      } catch (e) {
        console.error(e)
      }
      
      setRows(exchangesData)
      setProducts(prodRes.success && prodRes.data?.length ? prodRes.data : mockProducts)
      
      const returnsData = retRes.success && retRes.data?.length ? retRes.data : mockReturns
      setReturns(returnsData.filter(r => ['Approved', 'Processed'].includes(r.status)))
    } catch (err) {
      console.error(err)
      let exchangesData = [...mockExchanges]
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_exchanges') || '[]')
        exchangesData = [...localList, ...exchangesData]
      } catch (e) {
        console.error(e)
      }
      setRows(exchangesData)
      setProducts(mockProducts)
      setReturns(mockReturns.filter(r => ['Approved', 'Processed'].includes(r.status)))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const set=(k,v)=>setForm(f=>({...f,[k]:v}))

  const onReturnChange = (id) => {
    const ret = returns.find(r => String(r.returnId || r.id) === String(id))
    const firstItem = ret?.items?.[0]
    setForm(f => ({
      ...f,
      returnId: id,
      returnReference: ret?.returnNumber || String(id),
      customerId: ret?.customerId || '',
      customer: ret?.customer || '',
      oldProductId: firstItem?.productId || '',
      oldProduct: firstItem?.productName || '',
      oldQty: firstItem?.quantity || 1,
      oldValue: firstItem?.total || 0,
    }))
  }

  const setOldProduct = (id) => {
    const p = products.find(x => String(x.id || x.productId) === String(id))
    setForm(f => ({
      ...f,
      oldProductId: id,
      oldProduct: p?.name || '',
      oldValue: (p?.price || 0) * (Number(form.oldQty) || 1)
    }))
  }

  const setNewProduct = (id) => {
    const p = products.find(x => String(x.id || x.productId) === String(id))
    setForm(f => ({
      ...f,
      newProductId: id,
      newProduct: p?.name || '',
      newPrice: p?.price || 0
    }))
  }

  const saveLocalExchange = () => {
    const newId = `EXC-${Date.now().toString().slice(-3)}`
    const localExchange = {
      id: newId,
      returnReference: form.returnReference || `RET-${String(form.returnId).padStart(3, '0')}`,
      customer: form.customer || 'Customer',
      oldProduct: form.oldProduct,
      oldQty: Number(form.oldQty || 1),
      oldValue: Number(form.oldValue || 0),
      oldStatus: 'Returned',
      newProduct: form.newProduct,
      newQty: Number(form.newQty || 1),
      newPrice: Number(form.newPrice || 0),
      differenceAmount: Math.abs(diff),
      settlementType: diff > 0 ? 'Collect' : diff < 0 ? 'Refund' : 'None',
      settlementAmount: Math.abs(diff),
      status: form.status || 'Pending',
      createdDate: new Date().toISOString().split('T')[0]
    }
    
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_exchanges') || '[]')
      localList.unshift(localExchange)
      localStorage.setItem('ims_local_exchanges', JSON.stringify(localList))
    } catch (e) {
      console.error(e)
    }
  }

  const advanceLocalExchange = (id) => {
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_exchanges') || '[]')
      const itemIdx = localList.findIndex(x => x.id === id)
      if (itemIdx !== -1) {
        const currentStatus = localList[itemIdx].status
        const currentIdx = exchangeStatuses.indexOf(currentStatus)
        const nextStatus = currentIdx !== -1 && currentIdx < exchangeStatuses.length - 1 
          ? exchangeStatuses[currentIdx + 1] 
          : currentStatus
        
        localList[itemIdx].status = nextStatus
        localStorage.setItem('ims_local_exchanges', JSON.stringify(localList))
        loadData()
        return
      }
      
      setRows(prev => prev.map(r => {
        if (r.id === id) {
          const currentStatus = r.status
          const currentIdx = exchangeStatuses.indexOf(currentStatus)
          const nextStatus = currentIdx !== -1 && currentIdx < exchangeStatuses.length - 1 
            ? exchangeStatuses[currentIdx + 1] 
            : currentStatus
          return { ...r, status: nextStatus }
        }
        return r
      }))
    } catch (e) {
      console.error(e)
    }
  }

  const submit=async e=>{
    e.preventDefault();
    if (!form.returnId) {
      alert('Return reference is required');
      return;
    }
    setIsSubmitting(true)
    try {
      const payload = {
        returnId: Number(form.returnId),
        customerId: form.customerId ? Number(form.customerId) : null,
        oldProductId: form.oldProductId ? Number(form.oldProductId) : null,
        oldQty: Number(form.oldQty || 1),
        newProductId: form.newProductId ? Number(form.newProductId) : null,
        newQty: Number(form.newQty || 1),
        oldProductValue: Number(form.oldValue || 0),
        newProductValue: Number(form.newPrice || 0) * Number(form.newQty || 1),
        differenceAmount: Math.abs(diff),
        settlementType: diff > 0 ? 'Collect' : diff < 0 ? 'Refund' : 'None',
        settlementAmount: Math.abs(diff),
        status: form.status || 'Pending'
      }
      const res = await createExchange(payload)
      if (!res.success) {
        saveLocalExchange()
        loadData()
        setForm({returnId:'',returnReference:'',customerId:'',customer:'',oldProductId:'',oldProduct:'',oldQty:1,oldValue:0,oldStatus:'Returned',newProductId:'',newProduct:'',newQty:1,newPrice:0,status:'Pending'})
      } else {
        loadData()
        setForm({returnId:'',returnReference:'',customerId:'',customer:'',oldProductId:'',oldProduct:'',oldQty:1,oldValue:0,oldStatus:'Returned',newProductId:'',newProduct:'',newQty:1,newPrice:0,status:'Pending'})
      }
    } catch (err) {
      console.error(err)
      saveLocalExchange()
      loadData()
      setForm({returnId:'',returnReference:'',customerId:'',customer:'',oldProductId:'',oldProduct:'',oldQty:1,oldValue:0,oldStatus:'Returned',newProductId:'',newProduct:'',newQty:1,newPrice:0,status:'Pending'})
    } finally {
      setIsSubmitting(false)
    }
  }

  const move=async id=>{
    if (window.confirm('Advance status for this exchange?')) {
      try {
        const res = await moveExchangeNext(id)
        if (res.success) {
          loadData()
        } else {
          advanceLocalExchange(id)
        }
      } catch (err) {
        console.error(err)
        advanceLocalExchange(id)
      }
    }
  }

  const cols=[
    {key:'id',label:'Exchange',render:r=><><strong>{r.id}</strong><div className="redm-muted">{r.returnReference}</div></>},
    {key:'customer',label:'Customer'},
    {key:'oldProduct',label:'Old Product',render:r=><>{r.oldProduct}<div className="redm-muted">Qty {r.oldQty} • {r.oldStatus}</div></>},
    {key:'newProduct',label:'New Product',render:r=><>{r.newProduct}<div className="redm-muted">Qty {r.newQty} • Total {money(r.newPrice)}</div></>},
    {key:'difference',label:'Difference',render:r=>money(r.differenceAmount)},
    {key:'settlement',label:'Settlement',render:r=>r.settlementType === 'Collect' ? `Collect ${money(r.settlementAmount)}` : r.settlementType === 'Refund' ? `Refund ${money(r.settlementAmount)}` : 'No settlement'},
    {key:'status',label:'Status',render:r=><Status>{r.status}</Status>},
    {key:'action',label:'Action',render:r=><button className="redm-btn" disabled={r.status==='Completed'} onClick={()=>move(r.id)}><CheckCircle2 size={15}/>Move Next</button>}
  ]

  return <div className="redm-screen">
    <Header title="Exchange Management" subtitle="Handle old product return, new product allocation, difference amount, and settlement." metrics={[{label:'Requests',value:totals.total},{label:'Open',value:totals.open,tone:'orange'},{label:'New Product Value',value:money(totals.value),tone:'blue'}]}/>
    {isLoading ? (
      <div className="redm-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>Loading exchange records...</div>
    ) : (
      <>
        <section className="redm-grid redm-grid--2">
          <form className="redm-card redm-exchange-form" onSubmit={submit}><div className="redm-title"><h2>Create Exchange</h2></div><div className="redm-form-grid redm-exchange-grid">
            <Field label="Return Reference"><select value={form.returnId} onChange={e=>onReturnChange(e.target.value)} disabled={isSubmitting}><option value="">Select Return</option>{returns.map((r, idx)=><option key={r.returnId || r.id || idx} value={r.returnId || r.id}>{r.returnNumber || r.returnId || r.id} - {r.customer}</option>)}</select></Field>
            <Field label="Customer"><input value={form.customer} readOnly disabled/></Field>
            <Field label="Old Product"><select value={form.oldProductId} onChange={e=>setOldProduct(e.target.value)} disabled={isSubmitting}><option value="">Select Product</option>{products.map((p, idx)=><option key={p.id || p.productId || idx} value={p.id || p.productId}>{p.name}</option>)}</select></Field>
            <Field label="Old Qty"><input type="number" value={form.oldQty} onChange={e=>set('oldQty',e.target.value)} disabled={isSubmitting}/></Field>
            <Field label="Old Product Value"><input type="number" value={form.oldValue} onChange={e=>set('oldValue',e.target.value)} disabled={isSubmitting}/></Field>
            <Field label="Old Status"><input value={form.oldStatus} onChange={e=>set('oldStatus',e.target.value)} disabled={isSubmitting}/></Field>
            <Field label="New Product"><select value={form.newProductId} onChange={e=>setNewProduct(e.target.value)} disabled={isSubmitting}><option value="">Select Product</option>{products.map((p, idx)=><option key={p.id || p.productId || idx} value={p.id || p.productId}>{p.name}</option>)}</select></Field>
            <Field label="New Qty"><input type="number" value={form.newQty} onChange={e=>set('newQty',e.target.value)} disabled={isSubmitting}/></Field>
            <Field label="New Price"><input type="number" value={form.newPrice} onChange={e=>set('newPrice',e.target.value)} disabled={isSubmitting}/></Field>
            <Field label="Status"><select value={form.status} onChange={e=>set('status',e.target.value)} disabled={isSubmitting}>{exchangeStatuses.map(s=><option key={s}>{s}</option>)}</select></Field>
          </div><div className="redm-settlement"><div><span>Old Product Value</span><strong>{money(form.oldValue)}</strong></div><div><span>New Product Value</span><strong>{money(form.newQty*form.newPrice)}</strong></div><div><span>Difference</span><strong>{money(Math.abs(diff))}</strong></div><div><span>Settlement</span><strong>{settlement}</strong></div></div><div className="redm-btnrow"><button className="redm-btn redm-btn--primary" disabled={isSubmitting}><Plus size={15}/>{isSubmitting ? 'Adding...' : 'Add Exchange'}</button></div></form>
          <article className="redm-card redm-status-flow"><div className="redm-title"><h2>Exchange Status Flow</h2></div>{exchangeStatuses.map((s,i)=><div key={s}><span>{i+1}</span><strong>{s}</strong></div>)}</article>
        </section>
        <DataTable columns={cols} rows={rows}/>
      </>
    )}
  </div>
}
