import {useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {Activity,ArrowRight,CalendarDays,CheckCircle2,ClipboardCheck,LockKeyhole,Search,ShieldCheck,UsersRound,type LucideIcon} from 'lucide-react'
import {useQuery} from '@tanstack/react-query'
import {z} from 'zod'
import {BrandMark} from '../../components/brand'
import {Badge} from '../../components/ui'
import {labels} from '../../lib/domain'
import {client,errorText} from '../../services/database'
import './public-home.css'

const taskSchema=z.object({
 product_id:z.uuid(),
 product_name:z.string(),
 intern_name:z.string(),
 stage:z.enum(['Desain','Edit judul','Upload']),
 status:z.string(),
 due_date:z.iso.date().nullable()
})
const statuses=['not_started','in_progress','done','revision','quantity_mismatch','ready','review']
const dateLabel=(value:string)=>new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'))

export function PublicHome(){
 const [term,setTerm]=useState(''),[status,setStatus]=useState('all')
 const tasks=useQuery({queryKey:['public-intern-tasks'],queryFn:async()=>{
  const {data,error}=await client().rpc('qc_public_intern_tasks')
  if(error)throw error
  return z.array(taskSchema).parse(data)
 }})
 const rows=tasks.data??[]
 const query=term.trim().toLowerCase()
 const filtered=useMemo(()=>rows.filter(task=>(status==='all'||task.status===status)&&(!query||[task.product_name,task.intern_name,task.stage].some(value=>value.toLowerCase().includes(query)))),[rows,status,query])
 const completed=rows.filter(task=>task.status==='done').length
 const active=rows.filter(task=>['in_progress','ready','review'].includes(task.status)).length
 const attention=rows.filter(task=>['revision','quantity_mismatch'].includes(task.status)).length
 return <main className="public-home">
  <header className="public-topbar">
   <Link className="public-brand" to="/" aria-label="QC Central, dashboard tugas"><BrandMark/><span>QC Central<small>DASHBOARD PKL</small></span></Link>
   <div className="public-top-actions"><span className="public-access-note"><i/>Papan tugas publik</span><Link className="public-login" to="/login"><LockKeyhole size={16}/>Login Admin<ArrowRight size={15}/></Link></div>
  </header>
  <section className="public-hero">
   <div className="public-hero-copy">
    <span className="public-demo-badge"><UsersRound size={14}/>DASHBOARD ANAK PKL / MAGANG</span>
    <h1>Daftar pekerjaan <span>tim PKL.</span></h1>
    <p>Lihat tugas, tahap pekerjaan, status terbaru, dan tenggat dalam satu tempat.</p>
   </div>
   <div className="public-hero-note"><ShieldCheck size={20}/><span><strong>Hanya informasi pekerjaan</strong><small>Dashboard ini hanya menampilkan data tugas yang dipilih admin. Data internal lainnya tetap tertutup.</small></span></div>
  </section>
  <section className="public-content" id="pekerjaan">
   <div className="public-section-heading"><div><span className="public-kicker">RINGKASAN TUGAS</span><h2>Progres pekerjaan</h2></div><p>{rows.length.toLocaleString('id-ID')} tugas ditampilkan untuk workspace PMP.</p></div>
   {tasks.isPending?<div className="public-state" role="status"><span className="public-loader"/><p>Memuat daftar pekerjaan…</p></div>:tasks.isError?<div className="public-state public-state-error" role="alert"><h3>Daftar pekerjaan belum bisa dimuat</h3><p>{errorText(tasks.error)}</p><button onClick={()=>void tasks.refetch()}>Coba lagi</button></div>:<>
    <div className="public-metrics">
     <Metric label="Total pekerjaan" value={rows.length} detail="tugas yang ditampilkan" Icon={ClipboardCheck}/>
     <Metric label="Sedang berjalan" value={active} detail="dalam proses atau pemeriksaan" Icon={Activity}/>
     <Metric label="Selesai" value={completed} detail="tahap sudah tuntas" Icon={CheckCircle2}/>
     <Metric label="Perlu tindak lanjut" value={attention} detail="revisi atau jumlah tidak sesuai" Icon={CalendarDays}/>
    </div>
    <div className="public-task-panel">
     <div className="public-task-toolbar">
      <div><h2>Daftar tugas</h2><p>Cari berdasarkan pekerjaan atau nama panggilan PKL.</p></div>
      <div className="public-task-filters"><label className="public-search"><Search size={16}/><input aria-label="Cari pekerjaan atau nama panggilan PKL" placeholder="Cari pekerjaan atau PKL" value={term} onChange={event=>setTerm(event.target.value)}/></label>
       <select aria-label="Filter status" value={status} onChange={event=>setStatus(event.target.value)}><option value="all">Semua status</option>{statuses.map(value=><option key={value} value={value}>{labels[value]}</option>)}</select>
      </div>
     </div>
     <div className="public-table-scroll"><table className="public-task-table"><thead><tr><th>Pekerjaan / Produk</th><th>Nama panggilan PKL</th><th>Tahap</th><th>Status</th><th>Tenggat</th></tr></thead><tbody>
      {filtered.map(task=><tr key={task.product_id+task.stage}><td><strong>{task.product_name}</strong></td><td>{task.intern_name}</td><td><span className="public-stage">{task.stage}</span></td><td><Badge value={task.status}/></td><td>{task.due_date?dateLabel(task.due_date):<span className="public-muted">Belum ditentukan</span>}</td></tr>)}
     </tbody></table>
     {!filtered.length&&<div className="public-empty"><ClipboardCheck size={22}/><p>{rows.length?'Tidak ada tugas yang cocok dengan filter.':'Belum ada tugas yang dipublikasikan. Admin dapat mengatur PIC di menu Tugas PKL.'}</p></div>}
     </div>
     <div className="public-table-footer"><span>Menampilkan {filtered.length.toLocaleString('id-ID')} dari {rows.length.toLocaleString('id-ID')} tugas</span><span>Data diperbarui saat halaman dimuat</span></div>
    </div>
   </>}
  </section>
  <footer className="public-footer"><Link className="public-brand" to="/"><BrandMark/><span>QC Central<small>QUALITY WORKSPACE</small></span></Link><span>Untuk bantuan atau koreksi tugas, hubungi admin workspace.</span></footer>
 </main>
}

function Metric({label,value,detail,Icon}:{label:string;value:number;detail:string;Icon:LucideIcon}){
 return <article className="public-metric"><span className="public-metric-icon"><Icon size={18}/></span><span className="public-metric-label">{label}</span><strong>{value.toLocaleString('id-ID')}</strong><small>{detail}</small></article>
}
