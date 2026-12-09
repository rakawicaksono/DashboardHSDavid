import {Link} from 'react-router-dom'
import {Activity,ArrowRight,ArrowUpRight,Boxes,CheckCircle2,ClipboardCheck,Clock3,Layers3,LockKeyhole,PackageCheck,ShieldCheck,Sparkles,UploadCloud,Workflow} from 'lucide-react'
import {BrandMark} from '../../components/brand'
import './public-home.css'

const metrics=[
 {label:'Produk dipantau',value:'1.284',detail:'di seluruh katalog',Icon:Boxes},
 {label:'Tahap selesai',value:'86%',detail:'progres keseluruhan',Icon:CheckCircle2},
 {label:'Menunggu QC',value:'24',detail:'siap ditinjau',Icon:ClipboardCheck},
 {label:'Upload minggu ini',value:'148',detail:'item berhasil dikirim',Icon:PackageCheck}
]
const bars=[
 {day:'Sen',height:38},{day:'Sel',height:56},{day:'Rab',height:46},
 {day:'Kam',height:78},{day:'Jum',height:63},{day:'Sab',height:91},{day:'Min',height:71}
]
const stages=[
 {label:'Desain',value:'94%',width:'94%',Icon:Layers3},
 {label:'Quality control',value:'78%',width:'78%',Icon:ClipboardCheck},
 {label:'Siap upload',value:'86%',width:'86%',Icon:UploadCloud}
]
const features=[
 {title:'Pantau progres dengan jelas',description:'Lihat status desain, pemeriksaan, dan upload dalam ringkasan yang mudah dibaca.',Icon:Activity},
 {title:'Katalog tertata rapi',description:'Kelompokkan produk berdasarkan kategori dan subkategori dalam satu workspace.',Icon:Boxes},
 {title:'Kolaborasi terarah',description:'Tim bekerja sesuai peran, dengan aktivitas dan perubahan yang tercatat.',Icon:Workflow}
]

export function PublicHome(){
 return <main className="public-home">
  <header className="public-topbar">
   <Link className="public-brand" to="/" aria-label="QC Central, beranda"><BrandMark/><span>QC Central<small>QUALITY WORKSPACE</small></span></Link>
   <nav className="public-nav" aria-label="Navigasi halaman"><a href="#ringkasan">Ringkasan</a><a href="#fitur">Fitur</a></nav>
   <Link className="public-login" to="/login"><LockKeyhole size={16}/>Masuk workspace<ArrowUpRight size={15}/></Link>
  </header>

  <section className="public-hero">
   <div className="public-hero-copy">
    <span className="public-demo-badge"><Sparkles size={14}/>Dashboard demo · Data ilustrasi</span>
    <h1>Quality control yang terasa <span>lebih terkendali.</span></h1>
    <p>Pantau katalog, progres tim, dan pemeriksaan produk dari satu ruang kerja yang dirancang untuk bergerak bersama.</p>
    <div className="public-hero-actions">
     <a className="public-primary" href="#ringkasan">Jelajahi dashboard<ArrowRight size={17}/></a>
     <Link className="public-secondary" to="/login">Masuk ke workspace</Link>
    </div>
    <div className="public-assurance"><ShieldCheck size={17}/><span>Data di halaman ini hanya contoh. Workspace operasional tetap terlindungi.</span></div>
   </div>

   <div className="public-preview-wrap" aria-label="Pratinjau dashboard dengan data ilustrasi">
    <div className="public-preview-glow"/>
    <article className="public-preview">
     <div className="preview-heading">
      <div><span className="preview-label">RINGKASAN MINGGU INI</span><h2>Progres workspace</h2></div>
      <span className="preview-live"><i/>DEMO</span>
     </div>
     <div className="preview-total"><strong>86%</strong><span><b>+12%</b> dari minggu lalu</span></div>
     <div className="preview-chart" aria-label="Grafik aktivitas mingguan ilustratif">
      {bars.map(bar=><div className="preview-bar-column" key={bar.day}><div className="preview-bar" style={{'--bar-height':bar.height+'%'} as React.CSSProperties}/><small>{bar.day}</small></div>)}
     </div>
     <div className="preview-divider"/>
     <div className="preview-stages">{stages.map(({label,value,width,Icon})=><div className="preview-stage" key={label}>
      <div className="preview-stage-heading"><span><Icon size={15}/>{label}</span><strong>{value}</strong></div>
      <div className="preview-track"><i style={{width}}/></div>
     </div>)}</div>
     <div className="preview-foot"><span><Clock3 size={14}/>Pembaruan terakhir</span><strong>Hari ini, 10.42</strong></div>
    </article>
    <div className="preview-float-card"><span className="preview-float-icon"><CheckCircle2 size={17}/></span><span><strong>Semua progres</strong><small>terpantau dalam satu tempat</small></span></div>
   </div>
  </section>

  <section className="public-overview" id="ringkasan">
   <div className="public-section-heading">
    <div><span className="public-kicker">GAMBARAN SINGKAT</span><h2>Angka penting, sekilas pandang.</h2></div>
    <p>Contoh tampilan ringkasan operasional QC Central. Angka berikut bukan data aktual.</p>
   </div>
   <div className="public-metrics">{metrics.map(({label,value,detail,Icon},index)=><article className="public-metric" style={{'--card-order':index} as React.CSSProperties} key={label}>
    <span className="public-metric-icon"><Icon size={19}/></span><span className="public-metric-label">{label}</span><strong>{value}</strong><small>{detail}</small>
   </article>)}</div>
  </section>

  <section className="public-features" id="fitur">
   <div className="public-section-heading">
    <div><span className="public-kicker">DIBUAT UNTUK TIM</span><h2>Semua progres, satu alur kerja.</h2></div>
    <p>Dari katalog hingga pemeriksaan akhir, tim mendapat gambaran yang sama dan bisa bergerak lebih cepat.</p>
   </div>
   <div className="public-feature-grid">{features.map(({title,description,Icon},index)=><article className="public-feature" style={{'--card-order':index} as React.CSSProperties} key={title}>
    <span className="public-feature-icon"><Icon size={20}/></span><h3>{title}</h3><p>{description}</p><ArrowUpRight className="public-feature-arrow" size={17}/>
   </article>)}</div>
  </section>

  <section className="public-cta">
   <span className="public-cta-mark"><Workflow size={21}/></span>
   <div><span className="public-kicker">SIAP MULAI?</span><h2>Bawa tim ke workspace yang sama.</h2><p>Masuk untuk melanjutkan pekerjaan di workspace operasional.</p></div>
   <Link to="/login">Masuk workspace<ArrowRight size={17}/></Link>
  </section>

  <footer className="public-footer"><Link className="public-brand" to="/"><BrandMark/><span>QC Central<small>QUALITY WORKSPACE</small></span></Link><span>Dashboard publik berisi data ilustrasi · Workspace operasional memerlukan login</span></footer>
 </main>
}
