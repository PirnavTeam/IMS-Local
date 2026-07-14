import { useEffect, useState, useCallback } from 'react'
import { ClipboardCheck, FileImage, Save } from 'lucide-react'
import { Header, Field, Status, DataTable } from '../components/Shared'
import { 
  productConditions,
  inspections as mockInspections,
  salesReturns as mockReturns 
} from '../data/returnsMockData'
import { today } from '../utils/returnsUtils'
import { getInspections, createInspection, getSalesReturns } from '../../../api/businessApi'
import './Inspection.css'

const decisions=['Approve','Reject','Partial Approve']
const finalActions=['Return To Stock','Move To Damage Stock','Move To Repair Stock','Move To Scrap Stock','Vendor Return','Warranty Claim']

export default function Inspection(){
  const [rows,setRows]=useState([])
  const [returns,setReturns]=useState([])
  const [isLoading,setIsLoading]=useState(true)
  const [isSubmitting,setIsSubmitting]=useState(false)
  const [form,setForm]=useState({returnId:'',returnReference:'',inspector:'Quality Inspector',inspectionDate:today(),remarks:'',decision:'Approve',productCondition:'Good',finalAction:'Return To Stock'})
  const [files, setFiles] = useState([])

  const loadData = useCallback(async () => {
    setIsLoading(true)
    try {
      const [inspRes, retRes] = await Promise.all([
        getInspections(),
        getSalesReturns()
      ])
      
      let inspectionsData = inspRes.success && inspRes.data?.length ? inspRes.data : mockInspections
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_inspections') || '[]')
        inspectionsData = [...localList, ...inspectionsData]
      } catch (e) {
        console.error(e)
      }
      
      setRows(inspectionsData)
      const returnsData = retRes.success && retRes.data?.length ? retRes.data : mockReturns
      setReturns(returnsData.filter(r => ['Pending', 'Approved', 'Received'].includes(r.status)))
    } catch (err) {
      console.error(err)
      let inspectionsData = [...mockInspections]
      try {
        const localList = JSON.parse(localStorage.getItem('ims_local_inspections') || '[]')
        inspectionsData = [...localList, ...inspectionsData]
      } catch (e) {
        console.error(e)
      }
      setRows(inspectionsData)
      setReturns(mockReturns.filter(r => ['Pending', 'Approved', 'Received'].includes(r.status)))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const set=(k,v)=>setForm(f=>({...f,[k]:v}))

  const handleFileChange = (e) => {
    setFiles(Array.from(e.target.files || []))
  }

  const onReturnChange = (id) => {
    const ret = returns.find(r => String(r.returnId || r.id) === String(id))
    setForm(f => ({
      ...f,
      returnId: id,
      returnReference: ret?.returnNumber || String(id),
    }))
  }

  const saveLocalInspection = () => {
    const newId = `INSP-${Date.now().toString().slice(-3)}`
    const localInspection = {
      id: newId,
      returnReference: form.returnReference || `RET-${String(form.returnId).padStart(3, '0')}`,
      returnId: form.returnId,
      inspector: form.inspector,
      decision: form.decision,
      productCondition: form.productCondition,
      finalAction: form.finalAction,
      remarks: form.remarks,
      date: form.inspectionDate
    }
    
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_inspections') || '[]')
      localList.unshift(localInspection)
      localStorage.setItem('ims_local_inspections', JSON.stringify(localList))
    } catch (e) {
      console.error(e)
    }
  }

  const submit=async e=>{
    e.preventDefault();
    if (!form.returnId) {
      alert('Return Reference is required');
      return;
    }
    setIsSubmitting(true)
    try {
      const hasFiles = files.length > 0
      let payload;
      if (hasFiles) {
        payload = new FormData();
        payload.append('returnId', String(form.returnId));
        payload.append('inspector', form.inspector || '');
        payload.append('inspectionDate', new Date(form.inspectionDate).toISOString());
        payload.append('decision', form.decision);
        payload.append('productCondition', form.productCondition);
        payload.append('finalAction', form.finalAction);
        payload.append('remarks', form.remarks || '');
        files.forEach(file => payload.append('files', file));
      } else {
        payload = {
          returnId: Number(form.returnId),
          inspector: form.inspector,
          inspectionDate: new Date(form.inspectionDate).toISOString(),
          decision: form.decision,
          productCondition: form.productCondition,
          finalAction: form.finalAction,
          remarks: form.remarks
        }
      }

      const res = await createInspection(payload)
      if (!res.success) {
        saveLocalInspection()
        loadData()
        setForm({returnId:'',returnReference:'',inspector:'Quality Inspector',inspectionDate:today(),decision:'Approve',productCondition:'Good',finalAction:'Return To Stock',remarks:''})
        setFiles([])
      } else {
        loadData()
        setForm({returnId:'',returnReference:'',inspector:'Quality Inspector',inspectionDate:today(),decision:'Approve',productCondition:'Good',finalAction:'Return To Stock',remarks:''})
        setFiles([])
      }
    } catch (err) {
      console.error(err)
      saveLocalInspection()
      loadData()
      setForm({returnId:'',returnReference:'',inspector:'Quality Inspector',inspectionDate:today(),decision:'Approve',productCondition:'Good',finalAction:'Return To Stock',remarks:''})
      setFiles([])
    } finally {
      setIsSubmitting(false)
    }
  }

  const cols=[
    {key:'returnReference',label:'Return Reference'},
    {key:'inspector',label:'Inspector'},
    {key:'inspectionDate',label:'Date',render:r=>r.inspectionDate ? r.inspectionDate.split('T')[0] : ''},
    {key:'decision',label:'Decision',render:r=><Status>{r.decision}</Status>},
    {key:'productCondition',label:'Condition'},
    {key:'finalAction',label:'Action'},
    {key:'remarks',label:'Remarks'}
  ]

  return <div className="redm-screen">
    <Header title="Inspection Screen" subtitle="Inspection is required before processing a return." metrics={[{label:'Inspections',value:rows.length},{label:'Partial Approved',value:rows.filter(r=>r.decision==='Partial Approve').length,tone:'orange'}]}/>
    {isLoading ? (
      <div className="redm-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>Loading inspections...</div>
    ) : (
      <>
        <section className="redm-grid redm-grid--2">
          <form className="redm-card redm-inspection-form" onSubmit={submit}><div className="redm-title"><h2>Inspection Form</h2></div><div className="redm-form-grid redm-inspection-grid">
            <Field label="Return Reference"><select value={form.returnId} onChange={e=>onReturnChange(e.target.value)} disabled={isSubmitting}><option value="">Select Return</option>{returns.map((r, idx)=><option key={r.returnId || r.id || idx} value={r.returnId || r.id}>{r.returnNumber || r.returnId || r.id} - {r.customer}</option>)}</select></Field>
            <Field label="Inspector"><input value={form.inspector} onChange={e=>set('inspector',e.target.value)} disabled={isSubmitting}/></Field>
            <Field label="Inspection Date"><input type="date" value={form.inspectionDate} onChange={e=>set('inspectionDate',e.target.value)} disabled={isSubmitting}/></Field>
            <Field label="Decision"><select value={form.decision} onChange={e=>set('decision',e.target.value)} disabled={isSubmitting}>{decisions.map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Product Condition"><select value={form.productCondition} onChange={e=>set('productCondition',e.target.value)} disabled={isSubmitting}>{productConditions.map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Final Action"><select value={form.finalAction} onChange={e=>set('finalAction',e.target.value)} disabled={isSubmitting}>{finalActions.map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Remarks" full><textarea value={form.remarks} onChange={e=>set('remarks',e.target.value)} placeholder="Inspection remarks" disabled={isSubmitting}/></Field>
          </div>
          <label 
            className="redm-inspect-upload"
            style={files.length > 0 ? { borderColor: 'var(--primary)', color: 'var(--primary)' } : undefined}
          >
            <FileImage size={18}/>
            <span>{files.length > 0 ? `Upload Photos (${files.length} selected)` : 'Upload Photos'}</span>
            <input 
              type="file" 
              multiple 
              disabled={isSubmitting} 
              onChange={handleFileChange}
            />
          </label>
          <div className="redm-btnrow"><button className="redm-btn redm-btn--primary" disabled={isSubmitting}><Save size={15}/>{isSubmitting ? 'Saving...' : 'Save Inspection'}</button></div></form>
          <article className="redm-card redm-inspection-note"><ClipboardCheck size={24}/><h2>Inspection is mandatory</h2><p>The decision controls whether the return is approved, rejected, partially approved, sent to damage stock, repair stock, scrap stock, vendor return, or warranty claim.</p></article>
        </section>
        <DataTable columns={cols} rows={rows}/>
      </>
    )}
  </div>
}
