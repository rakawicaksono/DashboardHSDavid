import {useState} from 'react'
import {groupRecords} from '../../services/catalog'
import {useQuery} from '@tanstack/react-query'
import {Building2,Plus} from 'lucide-react'
import {z} from 'zod'
import {useCatalog,useDataManagement,useRows,useWorkspace} from '../../app/workspace'
import {Editor,usePreference} from '../../components/forms'
import {Badge,csv,excel,Field,Out,Page,QueryState} from '../../components/ui'
import {Table} from '../../components/table'
import {RemoveAction} from '../../components/remove-action'
import {dateText,doneQuantity,optionalUrl,periodMatch,safeLink,type Account,type Activity,type UploadRecord} from '../../lib/domain'
import {client,deleteRecord,errorText,save} from '../../services/database'
import {toast} from 'sonner'
import {CopyLink} from '../archives/archives'
import {CategoriesSelect,Options} from '../products/products'
import {memberName,useMembers} from '../companies/members'
const accountStatuses=['active','inactive','needs_verification','restricted'] as const
const accountInput=z.object({platform:z.string().trim().min(1),login_url:optionalUrl,username:z.string().trim().min(1),access_owner:z.string(),vault_reference:z.string(),status:z.enum(accountStatuses),verified_at:z.string().transform(v=>v?v+'T00:00:00+07:00':null),notes:z.string()})
export function Accounts(){
 const {company}=useWorkspace()
 const query=useRows<Account>('company_accounts')
 const {manage}=useDataManagement()
 const [term,setTerm]=usePreference('accounts-search'),[status,setStatus]=usePreference('accounts-status')
 const [editing,edit]=useState<Account|true|null>(null)
 const item=editing===true?undefined:editing??undefined
 const data=(query.data??[]).filter(row=>(!status||row.status===status)&&[row.platform,row.username,row.access_owner].some(value=>value?.toLowerCase().includes(term.toLowerCase())))
 return <Page title="Akun Perusahaan" description="Register akses dan referensi password manager." actions={<button className="primary" onClick={()=>edit(true)}><Plus size={16}/> Tambah akun</button>}>
 <div className="filters"><input aria-label="Cari akun" placeholder="Cari platform, username, atau pemegang akses" value={term} onChange={e=>setTerm(e.target.value)}/><select aria-label="Status akun" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Semua status</option><Options values={accountStatuses}/></select></div>
 <QueryState queries={[query]}><Table data={data} caption="Akun Perusahaan" preservePage rowId={row=>row.id} columns={[{accessorKey:'platform',header:'Platform'},{accessorKey:'username',header:'Email / Username',cell:({row})=><div className="actions">{row.original.username}<CopyLink value={row.original.username} label="Salin username"/></div>},{accessorKey:'access_owner',header:'Pemegang akses'},{accessorKey:'status',header:'Status',cell:({row})=><Badge value={row.original.status}/>},{accessorKey:'verified_at',header:'Verifikasi',cell:({row})=>dateText(row.original.verified_at)},{accessorKey:'vault_reference',header:'Referensi vault'},{accessorKey:'notes',header:'Catatan'},{id:'actions',header:'Aksi',cell:({row})=><div className="actions"><Out url={row.original.login_url} label="Buka login"/><button onClick={()=>edit(row.original)}>Edit</button>{manage&&<RemoveAction name={row.original.platform} impact="Entri akses ini akan dihapus dari QC Central. Akun pada platform dan data di password manager tetap aktif." run={()=>deleteRecord('company_accounts',company.id,row.original.id)}/>}</div>}]}/></QueryState>
 {editing&&<Editor title={item?'Edit akun':'Tambah akun'} close={()=>edit(null)} submit={async values=>save('company_accounts',company.id,accountInput.parse(values),item?.id)}>
 <p className="notice">Isi referensi entri password manager. Simpan kredensial di password manager perusahaan.</p>
 <Field label="Platform"><input required name="platform" defaultValue={item?.platform}/></Field><Field label="Link login"><input type="url" name="login_url" defaultValue={item?.login_url??''}/></Field><Field label="Email / Username"><input required name="username" defaultValue={item?.username}/></Field><Field label="Pemegang akses"><input name="access_owner" defaultValue={item?.access_owner??''}/></Field><Field label="Referensi vault"><input name="vault_reference" defaultValue={item?.vault_reference??''}/></Field><Field label="Status"><select name="status" defaultValue={item?.status??'active'}><Options values={accountStatuses}/></select></Field><Field label="Tanggal verifikasi"><input type="date" name="verified_at" defaultValue={item?.verified_at?.slice(0,10)}/></Field><Field label="Catatan"><textarea name="notes" defaultValue={item?.notes??''}/></Field>
 </Editor>}</Page>
}
export function CompanyInfo(){
 const {company,role}=useWorkspace()
 const logo=safeLink(company.logo_url)
 const fields=[['Kontak',company.contact_info],['Alamat',company.address],['Informasi operasional',company.operational_info],['Catatan internal',company.internal_notes]]
 return <Page title="Informasi Perusahaan" description="Profil internal workspace aktif."><article className="panel company-profile">{logo?<img src={logo} width={72} height={72} referrerPolicy="no-referrer" alt={'Logo '+company.name}/>:<span className="soft-icon"><Building2 size={23}/></span>}<h2>{company.name}</h2><p>{company.description||'Deskripsi perusahaan belum tersedia.'}</p><dl><dt>Kode perusahaan</dt><dd>{company.code}</dd><dt>Peran Anda</dt><dd>{role}</dd><dt>Workspace dibuat</dt><dd>{dateText(company.created_at)}</dd>{fields.map(([label,value])=>value&&<div className="profile-field" key={label}><dt>{label}</dt><dd className="preserve">{value}</dd></div>)}{safeLink(company.website_url)&&<div className="profile-field"><dt>Website</dt><dd><Out url={company.website_url} label="Buka website"/></dd></div>}</dl></article></Page>
}
export function ActivityLog(){
 const {company}=useWorkspace()
 const query=useRows<Activity>('activity_logs')
 const members=useMembers()
 const [action,setAction]=usePreference('activity-action'),[entity,setEntity]=usePreference('activity-entity')
 const [from,setFrom]=useState(''),[to,setTo]=useState('')
 const rows=(query.data??[]).filter(log=>(!action||log.action===action)&&(!entity||log.entity===entity)&&periodMatch(log.created_at,from,to)).sort((a,b)=>b.created_at.localeCompare(a.created_at))
 return <Page title="Activity Log" description="Jejak perubahan dari audit database."><div className="filters"><select aria-label="Aksi" value={action} onChange={e=>setAction(e.target.value)}><option value="">Semua aksi</option><Options values={['INSERT','UPDATE','DELETE']}/></select><select aria-label="Entitas" value={entity} onChange={e=>setEntity(e.target.value)}><option value="">Semua entitas</option><Options values={[...new Set(query.data?.map(log=>log.entity))]}/></select><input type="date" aria-label="Tanggal mulai" value={from} onChange={e=>setFrom(e.target.value)}/><input type="date" aria-label="Tanggal akhir" min={from} value={to} onChange={e=>setTo(e.target.value)}/></div>
 <QueryState queries={[query]}><Table data={rows} caption="Aktivitas" columns={[{accessorKey:'created_at',header:'Waktu (WIB)',cell:({row})=>dateText(row.original.created_at)},{id:'actor',header:'Pengguna',accessorFn:row=>row.actor_id?memberName(members.data,row.actor_id):'Sistem'},{accessorKey:'action',header:'Aksi'},{accessorKey:'entity',header:'Entitas'},{accessorKey:'entity_id',header:'ID entitas'},{id:'company',header:'Perusahaan',accessorFn:()=>company.code}]}/></QueryState></Page>
}
const wibDay=(date:Date)=>new Date(date.getTime()+7*3600000).toISOString().slice(0,10)
function bounds(period:string){
 const today=wibDay(new Date())
 const date=new Date(today+'T00:00:00Z')
 if(period==='week'){date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);return [date.toISOString().slice(0,10),today]}
 if(period==='month')return [today.slice(0,7)+'-01',today]
 if(period==='year')return [today.slice(0,4)+'-01-01',today]
 return period==='day'?[today,today]:['','']
}
export function Reports(){
 const {company}=useWorkspace()
 const {products,categories,category}=useCatalog('all')
 const batchQuery=useRows<UploadRecord>('upload_records'),auditQuery=useRows<Activity>('activity_logs')
 const [period,setPeriod]=useState('month'),[range,setRange]=useState(()=>bounds('month'))
 const [cat,setCat]=usePreference('report-category')
 const [from,to]=range
 const catalog=(products.data??[]).filter(row=>(!cat||row.category_id===cat))
 const ids=new Set(catalog.map(p=>p.id))
 const batchGroups=groupRecords((batchQuery.data??[]).filter(row=>periodMatch(row.uploaded_at,from,to)))
 const batches=catalog.flatMap(product=>batchGroups.get(product.id)??[])
 const batchIds=new Set((batchQuery.data??[]).filter(row=>ids.has(row.product_id)).map(row=>row.id))
 const audits=(auditQuery.data??[]).filter(row=>periodMatch(row.created_at,from,to)&&(!cat||(['products','product'].includes(row.entity)&&ids.has(row.entity_id))||row.entity==='upload_records'&&batchIds.has(row.entity_id))).sort((a,b)=>b.created_at.localeCompare(a.created_at))
 const grouped=[...new Set(catalog.map(p=>p.category_id))].map(id=>{const rows=catalog.filter(p=>p.category_id===id);return [category(id),rows.length,rows.filter(p=>p.upload_status==='done').length,rows.filter(p=>p.upload_status==='review').length,rows.filter(p=>[p.design_status,p.title_status,p.upload_status].includes('revision')).length]})
 const totals=[['Jenis produk saat ini',catalog.length],['Upload selesai saat ini',catalog.filter(p=>p.upload_status==='done').length],['Pending QC saat ini',catalog.filter(p=>p.upload_status==='review').length],['Perlu revisi saat ini',catalog.filter(p=>[p.design_status,p.title_status,p.upload_status].includes('revision')).length],['Item berhasil diunggah dalam periode',doneQuantity(batches)],['Batch dalam periode',batches.length],['Aktivitas dalam periode',audits.length]]
 const file=company.code+'-laporan-'+(to||'seluruh-periode')
 const limitation='Status katalog adalah snapshot saat laporan dibuka. Periode berlaku untuk tanggal unggah dan waktu audit. Riwayat transisi desain dan edit judul belum tersedia.'
 const format=(title:string,rows:(string|number)[][])=>[[title],['Kelompok','Jenis produk','Upload selesai','Pending QC','Perlu revisi'],...rows]
 const exportData=[['Laporan QC Central',company.name],['Periode WIB',from||'Awal data',to||'Sekarang'],['Kategori',cat?category(cat):'Semua'],[limitation],[],['Metrik','Jumlah'],...totals,[],...format('Distribusi kategori',grouped),[],['Riwayat upload'],['Tanggal','Produk','Status','Item'],...batches.map(row=>[dateText(row.uploaded_at),catalog.find(p=>p.id===row.product_id)?.name,row.status,row.quantity]),[],['Riwayat aktivitas'],['Waktu','Aksi','Entitas','ID'],...audits.map(row=>[dateText(row.created_at),row.action,row.entity,row.entity_id])]
 const ready=[products,categories,batchQuery,auditQuery].every(q=>q.isSuccess)&&(!from||!to||from<=to)
 return <Page title="Pusat Laporan" description={company.name+' · Progres kerja dan rekap unggah'} actions={<><button disabled={!ready} onClick={()=>csv(file,exportData)}>CSV</button><button disabled={!ready} onClick={()=>excel(file,exportData).catch(error=>toast.error(errorText(error)))}>Excel</button><button disabled={!ready} onClick={()=>window.print()}>Cetak / Simpan PDF</button></>}>
 <div className="filters"><select aria-label="Periode" value={period} onChange={e=>{setPeriod(e.target.value);setRange(bounds(e.target.value))}}><option value="day">Harian</option><option value="week">Mingguan</option><option value="month">Bulanan</option><option value="year">Tahunan</option><option value="custom">Rentang khusus</option></select><input type="date" aria-label="Tanggal mulai" value={from} onChange={e=>{setPeriod('custom');setRange([e.target.value,to])}}/><input type="date" aria-label="Tanggal akhir" min={from} value={to} onChange={e=>{setPeriod('custom');setRange([from,e.target.value])}}/><select aria-label="Kategori" value={cat} onChange={e=>setCat(e.target.value)}><option value="">Semua kategori</option><CategoriesSelect rows={categories.data??[]}/></select></div>
 <p>{from||'Awal data'} – {to||'Sekarang'} (WIB) · {cat?category(cat):'Semua kategori'}</p><p className="notice">{limitation}</p>
 <QueryState queries={[products,categories,batchQuery,auditQuery]}><div className="kpis">{totals.map(([label,value])=><article className="metric" key={label}><small>{label}</small><strong>{value}</strong></article>)}</div><article className="panel"><h3>Distribusi kategori</h3><div className="table-scroll"><table aria-label="Distribusi kategori"><thead><tr>{['Kelompok','Produk','Selesai','QC','Revisi'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{grouped.map((row,index)=><tr key={index}>{row.map((cell,i)=><td key={i}>{cell}</td>)}</tr>)}</tbody></table></div></article>
 <article className="panel screen-report"><h3>Riwayat upload</h3><Table data={batches} caption="Batch dalam periode" columns={[{accessorKey:'uploaded_at',header:'Tanggal (WIB)',cell:({row})=>dateText(row.original.uploaded_at)},{id:'product',header:'Produk',accessorFn:row=>catalog.find(p=>p.id===row.product_id)?.name},{accessorKey:'status',header:'Status',cell:({row})=><Badge value={row.original.status}/>},{accessorKey:'quantity',header:'Item'}]}/></article>
 <article className="panel screen-report"><h3>Riwayat aktivitas</h3><Table data={audits} caption="Riwayat aktivitas laporan" columns={[{accessorKey:'created_at',header:'Waktu (WIB)',cell:({row})=>dateText(row.original.created_at)},{accessorKey:'action',header:'Aksi'},{accessorKey:'entity',header:'Entitas'},{accessorKey:'entity_id',header:'ID entitas'}]}/></article>
 {[
  {title:'Riwayat upload',head:['Tanggal (WIB)','Produk','Status','Item'],rows:batches.map(row=>[dateText(row.uploaded_at),catalog.find(p=>p.id===row.product_id)?.name,row.status,row.quantity])},
  {title:'Riwayat aktivitas',head:['Waktu (WIB)','Aksi','Entitas','ID entitas'],rows:audits.map(row=>[dateText(row.created_at),row.action,row.entity,row.entity_id])}
 ].map(section=><article className="panel print-report" key={section.title}><h3>{section.title}</h3><table aria-label={section.title}><thead><tr>{section.head.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{section.rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j}>{value}</td>)}</tr>)}</tbody></table>{!section.rows.length&&<p>Tidak ada data pada periode ini.</p>}</article>)}</QueryState>
 </Page>
}
export function Profile(){
 const {userId,email,role}=useWorkspace()
 const profile=useQuery({queryKey:['profile',userId],queryFn:async()=>{const {data,error}=await client().from('profiles').select('full_name,created_at').eq('id',userId).maybeSingle();if(error)throw error;return data}})
 return <Page title="Profile"><QueryState queries={[profile]}><article className="panel company-profile"><h2>{profile.data?.full_name??email}</h2><p>{email}</p><dl><dt>Peran workspace</dt><dd>{role}</dd><dt>Profil dibuat</dt><dd>{dateText(profile.data?.created_at)}</dd></dl></article></QueryState></Page>
}

