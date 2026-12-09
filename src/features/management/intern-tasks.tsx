import {useMemo,useState} from 'react'
import {Search} from 'lucide-react'
import type {ColumnDef} from '@tanstack/react-table'
import {z} from 'zod'
import {useCatalog,useWorkspace} from '../../app/workspace'
import {Editor,usePreference} from '../../components/forms'
import {Badge,Field,Page,QueryState} from '../../components/ui'
import {Table} from '../../components/table'
import {labels,type Product} from '../../lib/domain'
import {save} from '../../services/database'

const assignmentInput=z.object({
 design_pic_name:z.string().trim().max(120).transform(value=>value||null),
 design_deadline:z.union([z.literal(''),z.iso.date()]).transform(value=>value||null),
 title_pic_name:z.string().trim().max(120).transform(value=>value||null),
 title_deadline:z.union([z.literal(''),z.iso.date()]).transform(value=>value||null),
 upload_pic_name:z.string().trim().max(120).transform(value=>value||null),
 upload_deadline:z.union([z.literal(''),z.iso.date()]).transform(value=>value||null)
})

const dateLabel=(value?:string|null)=>value?new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z')):'Belum diatur'

export function InternTaskManager(){
 const {company}=useWorkspace()
 const {products}=useCatalog('active')
 const [term,setTerm]=usePreference('intern-tasks-search')
 const [editing,setEditing]=useState<Product|null>(null)
 const query=term.trim().toLowerCase()
 const filtered=useMemo(()=>(products.data??[]).filter(product=>[
  product.name,product.product_code,product.design_pic_name,product.title_pic_name,product.upload_pic_name
 ].some(value=>value?.toLowerCase().includes(query))),[products.data,query])
 const stageColumn=(title:string,pic:'design_pic_name'|'title_pic_name'|'upload_pic_name',status:'design_status'|'title_status'|'upload_status',deadline:'design_deadline'|'title_deadline'|'upload_deadline'):ColumnDef<Product>=>({
  id:title,header:title,enableSorting:false,cell:({row})=><div className="intern-task-admin-stage"><Badge value={row.original[status]}/><small>{row.original[pic]||'PIC belum diatur'} · Tenggat {dateLabel(row.original[deadline])}</small></div>
 })
 const columns:ColumnDef<Product>[]=[
  {accessorKey:'product_code',header:'Kode',cell:({row})=><span className="code">{row.original.product_code}</span>},
  {accessorKey:'name',header:'Nama pekerjaan'},
  stageColumn('Desain','design_pic_name','design_status','design_deadline'),
  stageColumn('Edit judul','title_pic_name','title_status','title_deadline'),
  stageColumn('Upload','upload_pic_name','upload_status','upload_deadline'),
  {id:'actions',header:'Aksi',enableSorting:false,cell:({row})=><button onClick={()=>setEditing(row.original)}>Atur tugas</button>}
 ]
 return <Page title="Tugas PKL" description="Atur nama panggilan dan tenggat per tahap untuk dashboard publik.">
  {company.code!=='PMP'?<p className="notice" role="status">Dashboard PKL publik mengambil tugas dari workspace PMP. Pilih PMP di pemilih workspace untuk mengelola tugas yang terlihat publik.</p>:<>
   <div className="filters"><label className="search-field"><Search size={16}/><input aria-label="Cari pekerjaan atau PIC" placeholder="Cari nama pekerjaan, kode, atau PIC" value={term} onChange={event=>setTerm(event.target.value)}/></label></div>
   <QueryState queries={[products]}><Table data={filtered} columns={columns} caption="Tugas PKL" preservePage rowId={row=>row.id}/></QueryState>
   {editing&&<Editor title={'Atur tugas · '+editing.name} close={()=>setEditing(null)} submit={async values=>{
    const changes=assignmentInput.parse(values)
    await save('products',company.id,changes,editing.id)
   }}>
    <p>Isi nama panggilan PKL untuk tahap yang ingin ditampilkan di dashboard. Kolom kosong tidak ditampilkan.</p>
    <div className="intern-task-form-stage"><h3>Desain</h3><div className="form-grid"><Field label="Nama panggilan PKL"><input name="design_pic_name" maxLength={120} defaultValue={editing.design_pic_name??''}/></Field><Field label="Tenggat"><input name="design_deadline" type="date" defaultValue={editing.design_deadline??''}/></Field></div><small>Status saat ini: {labels[editing.design_status]}</small></div>
    <div className="intern-task-form-stage"><h3>Edit judul</h3><div className="form-grid"><Field label="Nama panggilan PKL"><input name="title_pic_name" maxLength={120} defaultValue={editing.title_pic_name??''}/></Field><Field label="Tenggat"><input name="title_deadline" type="date" defaultValue={editing.title_deadline??''}/></Field></div><small>Status saat ini: {labels[editing.title_status]}</small></div>
    <div className="intern-task-form-stage"><h3>Upload</h3><div className="form-grid"><Field label="Nama panggilan PKL"><input name="upload_pic_name" maxLength={120} defaultValue={editing.upload_pic_name??''}/></Field><Field label="Tenggat"><input name="upload_deadline" type="date" defaultValue={editing.upload_deadline??''}/></Field></div><small>Status saat ini: {labels[editing.upload_status]}</small></div>
   </Editor>}
  </>}
 </Page>
}
