import {useState} from 'react'
import {Link} from 'react-router-dom'
import {useCatalog,useWorkspace} from '../../app/workspace'
import {Badge,Empty,Page,QueryState} from '../../components/ui'
import {Table} from '../../components/table'
import {usePreference} from '../../components/forms'
import {labels,upload,type Product} from '../../lib/domain'
import {CategoriesSelect,ProductEditor} from '../products/products'
import {StatusControl,useWorkProgressFeatures} from '../products/work-progress'
export function QualityControl(){
 const {role}=useWorkspace()
 const extended=useWorkProgressFeatures()
 const {products,categories,category}=useCatalog()
 const [board,setBoard]=useState(true),[editing,edit]=useState<Product|null>(null)
 const [cat,setCat]=usePreference('qc-category')
 const rows=(products.data??[]).filter(row=>(!cat||row.category_id===cat))
 return <Page title="Quality Control" description="Pantau desain, edit judul, pemeriksaan, dan kesiapan unggah." actions={<button onClick={()=>setBoard(!board)}>{board?'Tampilan tabel':'Tampilan Kanban'}</button>}>
 <div className="filters"><select aria-label="Kategori" value={cat} onChange={event=>setCat(event.target.value)}><option value="">Semua kategori</option><CategoriesSelect rows={categories.data??[]}/></select></div>
 <p className="notice">Kanban dikelompokkan berdasarkan status upload. Status scraping, download gambar, dan edit CSV menunggu pencatatan tahap terpisah.</p>
 <QueryState queries={[products,categories]}>{board?<div className="kanban">{upload.filter(status=>status!=='quantity_mismatch'||extended||rows.some(p=>p.upload_status===status)).map(status=>{const lane=rows.filter(p=>p.upload_status===status);return <section key={status} className="lane"><header><Badge value={status}/><strong>{lane.length}</strong></header>{lane.length?lane.map(p=><article key={p.id}><small>{p.product_code}</small><Link className="name-link" to={'/products/'+p.id}>{p.name}</Link><small>Desain · <Badge value={p.design_status}/></small><StatusControl product={p} field="title_status" label="Status Edit Judul"/>{role==='admin'&&<button onClick={()=>edit(p)}>Ubah status</button>}</article>):<Empty text="Kosong"/>}</section>})}</div>:<Table data={rows} caption="Quality Control" preservePage rowId={row=>row.id} columns={[{accessorKey:'product_code',header:'Kode'},{accessorKey:'name',header:'Produk',cell:({row})=><Link to={'/products/'+row.original.id}>{row.original.name}</Link>},{id:'category',header:'Kategori',accessorFn:p=>category(p.category_id)},...(['design_status','title_status','upload_status'] as const).map((field,index)=>({accessorKey:field,header:['Desain','Edit Judul','Upload'][index],cell:({row}:{row:{original:Product}})=><StatusControl product={row.original} field={field} label={['Status Desain','Status Edit Judul','Status Upload'][index]}/>})),{accessorKey:'notes',header:'Catatan revisi'},{id:'action',header:'Aksi',cell:({row})=>role==='admin'?<button onClick={()=>edit(row.original)}>Ubah status</button>:<Link to={'/products/'+row.original.id}>{labels[row.original.upload_status]??'Detail'}</Link>} ]}/>}</QueryState>
 {editing&&<ProductEditor product={editing} close={()=>edit(null)}/>}</Page>
}

