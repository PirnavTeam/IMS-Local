import { useEffect, useState, useCallback } from 'react'
import { Save } from 'lucide-react'
import { Header, Field, Status, DataTable } from '../components/Shared'
import { 
  damageActions, 
  damageSeverities, 
  damageTypes,
  damageAssessments as mockDamages,
  products as mockProducts,
  salesReturns as mockReturns
} from '../data/returnsMockData'
import { getDamages, createDamage, getSalesReturns } from '../../../api/businessApi'
import { getProducts } from '../../../api/productApi'
import './Damage.css'

export default function DamageManagement(){
  const [rows,setRows]=useState([])
  const [products,setProducts]=useState([])
  const [returns,setReturns]=useState([])
  const [isLoading,setIsLoading]=useState(true)
  const [isSubmitting,setIsSubmitting]=useState(false)

  const [form,setForm]=useState({returnId:'',returnReference:'',productId:'',product:'',sku:'',damageType:['Physical Damage'],severity:'Minor',action:'Repair',assessedBy:'Quality Inspector'})

  const loadData = useCallback(async () => {
    setIsLoading(true)
    try {
      const [dmgRes, prodRes, retRes] = await Promise.all([
        getDamages(),
        getProducts(),
        getSalesReturns()
      ])
      
      let damagesData = dmgRes.success && dmgRes.data?.length ? dmgRes.data : mockDamages
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_damages') || '[]')
        damagesData = [...localList, ...damagesData]
      } catch (e) {
        console.error(e)
      }
      
      setRows(damagesData)
      setProducts(prodRes.success && prodRes.data?.length ? prodRes.data : mockProducts)
      const returnsData = retRes.success && retRes.data?.length ? retRes.data : mockReturns
      setReturns(returnsData.filter(r => ['Approved', 'Processed'].includes(r.status)))
    } catch (err) {
      console.error(err)
      let damagesData = [...mockDamages]
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_damages') || '[]')
        damagesData = [...localList, ...damagesData]
      } catch (e) {
        console.error(e)
      }
      setRows(damagesData)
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
  const toggle=t=>setForm(f=>({...f,damageType:f.damageType.includes(t)?f.damageType.filter(x=>x!==t):[...f.damageType,t]}))
  
  const onReturnChange = (id) => {
    const ret = returns.find(r => String(r.returnId || r.id) === String(id))
    setForm(f => ({
      ...f,
      returnId: id,
      returnReference: ret?.returnNumber || String(id),
    }))
  }

  const productChange = (id) => {
    const p = products.find(x => String(x.id || x.productId) === String(id))
    setForm(f => ({
      ...f,
      productId: id,
      product: p?.name || '',
      sku: p?.sku || ''
    }))
  }

  const saveLocalDamage = () => {
    const newId = `DMG-${Date.now().toString().slice(-3)}`
    const localDamage = {
      id: newId,
      returnReference: form.returnReference || `RET-${String(form.returnId).padStart(3, '0')}`,
      returnId: form.returnId,
      productId: form.productId,
      product: form.product,
      sku: form.sku,
      damageType: form.damageType.join(', '),
      severity: form.severity,
      action: form.action,
      assessedBy: form.assessedBy,
      date: new Date().toISOString().split('T')[0]
    }
    
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_damages') || '[]')
      localList.unshift(localDamage)
      localStorage.setItem('ims_local_damages', JSON.stringify(localList))
    } catch (e) {
      console.error(e)
    }
  }

  const submit=async e=>{
    e.preventDefault();
    if (!form.returnId || !form.productId) {
      alert('Return reference and Product are required');
      return;
    }
    setIsSubmitting(true)
    try {
      const payload = {
        returnId: Number(form.returnId),
        productId: Number(form.productId),
        damageType: form.damageType.join(', '),
        severity: form.severity,
        action: form.action,
        assessedBy: form.assessedBy
      }
      const res = await createDamage(payload)
      if (!res.success) {
        saveLocalDamage()
        loadData()
        setForm({returnId:'',returnReference:'',productId:'',product:'',sku:'',damageType:['Physical Damage'],severity:'Minor',action:'Repair',assessedBy:'Quality Inspector'})
      } else {
        loadData()
        setForm({returnId:'',returnReference:'',productId:'',product:'',sku:'',damageType:['Physical Damage'],severity:'Minor',action:'Repair',assessedBy:'Quality Inspector'})
      }
    } catch (err) {
      console.error(err)
      saveLocalDamage()
      loadData()
      setForm({returnId:'',returnReference:'',productId:'',product:'',sku:'',damageType:['Physical Damage'],severity:'Minor',action:'Repair',assessedBy:'Quality Inspector'})
    } finally {
      setIsSubmitting(false)
    }
  }

  const cols=[
    {key:'id',label:'Assessment',render:r=><><strong>{r.id}</strong><div className="redm-muted">{r.date}</div></>},
    {key:'returnReference',label:'Return Ref'},
    {key:'product',label:'Product',render:r=><>{r.product}<div className="redm-muted">{r.sku}</div></>},
    {key:'damageType',label:'Damage Type'},
    {key:'severity',label:'Severity',render:r=><Status>{r.severity}</Status>},
    {key:'action',label:'Action',render:r=><Status>{r.action}</Status>},
    {key:'assessedBy',label:'Assessed By'}
  ]

  return <div className="redm-screen">
    <Header title="Damage Management" subtitle="Assess physical damage, broken, cracked, missing parts, water damage, and electrical fault." metrics={[{label:'Assessments',value:rows.length},{label:'Critical/Major',value:rows.filter(r=>['Major','Critical'].includes(r.severity)).length,tone:'red'}]}/>
    {isLoading ? (
      <div className="redm-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>Loading damage assessments...</div>
    ) : (
      <>
        <section className="redm-grid redm-grid--2">
          <form className="redm-card redm-damage-form" onSubmit={submit}><div className="redm-title"><h2>Damage Assessment</h2></div><div className="redm-form-grid redm-damage-grid">
            <Field label="Return Reference"><select value={form.returnId} onChange={e=>onReturnChange(e.target.value)} disabled={isSubmitting}><option value="">Select Return</option>{returns.map((r, idx)=><option key={r.returnId || r.id || idx} value={r.returnId || r.id}>{r.returnNumber || r.returnId || r.id}</option>)}</select></Field>
            <Field label="Product"><select value={form.productId} onChange={e=>productChange(e.target.value)} disabled={isSubmitting}><option value="">Select Product</option>{products.map((p, idx)=><option key={p.id || p.productId || idx} value={p.id || p.productId}>{p.name}</option>)}</select></Field>
            <Field label="SKU"><input value={form.sku} readOnly disabled/></Field>
            <Field label="Damage Severity"><select value={form.severity} onChange={e=>set('severity',e.target.value)} disabled={isSubmitting}>{damageSeverities.map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Action"><select value={form.action} onChange={e=>set('action',e.target.value)} disabled={isSubmitting}>{damageActions.map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Assessed By"><input value={form.assessedBy} onChange={e=>set('assessedBy',e.target.value)} disabled={isSubmitting}/></Field>
          </div><div className="redm-checks">{damageTypes.map(x=><label key={x}><input type="checkbox" checked={form.damageType.includes(x)} onChange={()=>toggle(x)} disabled={isSubmitting}/><span>{x}</span></label>)}</div><div className="redm-btnrow"><button className="redm-btn redm-btn--primary" disabled={isSubmitting}><Save size={15}/>{isSubmitting ? 'Saving...' : 'Save Assessment'}</button></div></form>
          <article className="redm-card redm-guide"><div className="redm-title"><h2>Action Logic</h2></div>{damageActions.map(x=><div key={x}><strong>{x}</strong><p>{desc(x)}</p></div>)}</article>
        </section>
        <DataTable columns={cols} rows={rows}/>
      </>
    )}
  </div>
}
function desc(x){return x==='Return To Stock'?'Good items return to available stock.':x==='Repair'?'Repairable items move to repair stock.':x==='Vendor Return'?'Supplier/manufacturing defects go to vendor.':x==='Scrap'?'Non-recoverable items move to scrap stock.':'Warranty cases move to claim workflow.'}
