import {useEffect,useState} from 'react'
import {useLocation} from 'react-router-dom'
import {useQuery} from '@tanstack/react-query'
import {z} from 'zod'
import {Copy,Image,Plus} from 'lucide-react'
import {toast} from 'sonner'
import {useCatalog,useDataManagement,useRows,useWorkspace} from '../../app/workspace'
import {Badge,csv,Empty,Field,Modal,Out,Page,QueryState} from '../../components/ui'
import {Editor,usePreference} from '../../components/forms'
import {ProductGroups} from '../../components/product-groups'
import {RemoveAction} from '../../components/remove-action'
import {compareAssetLabels,groupRecords,partNumber} from '../../services/catalog'
import {dateText,doneQuantity,http,optionalUrl,periodMatch,safeLink,upload,type ImageAsset,type Product,type UploadRecord} from '../../lib/domain'
import {clearWorkNote,client,deleteRecord,removeImageWork,save} from '../../services/database'
import {CategoriesSelect,Options} from '../products/products'
import {ArchiveProgress,availableStatuses,StatusControl,useImageWorkFeatures,useWorkProgressFeatures} from '../products/work-progress'
const imageResetImpact='Seluruh link gambar, status desain, dan catatan kendala gambar produk ini akan dikosongkan. Master produk dan riwayat upload tetap tersimpan.'
const assetTypes=['source','canva','final','folder'] as const
const imageInput=z.object({product_id:z.uuid(),asset_type:z.enum(assetTypes),label:z.string().trim().min(1),url:http})
const batchInput=z.object({product_id:z.uuid(),platform:z.literal('INAPROC'),status:z.enum(upload),quantity:z.string().min(1).transform(Number).pipe(z.number().int().min(0).max(2147483647)),csv_url:optionalUrl,proof_url:optionalUrl,uploaded_at:z.string().transform(value=>value?new Date(value+'T00:00:00+07:00').toISOString():null),notes:z.string()})
function CopyLink({value,label='Salin link'}:{value:string;label?:string}){
 return <button title={label} aria-label={label} onClick={()=>navigator.clipboard.writeText(value).then(()=>toast.success('Disalin ke clipboard.'),()=>toast.error('Clipboard tidak dapat diakses.'))}><Copy size={15}/></button>
}
export {CopyLink}
function Preview({item}:{item:ImageAsset}){
 const [failure,setFailure]=useState(false)
 const url=safeLink(item.url)
 const direct=url&&/\.(png|jpe?g|webp|gif|avif)$/i.test(new URL(url).pathname)
 return <div className="asset-preview">{direct&&!failure?<img alt={item.label} src={url} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailure(true)}/>:<Image size={26}/>}</div>
}
export function Archives({kind,productId}:{kind:'images'|'uploads';productId?:string}){
 const {company,role,userId}=useWorkspace()
 const image=kind==='images'
 const imageWorkEnabled=useImageWorkFeatures()
 const {products,categories,subcategories,category,subcategory}=useCatalog(productId?'all':'active')
 const {ready,manage,deleteOwnImages}=useDataManagement()
 const data=useRows<ImageAsset|UploadRecord>(image?'image_assets':'upload_records')
 const [term,setTerm]=usePreference(kind+'-search'),[cat,setCat]=usePreference(kind+'-category'),[sub,setSub]=usePreference(kind+'-subcategory'),[status,setStatus]=usePreference(kind+'-status')
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[gallery,setGallery]=useState(false)
 const [active,setActive]=useState<string|null>(null)
 const [editing,setEditing]=useState<{product?:Product;record?:ImageAsset|UploadRecord;part?:number}|null>(null)
 const [history,setHistory]=useState<ImageAsset|null>(null)
 const {hash}=useLocation()
 const [focused,setFocused]=useState('')
 useEffect(()=>{setFocused(hash.slice(1))},[hash])
 const catalog=products.data??[]
 const byProduct=groupRecords(data.data??[])
 const canWrite=(p:Product)=>role==='admin'||role==='staff'&&p.assigned_to===userId
 const eligible=catalog.filter(canWrite)
 const canEdit=(p:Product,item:ImageAsset|UploadRecord)=>canWrite(p)&&(role==='admin'||item.created_by===userId)
 const selectRecords=(product:Product)=>{
  const records=byProduct.get(product.id)??[]
  return records.filter(row=>!focused||!productId||row.id===focused)
 }
 const matches=(...values:(string|null|undefined)[])=>values.some(value=>value?.toLowerCase().includes(term.trim().toLowerCase()))
 const filtered=catalog.filter(p=>{
  if(productId)return p.id===productId
  const records=byProduct.get(p.id)??[]
  return (!cat||p.category_id===cat)&&(!sub||(sub==='none'?p.subcategory_id===null:p.subcategory_id===sub))
   &&(!status||(image?records.some(row=>'asset_type'in row&&row.asset_type===status):p.upload_status===status))
   &&(!from&&!to||image||records.some(row=>'uploaded_at'in row&&periodMatch(row.uploaded_at,from,to)))
   &&(matches(p.name,p.product_code)||records.some(row=>'label'in row?matches(row.label,row.asset_type):matches(row.platform,row.notes)))
 })
 const scopedBatches=(p:Product)=>selectRecords(p).filter((row):row is UploadRecord=>'quantity'in row)
  .filter(row=>productId||periodMatch(row.uploaded_at,from,to))
 const latest=(records:UploadRecord[])=>[...records].sort((a,b)=>(b.uploaded_at??b.created_at).localeCompare(a.uploaded_at??a.created_at)||a.id.localeCompare(b.id))
 const total=filtered.reduce((sum,p)=>sum+doneQuantity(scopedBatches(p)),0)
 const uploadTitle=company.code==='PMP'?'Upload PMP':'Upload'
 function report(){
  const rows=filtered.flatMap(p=>{
   const records=latest(scopedBatches(p))
   const prefix=[p.product_code,p.name,category(p.category_id),subcategory(p.subcategory_id),p.upload_status,doneQuantity(records)]
   return records.length?records.map(row=>[...prefix,row.platform,row.status,row.quantity,row.uploaded_at,row.csv_url,row.proof_url,row.notes]):[[...prefix]]
  })
  csv(company.code+'-upload',[['Kode','Produk','Kategori','Subkategori','Status Produk','Total Produk','Platform','Status Batch','Jumlah Batch','Tanggal','CSV','Bukti','Catatan'],...rows])
 }
 function renderDetails(p:Product){
  const records=selectRecords(p)
  const assets=records.filter((row):row is ImageAsset=>'asset_type'in row).sort((a,b)=>compareAssetLabels(a.label,b.label))
  const batches=latest(scopedBatches(p))
  const occupied=new Set(assets.map(row=>partNumber(row.label)))
  let nextPart=1
  while(occupied.has(nextPart))nextPart++
  const lastLink=(byProduct.get(p.id)?.length??0)===1
  function assetRow(item:ImageAsset){
   return <div key={item.id} className="archive-record">{gallery&&<Preview item={item}/>}<div><strong>{item.label}</strong><small>{item.asset_type} · Rev. {item.revision}</small></div><div className="actions"><Out url={item.url} label={item.asset_type==='canva'?'Buka Canva':'Buka link'}/>{safeLink(item.url)&&<CopyLink value={item.url}/>}<button onClick={()=>setHistory(item)}>Revisi</button>{canEdit(p,item)&&<button onClick={()=>setEditing({product:p,record:item})}>Edit</button>}{imageWorkEnabled&&(manage||deleteOwnImages&&canEdit(p,item))&&<RemoveAction label="Hapus Link" mode={lastLink?'reset-image':'delete'} name={item.label} impact={lastLink?'Ini link terakhir. '+imageResetImpact:'Referensi dan riwayat revisi link ini akan dihapus. Progres gambar, file asli, produk, dan riwayat upload tetap tersimpan.'} run={()=>removeImageWork(company.id,p.id,item.id,lastLink)}/>} </div></div>
  }
  const displaySlots=['Link Desain Canva','Link Part 1','Link Part 2','Link Part 3','Link Part 4','Link Part 5','Link Gambar Final']
  const slotIndex=(asset:ImageAsset)=>{
   const number=partNumber(asset.label)
   if(Number.isFinite(number))return number
   if(asset.asset_type==='canva')return 0
   return asset.asset_type==='final'?6:-1
  }
  return <div className="archive-detail">
   <div className="split"><div><small>{category(p.category_id)} / {subcategory(p.subcategory_id)}</small></div></div>
   <ArchiveProgress product={p} image={image}/>
   {image&&manage&&imageWorkEnabled&&<div className="actions"><RemoveAction mode="reset-image" name={p.name} impact={imageResetImpact} run={()=>removeImageWork(company.id,p.id,null,true)}/></div>}
   {!image&&p.notes&&<p className="notice preserve">Catatan kendala · {p.notes}</p>}
   <div className="actions">{canWrite(p)&&<><button className="primary" onClick={()=>setEditing({product:p})}><Plus size={15}/>{image?'Tambah link':'Tambah batch'}</button>{image&&<button onClick={()=>setEditing({product:p,part:nextPart})}><Plus size={15}/>Tambah Part {nextPart}</button>}</>}{image&&assets.length>0&&<button onClick={()=>setGallery(!gallery)}>{gallery?'Sembunyikan preview':'Tampilkan preview'}</button>}{focused&&<button onClick={()=>setFocused('')}>Tampilkan semua riwayat</button>}</div>
   {image?<div className="archive-records">
    {focused?assets.map(assetRow):<>{displaySlots.slice(0,6).map((label,index)=><section key={label}><h3>{label}</h3>{assets.some(asset=>slotIndex(asset)===index)?assets.filter(asset=>slotIndex(asset)===index).map(assetRow):<small>Belum ada link</small>}</section>)}
    {assets.filter(asset=>Number.isFinite(partNumber(asset.label))&&partNumber(asset.label)>5).map(assetRow)}
    <section><h3>{displaySlots[6]}</h3>{assets.some(asset=>asset.asset_type==='final'&&!Number.isFinite(partNumber(asset.label)))?assets.filter(asset=>asset.asset_type==='final'&&!Number.isFinite(partNumber(asset.label))).map(assetRow):<small>Belum ada link</small>}</section>
    {assets.filter(asset=>slotIndex(asset)===-1).map(assetRow)}</>}
   </div>:<><div className="notice">{batches.length} batch · {doneQuantity(batches).toLocaleString('id-ID')} item berhasil diunggah</div><h3>Riwayat Upload</h3>{batches.length?<div className="archive-records">{batches.map(batch=><div key={batch.id} className="archive-record"><div><strong>{batch.platform} · {batch.quantity} item</strong><small>{dateText(batch.uploaded_at)}</small>{batch.notes&&<p className="preserve">{batch.notes}</p>}</div><div className="actions"><Badge value={batch.status}/><Out url={batch.csv_url} label="CSV"/><Out url={batch.proof_url} label="Bukti"/>{canEdit(p,batch)&&<button onClick={()=>setEditing({product:p,record:batch})}>Edit</button>}{(manage||ready&&role==='staff'&&canEdit(p,batch))&&batch.notes&&<RemoveAction label="Hapus catatan" name={'Catatan batch '+batch.platform+' · '+p.name} impact="Isi catatan akan dikosongkan. Batch dan jumlah upload tetap tersimpan." run={()=>clearWorkNote('upload_records',company.id,batch.id,batch.notes??'')}/>} {manage&&<RemoveAction name={'Batch '+batch.platform+' · '+p.name+' · '+dateText(batch.uploaded_at)} impact="Batch ini akan dihapus dari riwayat dan total upload akan dihitung kembali. File CSV dan bukti asli tetap tersimpan." run={()=>deleteRecord('upload_records',company.id,batch.id)}/>}</div></div>)}</div>:<Empty text="Belum ada riwayat upload."/>}</>}
  </div>
 }
 const activeProduct=catalog.find(p=>p.id===active)
 const content=<><QueryState queries={[products,categories,subcategories,data]}>{productId?filtered.map(p=><div className="panel" key={p.id}>{renderDetails(p)}</div>):<>
 <div className="filters"><input aria-label="Cari arsip" placeholder="Cari arsip atau produk" value={term} onChange={e=>setTerm(e.target.value)}/>
 <select aria-label="Kategori" value={cat} onChange={e=>{setCat(e.target.value);setSub('')}}><option value="">Semua kategori</option><CategoriesSelect rows={categories.data??[]}/></select>
 <select aria-label="Subkategori" value={sub} onChange={e=>setSub(e.target.value)}><option value="">Semua subkategori</option><option value="none">Tanpa Subkategori</option><CategoriesSelect rows={(subcategories.data??[]).filter(row=>!cat||row.category_id===cat)}/></select>
 <select aria-label={image?'Tipe aset':'Status upload'} value={status} onChange={e=>setStatus(e.target.value)}><option value="">Semua {image?'tipe':'status'}</option><Options values={image?assetTypes:upload}/></select>
 {!image&&<><input type="date" aria-label="Tanggal mulai" value={from} onChange={e=>setFrom(e.target.value)}/><input type="date" aria-label="Tanggal akhir" value={to} min={from} onChange={e=>setTo(e.target.value)}/><button disabled={!filtered.length} onClick={report}>Ekspor CSV</button></>}
 </div>
 {!image&&<p className="notice">{total.toLocaleString('id-ID')} item berhasil diunggah · {filtered.length} jenis produk</p>}
 <ProductGroups key={term} rows={filtered} canonical={catalog} category={category} subcategory={subcategory} searching={!!(term.trim()||cat||sub||status||from||to)} render={p=>{
  const records=byProduct.get(p.id)??[]
  const batches=image?[]:latest(scopedBatches(p))
  return <><div className="product-identity"><div><small className="code">{p.product_code}</small><button className="product-name-button" onClick={()=>setActive(p.id)}>{p.name}</button></div></div>
  <div className="product-status"><div><small>{image?'Status Desain':'Status '+uploadTitle}</small><StatusControl product={p} field={image?'design_status':'upload_status'} label={image?'Status Desain':'Status Upload Produk'}/></div><div><small>{image?'Link gambar':'Total '+uploadTitle}</small><strong>{image?records.length:doneQuantity(batches)}</strong></div></div>
  <div className="actions">{!image&&<>{batches.some(row=>safeLink(row.csv_url))&&<Out url={batches.find(row=>safeLink(row.csv_url))?.csv_url} label="CSV"/>}{batches.some(row=>safeLink(row.proof_url))&&<Out url={batches.find(row=>safeLink(row.proof_url))?.proof_url} label="Bukti"/>}</>}<button onClick={()=>setActive(p.id)}>{image?'Buka arsip':'Riwayat'}</button></div>
  {(batches.find(row=>row.notes)?.notes??p.notes)&&<p className="archive-note preserve">{batches.find(row=>row.notes)?.notes??p.notes}</p>}</>
 }}/></>}</QueryState>
 {activeProduct&&<Modal title={activeProduct.name} close={()=>setActive(null)} drawer>{renderDetails(activeProduct)}</Modal>}
 {editing&&<ArchiveEditor image={image} products={editing.product?catalog.filter(p=>p.id===editing.product?.id):eligible} record={editing.record} part={editing.part} close={()=>setEditing(null)}/>}
 {history&&<ImageHistory asset={history} close={()=>setHistory(null)}/>}</>
 return productId?content:<Page title={image?'Arsip Gambar':'Arsip Upload'} description={image?'Desain, part gambar, dan hasil final berdasarkan katalog produk.':'Status dan riwayat unggahan berdasarkan katalog produk.'} actions={eligible.length>0&&<button className="primary" onClick={()=>setEditing({})}><Plus size={16}/>{image?'Tambah link':'Tambah batch'}</button>}>{content}</Page>
}
function ImageHistory({asset,close}:{asset:ImageAsset;close:()=>void}){
 const {company,userId}=useWorkspace()
 const query=useQuery({queryKey:['company',userId,company.id,'image-revisions',asset.id],queryFn:async()=>{
  const {data,error}=await client().from('qc_image_revisions').select('id,revision,label,url,replaced_at')
   .eq('company_id',company.id).eq('asset_id',asset.id).order('revision',{ascending:false}).limit(100)
  if(error?.code==='PGRST205')return null
  if(error)throw error
  return data
 }})
 return <Modal title={'Riwayat revisi · '+asset.label} close={close}><p>Versi saat ini · Rev. {asset.revision} · <Out url={asset.url}/></p><QueryState queries={[query]}>
 {query.data?.length?<div className="list">{query.data.map(revision=><div key={revision.id}><strong>Rev. {revision.revision} · {revision.label}</strong><small>Diganti {dateText(revision.replaced_at)}</small><Out url={revision.url}/></div>)}</div>:<Empty text={query.data===null?'Pencatatan versi sebelumnya menunggu migrasi database.':'Belum ada versi lama yang tercatat.'}/>}
 </QueryState></Modal>
}
function ArchiveEditor({image,products,record,part,close}:{image:boolean;products:Product[];record?:ImageAsset|UploadRecord;part?:number;close:()=>void}){
 const {company,userId}=useWorkspace()
 const item=record&&'url'in record?record:undefined,batch=record&&'quantity'in record?record:undefined
 const extended=useWorkProgressFeatures()
 const [selectedId,selectProduct]=useState(record?.product_id??(products.length===1?products[0].id:''))
 const selected=products.find(product=>product.id===selectedId)
 const defaultDate=batch?.uploaded_at?new Date(new Date(batch.uploaded_at).getTime()+7*3600000).toISOString().slice(0,10):''
 return <Editor title={item?'Edit link gambar':batch?'Edit batch upload':image?'Tambah link gambar':'Tambah batch upload'} close={close} submit={async values=>{
  const product_id=record?.product_id??values.product_id
  if(!products.some(p=>p.id===product_id))throw new Error('Pilih produk yang dapat dikelola.')
  if(image){
   const payload=imageInput.parse({...values,product_id})
   await save('image_assets',company.id,item?{...payload,revision:(item.revision??0)+1}:{...payload,created_by:userId,revision:1},item?.id)
  }else{
   const payload=batchInput.parse({...values,product_id,platform:'INAPROC'})
   if(payload.status==='done'&&!payload.uploaded_at)throw new Error('Tanggal upload wajib untuk batch selesai.')
   await save('upload_records',company.id,batch?{...payload,platform:batch.platform,uploaded_at:values.uploaded_at===defaultDate?batch.uploaded_at:payload.uploaded_at}:{...payload,created_by:userId},batch?.id)
  }
 }}>
 <Field label="Produk"><select name="product_id" required disabled={!!record} value={selectedId} onChange={event=>selectProduct(event.target.value)}><option value="">Pilih produk</option>{products.map(p=><option key={p.id} value={p.id}>{p.product_code} · {p.name}</option>)}</select></Field>
 {selected&&<><p>Progress produk tersimpan terpisah dari {image?'link gambar':'batch upload'}.</p><ArchiveProgress key={selected.id} product={selected} image={image}/></>}
 {image?<><Field label="Tipe aset"><select name="asset_type" defaultValue={item?.asset_type??'canva'}><Options values={assetTypes}/></select></Field><Field label="Label"><input required placeholder="Part 1" name="label" defaultValue={item?.label??(part?'Part '+part:'')}/></Field><Field label="URL"><input required type="url" name="url" defaultValue={item?.url}/></Field></>:<><Field label="Status Batch Upload"><select name="status" defaultValue={batch?.status??'not_started'}><Options values={availableStatuses('upload_status',extended,batch?.status)}/></select></Field><Field label="Jumlah item"><input type="number" min="0" step="1" name="quantity" required defaultValue={batch?.quantity??0}/></Field><Field label="Tanggal upload (WIB)"><input type="date" name="uploaded_at" defaultValue={defaultDate}/></Field><Field label="Link CSV final"><input type="url" name="csv_url" defaultValue={batch?.csv_url??''}/></Field><Field label="Link bukti upload"><input type="url" name="proof_url" defaultValue={batch?.proof_url??''}/></Field><Field label="Catatan Kendala Batch"><textarea name="notes" defaultValue={batch?.notes??''}/></Field></>}
 </Editor>
}



