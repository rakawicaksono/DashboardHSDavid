import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowDownToLine,ArrowRight,Boxes,CheckCircle2,Clock3,FolderTree,Image,Layers3,ListChecks,PackageCheck,PencilLine,UploadCloud} from 'lucide-react'
import {Cell,Pie,PieChart,ResponsiveContainer,Tooltip} from 'recharts'
import {useCatalog,useRows,useWorkspace} from '../../app/workspace'
import {Badge,Empty,Page,QueryState} from '../../components/ui'
import {dateText,design,doneQuantity,labels,periodMatch,upload,type Activity,type UploadRecord} from '../../lib/domain'
import {CategoryDistribution} from './category-distribution'
const colors=['#64748b','#3b82f6','#0d9488','#d97706','#16a34a','#dc2626','#9333ea']
export function Dashboard(){
 const {company,role}=useWorkspace()
 const {products,categories,subcategories}=useCatalog()
 const uploads=useRows<UploadRecord>('upload_records')
 const activity=useRows<Activity>('activity_logs',role!=='staff')
 const [from,setFrom]=useState(''),[to,setTo]=useState('')
 const catalog=products.data??[]
 const stats=[
  ['Jenis produk',catalog.length,Boxes,'Katalog aktif'],['Kategori',categories.data?.length??0,FolderTree,'Kelompok produk'],['Subkategori',subcategories.data?.length??0,Layers3,'Klasifikasi katalog'],
  ['Desain selesai',catalog.filter(p=>p.design_status==='done').length,Image,'Jenis produk'],['Edit judul selesai',catalog.filter(p=>p.title_status==='done').length,PencilLine,'Jenis produk'],
  ['Ready Upload',catalog.filter(p=>p.upload_status==='ready').length,UploadCloud,'Jenis produk'],['Upload selesai',catalog.filter(p=>p.upload_status==='done').length,CheckCircle2,'Jenis produk'],['Pending QC',catalog.filter(p=>p.upload_status==='review').length,ListChecks,'Menunggu pemeriksaan'],
  ['Belum dikerjakan',catalog.filter(p=>p.design_status==='not_started'&&p.title_status==='not_started'&&p.upload_status==='not_started').length,Clock3,'Seluruh status belum mulai'],
  ['Item berhasil diunggah',doneQuantity((uploads.data??[]).filter(row=>periodMatch(row.uploaded_at,from,to))),PackageCheck,'Total kuantitas batch selesai']
 ] as const
 const chart=(statuses:readonly string[],field:'design_status'|'upload_status')=>statuses.map((key,index)=>({name:labels[key],value:catalog.filter(p=>p[field]===key).length,color:colors[index]}))
 const attention=catalog.filter(p=>p.upload_status==='review'||[p.design_status,p.title_status,p.upload_status].some(status=>status==='revision'||status==='quantity_mismatch')).slice(0,6)
 const recent=(activity.data??[]).filter(log=>periodMatch(log.created_at,from,to)).sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,5)
 return <Page title="Overview" description={company.name+' · Ringkasan operasional quality control'} actions={role!=='staff'?<Link className="button" to="/reports"><ArrowDownToLine size={16}/> Pusat laporan</Link>:undefined}>
 <div className="overview-band"><div><span className="eyebrow">WORKSPACE AKTIF</span><h2>{company.name}</h2><p>Progres katalog, pemeriksaan kualitas, dan unggah produk.</p></div><div className="actions"><Link to="/products" className="button">Buka katalog <ArrowRight size={15}/></Link><Link to="/qc" className="button">Pantau QC <ArrowRight size={15}/></Link></div></div>
 <div className="section-line"><h2>Ringkasan operasional</h2><div className="actions"><span>Periode unggah & aktivitas</span><input aria-label="Tanggal mulai" type="date" value={from} onChange={e=>setFrom(e.target.value)}/><input aria-label="Tanggal akhir" type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></div></div>
 <QueryState queries={[products,categories,subcategories,uploads]}><div className="kpis">{stats.map(([title,value,Icon,hint])=><article className="metric" key={title}><div className="metric-title"><span className="soft-icon"><Icon size={17}/></span><span>{title}</span></div><strong>{value.toLocaleString('id-ID')}</strong><small>{hint}</small></article>)}</div>
 <div className="chart-grid"><Donut title="Progres desain" data={chart(design,'design_status')} total={catalog.length}/><Donut title="Progres upload" data={chart(upload,'upload_status')} total={catalog.length}/></div>
 <div className="chart-grid items-start"><CategoryDistribution categories={categories.data??[]} products={catalog}/><div className="dashboard-insights"><article className="panel"><h3>Produk yang perlu perhatian</h3>{attention.length?<div className="list">{attention.map(p=><Link className="split" key={p.id} to={'/products/'+p.id}><strong>{p.name}</strong><Badge value={p.upload_status==='review'?'review':[p.design_status,p.title_status,p.upload_status].includes('quantity_mismatch')?'quantity_mismatch':'revision'}/></Link>)}</div>:<Empty text="Tidak ada produk pending QC, revisi, atau jumlah tidak sesuai."/>}</article>
 {role!=='staff'&&<article className="panel"><h3>Aktivitas terbaru</h3><QueryState queries={[activity]}>{recent.length?<div className="list">{recent.map(log=><div key={log.id} className="split"><strong>{log.action} · {log.entity}</strong><small>{dateText(log.created_at)}</small></div>)}</div>:<Empty text="Belum ada aktivitas pada periode ini."/>}<Link to="/activity">Lihat aktivitas</Link></QueryState></article>}</div></div></QueryState>
 </Page>
}
function Donut({title,data,total}:{title:string;data:{name:string;value:number;color:string}[];total:number}){
 return <article className="panel"><h3>{title}</h3><p>Status saat ini per jenis produk</p>{total?<div className="donut-layout"><div className="donut"><ResponsiveContainer width="100%" height={180}><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={54} outerRadius={76} stroke="none">{data.map(entry=><Cell key={entry.name} fill={entry.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div className="donut-center"><strong>{total}</strong><small>Jenis produk</small></div></div><div className="legend">{data.map(entry=><div key={entry.name}><i style={{background:entry.color}}/><span>{entry.name}</span><strong>{entry.value}</strong></div>)}</div></div>:<Empty/>}</article>
}


