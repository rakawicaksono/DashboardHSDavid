import {useEffect,useMemo,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {Download,Plus,Search,Upload} from 'lucide-react'
import type {ColumnDef} from '@tanstack/react-table'
import {toast} from 'sonner'
import {z} from 'zod'
import {useCatalog,useDataManagement,useRefresh,useWorkspace} from '../../app/workspace'
import {Field,Page,QueryState,csv,Out,Modal} from '../../components/ui'
import {Editor,usePreference} from '../../components/forms'
import {Table} from '../../components/table'
import {ProductGroups} from '../../components/product-groups'
import {upload,labels,productInput,type Product,type Category} from '../../lib/domain'
import {client,errorText,save} from '../../services/database'
import {ArchiveProduct} from './archive-product'
import {availableStatuses,StatusControl,useWorkProgressFeatures,workStatuses} from './work-progress'
export function Options({values}:{values:readonly string[]}){return <>{values.map(value=><option key={value} value={value}>{labels[value]??value}</option>)}</>}
export function CategoriesSelect({rows}:{rows:Category[]}){return <>{rows.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</>}
export function ProductEditor({product,close}:{product?:Product;close:()=>void}){
 const {company}=useWorkspace()
 const {categories,subcategories}=useCatalog()
 const [category,setCategory]=useState(product?.category_id??'')
 const [subcategory,setSubcategory]=useState(product?.subcategory_id??'')
 const extended=useWorkProgressFeatures()
 const lockedCode=company.code==='PMP'&&product?.product_code
 return <Editor title={product?'Edit produk':'Tambah produk'} close={close} submit={async values=>{
  const input=productInput.parse({...values,product_code:lockedCode||values.product_code})
  if(lockedCode){
   const editable:Partial<typeof input>={...input}
   delete editable.product_code
   await save('products',company.id,editable,product?.id)
  }else await save('products',company.id,input,product?.id)
 }}>
 <Field label="Kode produk"><input name="product_code" required readOnly={!!lockedCode} defaultValue={product?.product_code}/></Field>
 <Field label="Jenis produk"><input name="name" required defaultValue={product?.name}/></Field>
 <div className="form-grid"><Field label="Kategori"><select required name="category_id" value={category} onChange={e=>{setCategory(e.target.value);setSubcategory('')}}><option value="">Pilih kategori</option><CategoriesSelect rows={categories.data??[]}/></select></Field>
 <Field label="Subkategori"><select name="subcategory_id" value={subcategory} onChange={e=>setSubcategory(e.target.value)}><option value="">Tanpa subkategori</option><CategoriesSelect rows={(subcategories.data??[]).filter(row=>row.category_id===category)}/></select></Field></div>
 <div className="form-grid">{statusColumns.map((field,index)=><Field key={field} label={headers[index]}><select name={field} defaultValue={product?.[field]??'not_started'}><Options values={availableStatuses(field,extended,product?.[field])}/></select></Field>)}</div>
 <Field label="Link sumber"><input type="url" name="source_url" defaultValue={product?.source_url??''}/></Field>
 <Field label="Catatan / revisi"><textarea name="notes" rows={4} defaultValue={product?.notes??''}/></Field>
 </Editor>
}
const statusColumns=workStatuses
const headers=['Status Desain','Status Edit Judul','Status Upload']
export function Products(){
 const {company,role}=useWorkspace()
 const admin=role==='admin'
 const {products,categories,subcategories,category,subcategory}=useCatalog('all')
 const {manage}=useDataManagement()
 const [showArchived,setShowArchived]=useState(false)
 const [params,setParams]=useSearchParams()
 const [term,setTerm]=usePreference('products-search'),[debounced,setDebounced]=useState(term)
 const [cat,setCat]=usePreference('products-category'),[sub,setSub]=usePreference('products-subcategory'),[status,setStatus]=usePreference('products-status')
 const categoryId=params.get('category')??cat,subcategoryId=params.get('subcategory')??sub
 const [editing,edit]=useState<Product|true|null>(null),[bulk,openBulk]=useState(false),[importing,openImport]=useState(false)
 const [selected,select]=useState<string[]>([])
 const [view,setView]=usePreference('products-view')
 const [detailId,setDetail]=useState<string|null>(null)
 const [tableVersion,resetTable]=useState(0)
 const [managingTaxonomy,manageTaxonomy]=useState(false)
 const detail=products.data?.find(product=>product.id===detailId)
 useEffect(()=>{const timer=setTimeout(()=>setDebounced(term),250);return ()=>clearTimeout(timer)},[term])
 const filtered=useMemo(()=>(products.data??[]).filter(p=>Boolean(p.archived_at)===(manage&&showArchived)&&(!categoryId||p.category_id===categoryId)&&(!subcategoryId||(subcategoryId==='none'?p.subcategory_id===null:p.subcategory_id===subcategoryId))&&(!status||statusColumns.some(field=>p[field]===status))&&[p.name,p.product_code].some(value=>value?.toLowerCase().includes(debounced.trim().toLowerCase()))),[products.data,manage,showArchived,categoryId,subcategoryId,status,debounced])
 const chosen=filtered.filter(p=>selected.includes(p.id))
 const columns:ColumnDef<Product>[]=[
  ...(admin?[{id:'selection',header:()=> <input type="checkbox" aria-label="Pilih semua hasil" checked={filtered.length>0&&chosen.length===filtered.length} onChange={event=>select(event.target.checked?filtered.map(p=>p.id):[])}/>,cell:({row}:{row:{original:Product}})=><input type="checkbox" aria-label={'Pilih '+row.original.product_code} checked={selected.includes(row.original.id)} onChange={event=>select(old=>event.target.checked?[...old,row.original.id]:old.filter(id=>id!==row.original.id))}/>,enableSorting:false,enableHiding:false}]:[]),
  {accessorKey:'product_code',header:'Kode',cell:info=><span className="code">{String(info.getValue()??'—')}</span>},
  {accessorKey:'name',header:'Jenis produk',cell:info=><button className="product-name-button" onClick={()=>setDetail(info.row.original.id)}>{String(info.getValue())}</button>},
  {id:'category',header:'Kategori',accessorFn:row=>category(row.category_id)},
  {id:'subcategory',header:'Subkategori',accessorFn:row=>subcategory(row.subcategory_id)},
  ...statusColumns.map((key,index):ColumnDef<Product>=>({accessorKey:key,header:headers[index],cell:info=><StatusControl product={info.row.original} field={key} label={headers[index]}/>})),
  {id:'actions',header:'Aksi',enableSorting:false,cell:({row})=>admin?<div className="actions"><button onClick={()=>edit(row.original)}>Edit</button>{manage&&<ArchiveProduct product={row.original}/>}</div>:<button onClick={()=>setDetail(row.original.id)}>Detail</button>}
 ]
 function exportProducts(){csv(company.code+'-produk',[['product_code','name','category_id','subcategory_id','design_status','title_status','upload_status','source_url','notes'],...filtered.map(p=>[p.product_code,p.name,p.category_id,p.subcategory_id,p.design_status,p.title_status,p.upload_status,p.source_url,p.notes])])}
 return <Page title="Master Produk" description="Katalog produk dan status pekerjaan di workspace aktif." actions={<><button onClick={exportProducts} disabled={!filtered.length}><Download size={16}/> CSV</button>{admin&&<><button onClick={()=>manageTaxonomy(true)}>Kelola kategori</button><button onClick={()=>openImport(true)}><Upload size={16}/> Impor</button><button className="primary" onClick={()=>edit(true)}><Plus size={16}/> Tambah produk</button></>}</>}>
 <div className="filters"><label className="search-field"><Search size={16}/><input aria-label="Cari produk" placeholder="Cari nama atau kode produk" value={term} onChange={e=>setTerm(e.target.value)}/></label>
 <select aria-label="Kategori" value={categoryId} onChange={e=>{setParams({});setCat(e.target.value);setSub('')}}><option value="">Semua kategori</option><CategoriesSelect rows={categories.data??[]}/></select>
 <select aria-label="Subkategori" value={subcategoryId} onChange={e=>{setParams({});setCat(categoryId);setSub(e.target.value)}}><option value="">Semua subkategori</option><option value="none">Tanpa Subkategori</option><CategoriesSelect rows={(subcategories.data??[]).filter(row=>!categoryId||row.category_id===categoryId)}/></select>
 <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Semua status</option><Options values={upload}/></select>
 <button onClick={()=>{setParams({});setTerm('');setDebounced('');setCat('');setSub('');setStatus('');select([]);resetTable(n=>n+1)}}>Reset</button>{admin&&chosen.length>0&&<button onClick={()=>openBulk(true)}>Ubah status ({chosen.length})</button>}</div>
 <div className="tabs"><button aria-pressed={view!=='table'} onClick={()=>setView('grouped')}>Grouped View</button><button aria-pressed={view==='table'} onClick={()=>setView('table')}>Table View</button>{manage&&<button aria-pressed={showArchived} onClick={()=>{setShowArchived(!showArchived);select([])}}>Produk arsip</button>}</div>
 <QueryState queries={[products,categories,subcategories]}>{view==='table'?<Table key={tableVersion} data={filtered} columns={columns} caption="Master Produk" visibility preservePage rowId={row=>row.id}/>:<ProductGroups key={debounced} rows={filtered} canonical={products.data??[]} category={category} subcategory={subcategory} searching={!!debounced.trim()} render={product=><>
  <div className="product-identity">{admin&&<input type="checkbox" aria-label={'Pilih '+product.product_code} checked={selected.includes(product.id)} onChange={event=>select(old=>event.target.checked?[...old,product.id]:old.filter(id=>id!==product.id))}/>}<div><small className="code">{product.product_code}</small><button className="product-name-button" onClick={()=>setDetail(product.id)}>{product.name}</button></div></div>
  <div className="product-status">{statusColumns.map((field,index)=><div key={field}><small>{headers[index]}</small><StatusControl product={product} field={field} label={headers[index]}/></div>)}</div>
  {admin&&<div className="actions"><button onClick={()=>edit(product)}>Edit cepat</button>{manage&&<ArchiveProduct product={product}/>}</div>}
 </>}/>}</QueryState>
 {detail&&<Modal title={detail.name} close={()=>setDetail(null)} drawer><p>{detail.product_code} · {category(detail.category_id)} / {subcategory(detail.subcategory_id)}</p><ProductSummary product={detail}/>{detail.notes&&<p className="preserve">{detail.notes}</p>}<div className="actions"><Link className="button" to={'/products/'+detail.id}>Detail lengkap</Link>{admin&&<button onClick={()=>{setDetail(null);edit(detail)}}>Edit cepat</button>}</div></Modal>}
 {editing&&<ProductEditor product={editing===true?undefined:editing} close={()=>edit(null)}/>}
 {admin&&managingTaxonomy&&<TaxonomyManager close={()=>manageTaxonomy(false)}/>}
 {bulk&&<Bulk ids={chosen.map(row=>row.id)} close={()=>openBulk(false)} complete={()=>select([])}/>}
 {importing&&<ImportProducts close={()=>openImport(false)} products={products.data??[]} categories={categories.data??[]} subcategories={subcategories.data??[]}/>}
 </Page>
}
function TaxonomyManager({close}:{close:()=>void}){
 const {company}=useWorkspace()
 const {categories,subcategories}=useCatalog()
 const [categoryId,selectCategory]=useState('')
 const [editing,edit]=useState<{row?:Category;parent?:string}|null>(null)
 const category=categories.data?.find(row=>row.id===categoryId)??categories.data?.[0]
 const children=subcategories.data?.filter(row=>row.category_id===category?.id)??[]
 return <>
  <Modal title="Kelola kategori dan subkategori" close={close} drawer>
   <QueryState queries={[categories,subcategories]}>
    <div className="actions"><button onClick={()=>edit({})}><Plus size={16}/> Tambah kategori</button></div>
    {category&&<>
     <Field label="Kategori"><select value={category.id} onChange={event=>selectCategory(event.target.value)}><CategoriesSelect rows={categories.data??[]}/></select></Field>
     <div className="actions"><button onClick={()=>edit({row:category})}>Edit nama kategori</button><button onClick={()=>edit({parent:category.id})}><Plus size={16}/> Tambah subkategori</button></div>
     <h3>Subkategori</h3>
     {children.length===0?<p>Belum ada subkategori.</p>:<div className="list">{children.map(row=><div className="split" key={row.id}><span>{row.name}</span><button aria-label={'Edit '+row.name} onClick={()=>edit({row,parent:category.id})}>Edit</button></div>)}</div>}
    </>}
   </QueryState>
  </Modal>
  {editing&&<Editor title={(editing.row?'Edit ':'Tambah ')+(editing.parent?'subkategori':'kategori')} close={()=>edit(null)} submit={async values=>{
   const name=z.string().trim().min(1).parse(values.name)
   await save(editing.parent?'subcategories':'categories',company.id,editing.parent?{name,category_id:editing.parent}:{name},editing.row?.id)
  }}><Field label="Nama"><input name="name" required defaultValue={editing.row?.name}/></Field></Editor>}
 </>
}
function Bulk({ids,close,complete}:{ids:string[];close:()=>void;complete:()=>void}){
 const {company}=useWorkspace()
 const extended=useWorkProgressFeatures()
 const [field,setField]=useState<(typeof statusColumns)[number]>('design_status')
 return <Editor title={'Ubah status '+ids.length+' produk'} close={close} submit={async values=>{
  if(!confirm('Terapkan status ke seluruh produk yang dipilih?'))throw new Error('Perubahan dibatalkan.')
  if(ids.length>100)throw new Error('Pilih maksimal 100 produk per perubahan.')
  const {data,error}=await client().from('products').update({[field]:values.status}).eq('company_id',company.id).in('id',ids).select('id')
  if(error)throw error
  if(data.length!==ids.length)throw new Error('Sebagian produk tidak dapat diubah. Muat ulang data untuk melihat hasil.')
  complete()
 }}><Field label="Tahap"><select value={field} onChange={event=>setField(event.target.value as typeof field)}>{statusColumns.map((key,index)=><option key={key} value={key}>{headers[index]}</option>)}</select></Field><Field label="Status"><select key={field} name="status"><Options values={availableStatuses(field,extended)}/></select></Field></Editor>
}
function ImportProducts({close,products,categories,subcategories}:{close:()=>void;products:Product[];categories:Category[];subcategories:Category[]}){
 const {company}=useWorkspace()
 const refresh=useRefresh()
 const [preview,setPreview]=useState<ReturnType<typeof productInput.parse>[]>([]),[busy,setBusy]=useState(false)
 async function read(file:File){
  setBusy(true);setPreview([])
  try{
   if(file.size>5*1024*1024)throw new Error('Ukuran file maksimal 5 MB.')
   let data:Record<string,unknown>[]
   if(file.name.toLowerCase().endsWith('.xlsx')){
    const {readSheet}=await import('read-excel-file/browser')
    const [first,...sheet]=await readSheet(file)
    if(!first?.length)throw new Error('Sheet kosong.')
    const headers=first.map(value=>String(value??'').trim())
    data=sheet.filter(row=>row.some(value=>value!==null)).map(row=>Object.fromEntries(headers.map((key,i)=>[key,String(row[i]??'')])))
   }else{
    const {default:Papa}=await import('papaparse')
    const parsed=Papa.parse<Record<string,unknown>>(await file.text(),{header:true,skipEmptyLines:'greedy',transformHeader:key=>key.trim()})
    if(parsed.errors.length)throw new Error(parsed.errors[0].message)
    data=parsed.data
   }
   if(!data.length||data.length>1000)throw new Error('Impor 1 sampai 1.000 jenis produk per file.')
   const seen=new Set(products.map(p=>p.product_code?.toLowerCase()))
   setPreview(data.map((entry,index)=>{
    const result=productInput.safeParse({design_status:'not_started',title_status:'not_started',upload_status:'not_started',...entry,subcategory_id:entry.subcategory_id??'',source_url:entry.source_url??'',notes:entry.notes??''})
    if(!result.success)throw new Error('Baris '+(index+2)+': '+result.error.issues.map(issue=>issue.path.join('.')).join(', '))
    const row=result.data,key=row.product_code.toLowerCase()
    if(seen.has(key)||!categories.some(c=>c.id===row.category_id)||row.subcategory_id&&!subcategories.some(s=>s.id===row.subcategory_id&&s.category_id===row.category_id))throw new Error('Baris '+(index+2)+': kode duplikat atau referensi workspace tidak valid.')
    seen.add(key);return row
   }))
  }catch(error){toast.error(errorText(error))}finally{setBusy(false)}
 }
 async function commit(){
  setBusy(true)
  try{
   if(!confirm('Tambahkan '+preview.length+' produk baru?'))return
   const {error}=await client().from('products').insert(preview.map(row=>({...row,company_id:company.id})))
   if(error)throw error
   void refresh();toast.success('Impor berhasil.');close()
  }catch(error){toast.error(errorText(error))}finally{setBusy(false)}
 }
 return <Modal title="Impor produk baru" close={()=>{if(!busy)close()}}><p>Gunakan CSV ekspor sebagai referensi kolom. Kode produk, nama, dan UUID kategori diperlukan. Gunakan CSV atau XLSX.</p><input type="file" disabled={busy} aria-label="File produk" accept=".csv,.xlsx" onChange={event=>{const file=event.target.files?.[0];if(file)void read(file)}}/><p>{preview.length} produk lolos validasi.</p><button className="primary" disabled={busy||!preview.length} onClick={commit}>Impor produk</button></Modal>
}
export function ProductSummary({product}:{product:Product}){return <><div className="status-row">{statusColumns.map((field,index)=><div key={field}><small>{headers[index]}</small><StatusControl product={product} field={field} label={headers[index]}/></div>)}</div><Out url={product.source_url} label="Buka sumber produk"/></>}

