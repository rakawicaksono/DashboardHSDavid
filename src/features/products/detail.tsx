import {useState} from 'react'
import {Link,useParams,useSearchParams} from 'react-router-dom'
import {useCatalog,useDataManagement,useRows,useWorkspace} from '../../app/workspace'
import {dateText,type Activity} from '../../lib/domain'
import {Empty,Page,QueryState} from '../../components/ui'
import {ProductEditor,ProductSummary} from './products'
import {Archives} from '../archives/archives'
import {RemoveAction} from '../../components/remove-action'
import {clearWorkNote} from '../../services/database'
import {ArchiveProduct} from './archive-product'
export function Detail(){
 const {id}=useParams()
 const {role,company}=useWorkspace()
 const {manage}=useDataManagement()
 const {products,categories,subcategories,category,subcategory}=useCatalog('all')
 const [params,setParams]=useSearchParams(),[edit,setEdit]=useState(false)
 const tab=params.get('tab')??'overview'
 const product=products.data?.find(p=>p.id===id)
 return <QueryState queries={[products,categories,subcategories]}>{product?<Page title={product.name} description={product.product_code+' · '+category(product.category_id)+' / '+subcategory(product.subcategory_id)+(product.archived_at?' · Diarsipkan':'')} actions={<><Link className="button" to="/products">Kembali ke katalog</Link>{role==='admin'&&<button className="primary" onClick={()=>setEdit(true)}>Edit produk</button>}{manage&&<ArchiveProduct product={product}/>}</>}>
 <div className="tabs">{[['overview','Overview'],['images','Image Assets'],['uploads','Upload Records'],['notes','Notes'],...(role==='staff'?[]:[['activity','Activity History']])].map(([key,label])=><button key={key} aria-pressed={tab===key} onClick={()=>setParams({tab:key})}>{label}</button>)}</div>
 {tab==='overview'&&<article className="panel"><h3>Informasi produk</h3><ProductSummary product={product}/></article>}
 {(tab==='images'||tab==='uploads')&&<Archives key={tab} kind={tab} productId={product.id}/>}
 {tab==='notes'&&<article className="panel"><h3>Catatan produk</h3><p className="preserve">{product.notes||'Belum ada catatan.'}</p>{manage&&product.notes&&<div className="actions"><RemoveAction label="Hapus catatan" name={'Catatan produk '+product.name} impact="Isi catatan akan dikosongkan. Produk dan riwayat pekerjaan tetap tersimpan." run={()=>clearWorkNote('products',company.id,product.id,product.notes)}/></div>}</article>}
 {tab==='activity'&&role!=='staff'&&<ProductActivity id={product.id}/>}
 {edit&&<ProductEditor product={product} close={()=>setEdit(false)}/>}</Page>:<Empty text="Produk tidak tersedia di workspace aktif."/>}</QueryState>
}
function ProductActivity({id}:{id:string}){
 const query=useRows<Activity>('activity_logs')
 const matches=query.data?.filter(row=>row.entity_id===id&&['products','product'].includes(row.entity)).sort((a,b)=>b.created_at.localeCompare(a.created_at))??[]
 return <QueryState queries={[query]}>{matches.length?<div className="list panel">{matches.map(row=><div key={row.id}><strong>{row.action}</strong><small>{dateText(row.created_at)}</small></div>)}</div>:<Empty/>}</QueryState>
}

