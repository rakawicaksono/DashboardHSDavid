import {useEffect,useState,type ReactNode} from 'react'
import {Link,NavLink,useLocation} from 'react-router-dom'
import {Activity,BarChart3,Building2,ChevronDown,ClipboardList,Grid2X2,Images,KeyRound,LayoutDashboard,LogOut,Menu,Moon,Search,Settings,ShieldCheck,Sun,UploadCloud,UserRound} from 'lucide-react'
import {toast} from 'sonner'
import {BrandMark} from './brand'
import {useCatalog,useRows,useWorkspace} from '../app/workspace'
import {client,errorText} from '../services/database'
import {Modal,Empty,QueryState} from './ui'
import type {Activity as Log,ImageAsset,UploadRecord} from '../lib/domain'
import {dateText} from '../lib/domain'
const groups=[
 {name:'WORKSPACE',links:[['/','Overview',LayoutDashboard],['/products','Master Produk',Grid2X2]]},
 {name:'OPERATIONS',links:[['/images','Arsip Gambar',Images],['/uploads','Arsip Upload',UploadCloud],['/qc','Quality Control',ShieldCheck]]},
 {name:'MANAGEMENT',links:[['/intern-tasks','Tugas PKL',ClipboardList],['/accounts','Akun Perusahaan',KeyRound],['/company','Informasi Perusahaan',Building2],['/reports','Laporan',BarChart3],['/activity','Activity Log',Activity]]},
 {name:'SYSTEM',links:[['/settings','Settings',Settings],['/profile','Profile',UserRound]]},
] as const
export function useTheme(){
 const [dark,setDark]=useState(()=>localStorage.getItem('qc-theme')==='dark')
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';localStorage.setItem('qc-theme',dark?'dark':'light')},[dark])
 return {dark,toggle:()=>setDark(!dark)}
}
export function Layout({children,dark,toggle}:{children:ReactNode;dark:boolean;toggle:()=>void}){
 const {company,memberships,role,email,choose}=useWorkspace()
 const [collapsed,collapse]=useState(false),[mobile,mobilize]=useState(false),[search,openSearch]=useState(false),[activity,openActivity]=useState(false)
 const {pathname}=useLocation()
 const page=groups.flatMap(group=>[...group.links]).find(([href])=>href==='/'?pathname==='/':pathname.startsWith(href))?.[1]??'Workspace'
 useEffect(()=>{
  const handler=(event:KeyboardEvent)=>{if(event.ctrlKey&&event.key.toLowerCase()==='k'){event.preventDefault();openSearch(true)}}
  window.addEventListener('keydown',handler);return ()=>window.removeEventListener('keydown',handler)
 },[])
 async function logout(){try{const {error}=await client().auth.signOut();if(error)throw error}catch(error){toast.error(errorText(error))}}
 return <div className={'shell '+(collapsed?'collapsed ':'')+(mobile?'mobile-open':'')}>
 {mobile&&<button className="shade" onClick={()=>mobilize(false)} aria-label="Tutup navigasi"/>}
 <aside className="sidebar"><Link className="brand" to="/" aria-label="QC Central" onClick={()=>mobilize(false)}><BrandMark/><span>QC Central<small>QUALITY WORKSPACE</small></span></Link>
 <nav aria-label="Navigasi utama">{groups.map(group=><div className="nav-group" key={group.name}><div className="nav-label">{group.name}</div>{group.links.filter(([href])=>href==='/accounts'?role==='admin':!['/reports','/activity'].includes(href)||role!=='staff').map(([href,label,Icon])=><NavLink key={href} to={href} end={href==='/'} title={label} onClick={()=>mobilize(false)}><Icon size={17}/><span>{label}</span></NavLink>)}{group.name==='SYSTEM'&&<button onClick={logout} title="Keluar"><LogOut size={17}/><span>Keluar</span></button>}</div>)}</nav>
 <div className="sidebar-foot"><Building2 size={18}/><span>{company.name}<small>{role}</small></span></div></aside>
 <div className="stage"><header className="topbar"><button className="icon desktop-menu" title="Ubah ukuran sidebar" aria-label="Ubah ukuran sidebar" onClick={()=>collapse(!collapsed)}><Menu size={19}/></button><button className="icon mobile-menu" aria-label="Buka navigasi" onClick={()=>mobilize(!mobile)}><Menu size={19}/></button>
 <div className="crumb"><span>Workspace</span><span>/</span><strong>{page}</strong></div><div className="top-actions"><button className="search-trigger" onClick={()=>openSearch(true)} aria-label="Cari di workspace"><Search size={17}/><span>Cari di workspace</span><kbd>Ctrl K</kbd></button>
 <select aria-label="Perusahaan aktif" title={company.name} value={company.id} onChange={e=>choose(e.target.value)}>{memberships.map(m=><option key={m.company.id} value={m.company.id}>{m.company.code}</option>)}</select>
 {role!=='staff'&&<button className="icon" title="Aktivitas terbaru" aria-label="Aktivitas terbaru" onClick={()=>openActivity(true)}><Activity size={18}/></button>}
 <button className="icon" aria-label={dark?'Tema terang':'Tema gelap'} onClick={toggle}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
 <details className="user-menu"><summary aria-label="Menu pengguna"><span className="avatar">{email.slice(0,2).toUpperCase()||'QC'}</span><ChevronDown size={13}/></summary><div><small>{email}</small><Link to="/profile">Profile</Link><button onClick={logout}>Keluar</button></div></details></div></header>
 <main id="content">{children}</main></div>
 {search&&<GlobalSearch close={()=>openSearch(false)}/>}
 {activity&&role!=='staff'&&<Recent close={()=>openActivity(false)}/>}</div>
}
function Recent({close}:{close:()=>void}){
 const logs=useRows<Log>('activity_logs')
 return <Modal title="Aktivitas terbaru" close={close} drawer><QueryState queries={[logs]}>{logs.data?.length?<div className="list">{[...logs.data].sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,12).map(log=><div key={log.id}><strong>{log.action} · {log.entity}</strong><small>{dateText(log.created_at)}</small></div>)}</div>:<Empty/>}<Link to="/activity" onClick={close}>Buka Activity Log</Link></QueryState></Modal>
}
function GlobalSearch({close}:{close:()=>void}){
 const [term,setTerm]=useState('')
 const {products,categories,subcategories}=useCatalog()
 const images=useRows<ImageAsset>('image_assets'),uploads=useRows<UploadRecord>('upload_records')
 const q=term.trim().toLowerCase()
 const match=(...texts:(string|null|undefined)[])=>texts.some(text=>text?.toLowerCase().includes(q))
 const productNames=new Map(products.data?.map(row=>[row.id,row.name]))
 const results=[
  ...products.data?.filter(row=>match(row.name,row.product_code)).map(row=>({id:row.id,label:row.name,type:'Produk',to:'/products/'+row.id}))??[],
  ...[...(categories.data??[]),...(subcategories.data??[])].filter(row=>match(row.name)).map(row=>({id:row.id,label:row.name,type:row.category_id?'Subkategori':'Kategori',to:'/products?'+(row.category_id?'subcategory':'category')+'='+row.id})),
  ...images.data?.filter(row=>match(row.label,row.asset_type,productNames.get(row.product_id))).map(row=>({id:row.id,label:row.label,type:'Arsip Gambar',to:'/products/'+row.product_id+'?tab=images#'+row.id}))??[],
  ...uploads.data?.filter(row=>match(row.platform,row.notes,row.status,productNames.get(row.product_id))).map(row=>({id:row.id,label:productNames.get(row.product_id)??row.platform,type:'Arsip Upload',to:'/products/'+row.product_id+'?tab=uploads#'+row.id}))??[]
 ]
 return <Modal title="Cari di workspace" close={close}><input autoFocus aria-label="Kata kunci" placeholder="Produk, kategori, atau arsip" value={term} onChange={event=>setTerm(event.target.value)}/>{q&&<QueryState queries={[products,categories,subcategories,images,uploads]}>{results.length?<div className="list">{results.slice(0,30).map(result=><Link key={result.type+result.id} to={result.to} onClick={close}><strong>{result.label}</strong><small>{result.type}</small></Link>)}</div>:<Empty text="Pencarian tidak menemukan hasil."/ >}</QueryState>}</Modal>
}

