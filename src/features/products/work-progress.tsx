import {useRef,useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {ChevronDown,LoaderCircle} from 'lucide-react'
import {toast} from 'sonner'
import {useRefresh,useWorkspace} from '../../app/workspace'
import {Badge,Field} from '../../components/ui'
import {design,labels,upload,type Product} from '../../lib/domain'
import {client,errorText,save} from '../../services/database'

export const workStatuses=['design_status','title_status','upload_status'] as const
type WorkStatus=(typeof workStatuses)[number]
export function useWorkProgressFeatures(){
 const query=useQuery({queryKey:['work-progress-features'],queryFn:async()=>{
  const {data,error}=await client().rpc('qc_work_progress_features')
  if(error?.code==='PGRST202')return false
  if(error)throw error
  return data===true
 }})
 return query.data===true
}
function useImageWorkFeatureQuery(){
 return useQuery({queryKey:['image-work-features'],queryFn:async()=>{
  const {data,error}=await client().rpc('qc_image_work_features')
  if(error?.code==='PGRST202')return false
  if(error)throw error
  return data===true
 }})
}
export function useImageWorkFeatures(){
 return useImageWorkFeatureQuery().data===true
}
export function availableStatuses(field:WorkStatus,extended:boolean,current?:string){
 return (field==='upload_status'?upload:design).filter(status=>status!=='quantity_mismatch'||extended||current===status)
}
function useSaveProgress(product:Product){
 const {company}=useWorkspace()
 const refresh=useRefresh()
 const locked=useRef(false)
 const [busy,setBusy]=useState(false)
 async function update(changes:Record<string,string|null>){
  if(locked.current)return false
  locked.current=true
  setBusy(true)
  try{
   await save('products',company.id,changes,product.id)
   await refresh()
   toast.success('Progress pekerjaan tersimpan.')
   return true
  }catch(error){
   toast.error('Progress gagal disimpan. '+errorText(error))
   return false
  }finally{
   locked.current=false
   setBusy(false)
  }
 }
 return {busy,update}
}
export function StatusControl({product,field,label}:{product:Product;field:WorkStatus;label:string}){
 const {role}=useWorkspace()
 const extended=useWorkProgressFeatures()
 const {busy,update}=useSaveProgress(product)
 const value=product[field]
 if(role!=='admin')return <Badge value={value}/>
 return <span className="inline-status" aria-busy={busy}>
  <Badge value={value}/>{busy?<LoaderCircle size={13} className="spin" aria-hidden="true"/>:<ChevronDown size={13} aria-hidden="true"/>}
  <select aria-label={label+' · '+product.name} value={value} disabled={busy} onChange={event=>void update({[field]:event.target.value})}>
   {availableStatuses(field,extended,value).map(status=><option key={status} value={status}>{labels[status]}</option>)}
  </select>
 </span>
}
function DesignNote({product}:{product:Product}){
 const {role}=useWorkspace()
 const enabled=useImageWorkFeatures()
 const {busy,update}=useSaveProgress(product)
 const [notes,setNotes]=useState(product.design_notes??'')
 if(role!=='admin'||!enabled)return <div><small>Catatan Kendala Gambar</small><p className="preserve">{product.design_notes||'Belum ada catatan.'}</p></div>
 return <>
 <Field label="Catatan Kendala Gambar"><textarea rows={3} value={notes} onChange={event=>setNotes(event.target.value)} disabled={busy}/></Field>
 <div className="actions"><button type="button" disabled={busy||notes===(product.design_notes??'')} onClick={()=>void update({design_notes:notes.trim()||null})}>{busy?'Menyimpan…':'Simpan catatan gambar'}</button></div>
 </>
}
export function ArchiveProgress({product,image}:{product:Product;image:boolean}){
 const {role}=useWorkspace()
 const features=useImageWorkFeatureQuery()
 return <section className="work-progress" aria-label="Progress Pekerjaan">
  <h3>Progress Pekerjaan</h3>
  {image&&role==='admin'&&!features.isPending&&features.data!==true&&<p className="notice" role="status">{features.isError?'Fitur reset gambar belum dapat diperiksa. Coba muat ulang setelah koneksi Supabase tersedia.':'Aktifkan migrasi 010 di Supabase untuk mereset pekerjaan gambar dan menyimpan catatan khusus gambar.'}</p>}
  <div><small>{image?'Status Desain':'Status Upload Produk'}</small><div><StatusControl product={product} field={image?'design_status':'upload_status'} label={image?'Status Desain':'Status Upload Produk'}/></div></div>
  {image&&<DesignNote key={product.id+'-'+(product.design_notes??'')} product={product}/>}
 </section>
}

