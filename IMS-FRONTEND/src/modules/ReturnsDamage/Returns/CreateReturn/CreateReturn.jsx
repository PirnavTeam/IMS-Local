import { useCallback, useEffect, useMemo, useState } from 'react'
import { FileImage, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { Header, Field } from '../../components/Shared'
import { 
  productConditions, 
  returnReasons, 
  returnTypes,
  customers as mockCustomers,
  invoices as mockInvoices,
  warehouses as mockWarehouses,
  products as mockProducts 
} from '../../data/returnsMockData'
import { money, today } from '../../utils/returnsUtils'
import { getCustomers } from '../../../../api/customersApi'
import { getWarehouses } from '../../../../api/warehousesApi'
import { getProducts } from '../../../../api/productApi'
import { getInvoices, createSalesReturn } from '../../../../api/businessApi'
import './CreateReturn.css'

const line={productId:'',quantity:1,unitPrice:0,condition:'Good'}
export default function CreateReturn(){
  const [form,setForm]=useState({returnType:'Refund',invoice:'',customerId:'',warehouseId:'',returnDate:today(),reason:'',remarks:'',products:[{...line}]})
  const [touched,setTouched]=useState(false)
  const [success,setSuccess]=useState('')
  const [isSubmitting,setIsSubmitting]=useState(false)
  const [isLoading,setIsLoading]=useState(true)

  const [customers,setCustomers]=useState([])
  const [invoices,setInvoices]=useState([])
  const [warehouses,setWarehouses]=useState([])
  const [products,setProducts]=useState([])

  const [files, setFiles] = useState({
    customerImages: [],
    damagePhotos: [],
    invoicePhoto: [],
    supportingDocuments: []
  })

  useEffect(() => {
    const load = async () => {
      setIsLoading(true)
      try {
        const [custRes, invRes, whRes, prodRes] = await Promise.all([
          getCustomers(),
          getInvoices(),
          getWarehouses(),
          getProducts()
        ])
        
        setCustomers(custRes.success && custRes.data?.length ? custRes.data : mockCustomers)
        setInvoices(invRes.success && invRes.data?.length ? invRes.data : mockInvoices)
        setWarehouses(whRes.success && whRes.data?.length ? whRes.data : mockWarehouses)
        setProducts(prodRes.success && prodRes.data?.length ? prodRes.data : mockProducts)
      } catch (err) {
        console.error(err)
        setCustomers(mockCustomers)
        setInvoices(mockInvoices)
        setWarehouses(mockWarehouses)
        setProducts(mockProducts)
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [])

  const invoice=invoices.find(i=>String(i.id)===String(form.invoice))
  const options=useMemo(()=>invoice && invoice.items?.length ? products.filter(p=>invoice.items.some(l=>String(l.productId)===String(p.id))):products,[invoice, products])
  const total=form.products.reduce((s,l)=>s+Number(l.quantity||0)*Number(l.unitPrice||0),0)
  const set=(k,v)=>setForm(f=>({...f,[k]:v}))

  const handleFileChange = (key, event) => {
    const selectedFiles = Array.from(event.target.files || []);
    setFiles(prev => ({
      ...prev,
      [key]: selectedFiles
    }));
  };

  const onInvoice=(id)=>{
    const inv=invoices.find(i=>String(i.id)===String(id))
    setForm(f=>({
      ...f,
      invoice:id,
      customerId:inv?.customerId||'',
      warehouseId:inv?.warehouseId||'',
      products:inv?.items?.length
        ?[{productId:inv.items[0].productId,quantity:1,unitPrice:inv.items[0].price || 0,condition:'Good'}]
        :[{...line}]
    }))
  }

  const setLine=(i,k,v)=>setForm(f=>{
    const currentInvoice = invoices.find(inv=>String(inv.id)===String(f.invoice))
    return {
      ...f,
      products:f.products.map((l,idx)=>{
        if (idx!==i) return l;
        let extra = {}
        let parsedVal = v;
        if (k === 'quantity') {
          parsedVal = v === '' ? '' : parseInt(v, 10);
        } else if (k === 'unitPrice') {
          parsedVal = v === '' ? '' : parseFloat(v);
        }
        if (k==='productId') {
          const invItem = currentInvoice?.items?.find(x=>String(x.productId)===String(v))
          const prodItem = products.find(p=>String(p.id)===String(v))
          extra = { unitPrice: invItem?.price || prodItem?.price || 0 }
        }
        return {...l,[k]:parsedVal,...extra}
      })
    }
  })

  const add=()=>setForm(f=>({...f,products:[...f.products,{...line}]}))
  const remove=(i)=>setForm(f=>({...f,products:f.products.filter((_,idx)=>idx!==i)}))
  const errors=validate(form,invoice)

  const saveLocalReturn = useCallback(() => {
    const newReturnId = `RET-${Date.now().toString().slice(-3)}`
    const localReturn = {
      id: newReturnId,
      returnId: newReturnId,
      returnNumber: newReturnId,
      customerId: form.customerId,
      customer: customers.find(c => String(c.id) === String(form.customerId))?.name || 'Customer',
      invoice: form.invoice,
      productCount: form.products.length,
      returnType: form.returnType,
      status: 'Pending',
      warehouse: warehouses.find(w => String(w.id) === String(form.warehouseId))?.name || 'Warehouse',
      warehouseId: form.warehouseId,
      returnValue: total,
      invoiceValue: invoice ? invoice.totalAmount : 0,
      paidAmount: invoice ? invoice.totalAmount : 0,
      outstanding: 0,
      creditNote: 0,
      refundAmount: form.returnType === 'Refund' ? total : 0,
      balanceAdjustment: 0,
      reason: form.reason || 'Other',
      createdDate: today(),
      createdBy: 'IMS Admin',
      items: form.products.map(p => ({
        product: products.find(prod => String(prod.id) === String(p.productId))?.name || 'Product',
        qty: p.quantity,
        price: p.unitPrice,
        total: p.quantity * p.unitPrice,
        condition: p.condition
      }))
    }
    
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_returns') || '[]')
      localList.unshift(localReturn)
      localStorage.setItem('ims_local_returns', JSON.stringify(localList))
    } catch (e) {
      console.error(e)
    }
  }, [form, customers, warehouses, total, invoice, products])
  
  const submit=async e=>{
    e.preventDefault();
    setTouched(true);
    setSuccess('');
    
    const currentInvoice = invoices.find(inv=>String(inv.id)===String(form.invoice))
    const currentErrors = validate(form, currentInvoice)
    if(Object.keys(currentErrors).length)return;

    setIsSubmitting(true)
    try {
      const hasFiles = Object.values(files).some(arr => arr.length > 0)
      let payload;

      if (hasFiles) {
        payload = new FormData();
        payload.append('returnType', form.returnType);
        payload.append('invoiceId', form.invoice ? String(form.invoice) : '');
        payload.append('customerId', form.customerId ? String(form.customerId) : '');
        payload.append('warehouseId', form.warehouseId ? String(form.warehouseId) : '');
        payload.append('returnDate', new Date(form.returnDate).toISOString());
        payload.append('reason', form.reason || 'Other');
        payload.append('remarks', form.remarks || '');
        
        form.products.forEach((p, idx) => {
          payload.append(`items[${idx}].productId`, String(p.productId));
          if (p.variantId) {
            payload.append(`items[${idx}].variantId`, String(p.variantId));
          }
          payload.append(`items[${idx}].quantity`, String(p.quantity || 0));
          payload.append(`items[${idx}].price`, String(p.unitPrice || 0));
          payload.append(`items[${idx}].condition`, p.condition || 'Good');
        });
        
        files.customerImages.forEach(file => payload.append('customerImages', file));
        files.damagePhotos.forEach(file => payload.append('damagePhotos', file));
        files.invoicePhoto.forEach(file => payload.append('invoicePhoto', file));
        files.supportingDocuments.forEach(file => payload.append('supportingDocuments', file));
      } else {
        payload = {
          returnType: form.returnType,
          invoiceId: form.invoice ? Number(form.invoice) : null,
          customerId: form.customerId ? Number(form.customerId) : null,
          warehouseId: form.warehouseId ? Number(form.warehouseId) : null,
          returnDate: new Date(form.returnDate).toISOString(),
          reason: form.reason || 'Other',
          remarks: form.remarks || '',
          items: form.products.map(p => ({
            productId: Number(p.productId),
            variantId: p.variantId ? Number(p.variantId) : null,
            quantity: Number(p.quantity || 0),
            price: Number(p.unitPrice || 0),
            condition: p.condition || 'Good'
          }))
        };
      }

      const res = await createSalesReturn(payload)
      if (!res.success) {
        saveLocalReturn()
        setSuccess(`[Demo/Offline Mode] Return created successfully. Return value ${money(total)}.`)
        setTimeout(() => {
          window.history.back()
        }, 1500)
      } else {
        setSuccess(`Return created successfully. Return value ${money(total)}.`)
        setTimeout(() => {
          window.history.back()
        }, 1500)
      }
    } catch (err) {
      console.error(err)
      // Fallback for offline network errors
      saveLocalReturn()
      setSuccess(`[Demo/Offline Mode] Return created successfully. Return value ${money(total)}.`)
      setTimeout(() => {
        window.history.back()
      }, 1500)
    } finally {
      setIsSubmitting(false)
    }
  }

  return <div className="redm-screen">
    <Header title="Create Return" subtitle="Create refund, exchange, replacement, credit note, damage claim, or warranty return." metrics={[{label:'Invoice Value',value:invoice?money(invoice.totalAmount):'Select invoice'},{label:'Return Value',value:money(total),tone:'blue'}]}/>
    {success&&<div className="redm-message">{success}</div>}
    {touched&&Object.keys(errors).length>0&&<div className="redm-message redm-error">Please fix validation errors.</div>}
    
    {isLoading ? (
      <div className="redm-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>Loading setup data from API...</div>
    ) : (
      <form className="redm-card redm-create" onSubmit={submit}>
        <section><div className="redm-title"><div><h2>Return Information</h2><p>Basic sales and customer reference.</p></div></div><div className="redm-form-grid">
          <Field label="Return Type" error={touched&&errors.returnType}><select value={form.returnType} onChange={e=>set('returnType',e.target.value)}>{returnTypes.map(x=><option key={x}>{x}</option>)}</select></Field>
          <Field label="Invoice" error={touched&&errors.invoice}><select value={form.invoice} onChange={e=>onInvoice(e.target.value)}><option value="">Select invoice</option>{invoices.map((i, idx)=><option key={i.id || idx} value={i.id}>{i.invoiceNumber || i.id} - {i.customerName}</option>)}</select></Field>
          <Field label="Customer" error={touched&&errors.customerId}><select value={form.customerId} onChange={e=>set('customerId',e.target.value)}><option value="">Select customer</option>{customers.map((c, idx)=><option key={c.id || idx} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Warehouse" error={touched&&errors.warehouseId}><select value={form.warehouseId} onChange={e=>set('warehouseId',e.target.value)}><option value="">Select warehouse</option>{warehouses.map((w, idx)=><option key={w.id || idx} value={w.id}>{w.name}</option>)}</select></Field>
          <Field label="Return Date" error={touched&&errors.returnDate}><input type="date" value={form.returnDate} onChange={e=>set('returnDate',e.target.value)}/></Field>
          <Field label="Reason" error={touched&&errors.reason}><select value={form.reason} onChange={e=>set('reason',e.target.value)}><option value="">Select reason</option>{returnReasons.map(x=><option key={x}>{x}</option>)}</select></Field>
          <Field label="Remarks" full><textarea value={form.remarks} onChange={e=>set('remarks',e.target.value)} placeholder="Approval context or customer note"/></Field>
        </div></section>
        <section><div className="redm-title"><div><h2>Product Section</h2><p>Return value auto-calculates.</p></div><button type="button" className="redm-btn redm-btn--soft" onClick={add} disabled={isSubmitting}><Plus size={15}/>Add Product</button></div>
          <div className="redm-product-lines">{form.products.map((l,i)=>{const max=invoice?.items?.find(x=>String(x.productId)===String(l.productId))?.quantity||999;const e=touched?lineError(l,max):'';return <div className="redm-product-line" key={i}>
            <Field label="Product" error={touched&&!l.productId?'Product required':''}><select value={l.productId} onChange={e=>setLine(i,'productId',e.target.value)} disabled={isSubmitting}><option value="">Select product</option>{options.map((p, idx)=><option key={p.id || idx} value={p.id}>{p.name}</option>)}</select></Field>
            <Field label={`Quantity ${invoice?`(Max ${max})`:''}`} error={e}><input type="number" min="1" value={l.quantity} onChange={e=>setLine(i,'quantity',e.target.value)} disabled={isSubmitting}/></Field>
            <Field label="Unit Price"><input type="number" value={l.unitPrice} onChange={e=>setLine(i,'unitPrice',e.target.value)} disabled={isSubmitting}/></Field>
            <Field label="Return Value"><input readOnly value={money(Number(l.quantity||0)*Number(l.unitPrice||0))}/></Field>
            <Field label="Product Condition"><select value={l.condition} onChange={e=>setLine(i,'condition',e.target.value)} disabled={isSubmitting}>{productConditions.map(x=><option key={x}>{x}</option>)}</select></Field>
            <button type="button" className="redm-iconbtn redm-delete-line" disabled={form.products.length===1 || isSubmitting} onClick={()=>remove(i)}><Trash2 size={15}/></button>
          </div>})}</div>{touched&&errors.products&&<p className="redm-form-error">{errors.products}</p>}</section>
        <section>
          <div className="redm-title">
            <div>
              <h2>Attachments</h2>
              <p>Customer images, damage photos, invoice photo, supporting documents.</p>
            </div>
          </div>
          <div className="redm-grid redm-grid--4">
            {[
              { label: 'Customer Images', key: 'customerImages' },
              { label: 'Damage Photos', key: 'damagePhotos' },
              { label: 'Invoice Photo', key: 'invoicePhoto' },
              { label: 'Supporting Documents', key: 'supportingDocuments' }
            ].map(({ label, key }) => {
              const fileList = files[key] || [];
              const displayText = fileList.length > 0 
                ? `${label} (${fileList.length} file${fileList.length > 1 ? 's' : ''})` 
                : label;
              return (
                <label 
                  className="redm-upload" 
                  key={key} 
                  style={fileList.length > 0 ? { borderColor: 'var(--primary)', color: 'var(--primary)' } : undefined}
                >
                  <FileImage size={18} />
                  <span>{displayText}</span>
                  <input 
                    type="file" 
                    multiple 
                    disabled={isSubmitting} 
                    onChange={e => handleFileChange(key, e)} 
                  />
                </label>
              );
            })}
          </div>
        </section>
        <footer className="redm-form-footer"><div><span>Total Return Value</span><strong>{money(total)}</strong></div><div className="redm-btnrow"><button type="button" className="redm-btn" onClick={()=>window.history.back()} disabled={isSubmitting}><RotateCcw size={15}/>Cancel</button><button className="redm-btn redm-btn--primary" disabled={isSubmitting}><Save size={15}/>{isSubmitting ? 'Creating...' : 'Create Return'}</button></div></footer>
      </form>
    )}
  </div>
}
function validate(f,inv){const e={};['returnType','invoice','customerId','warehouseId','returnDate','reason'].forEach(k=>{if(!f[k])e[k]='Required'}); if(!f.products.length||f.products.some(l=>!l.productId))e.products='At least one product should be selected'; f.products.forEach(l=>{const max=inv?.items?.find(x=>String(x.productId)===String(l.productId))?.quantity||999; const le=lineError(l,max); if(le)e.products=le}); return e}
function lineError(l,max){const q=Number(l.quantity); if(!q||q<=0)return 'Quantity must be greater than zero'; if(q>max)return 'Quantity cannot be greater than invoice quantity'; return ''}
