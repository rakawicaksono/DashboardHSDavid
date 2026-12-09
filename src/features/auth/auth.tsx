import {useState,type FormEvent} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {Eye,EyeOff} from 'lucide-react'
import {BrandMark} from '../../components/brand'
import {z} from 'zod'
import {toast} from 'sonner'
import {client,db,errorText,rememberSession} from '../../services/database'
import {Busy,Field} from '../../components/ui'
export function Auth({mode='login',recovery=false,complete}:{mode?:'login'|'forgot'|'reset';recovery?:boolean;complete?:()=>void}){
 const [busy,setBusy]=useState(false),[visible,show]=useState(false),[failure,fail]=useState('')
 const navigate=useNavigate()
 const title={login:'Masuk ke workspace',forgot:'Reset kata sandi',reset:'Buat kata sandi baru'}[mode]
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();fail('');setBusy(true)
  const form=new FormData(event.currentTarget)
  try{
   if(mode==='reset'){
    if(!recovery)throw new Error('Buka tautan pemulihan terbaru dari email Anda.')
    const password=z.string().min(8,'Gunakan minimal 8 karakter.').parse(form.get('password'))
    const {error}=await client().auth.updateUser({password});if(error)throw error
    complete?.();toast.success('Kata sandi diperbarui.');navigate('/')
   }else{
    const email=z.email().parse(form.get('email'))
    if(mode==='forgot'){
     const {error}=await client().auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/reset-password'})
     if(error)throw error
     toast.success('Jika email terdaftar, tautan pemulihan akan dikirim.')
    }else{
     rememberSession(form.has('remember'))
     const {error}=await client().auth.signInWithPassword({email,password:String(form.get('password'))})
     if(error)throw error
    }
   }
  }catch(error){fail(errorText(error))}finally{setBusy(false)}
 }
 return <main className="auth"><aside className="auth-brand"><div className="brand"><BrandMark/><span>QC Central</span></div><div><span className="eyebrow">WORKSPACE INTERNAL</span><h1>Pusat kendali<br/>kualitas produk.</h1><p>Kelola katalog, arsip gambar, dan progres unggah dalam satu workspace perusahaan.</p></div><small>QC Central · Enterprise Quality Control</small></aside><div className="auth-main"><form onSubmit={submit} className="auth-form"><h1>{title}</h1><p>{mode==='login'?'Gunakan akun perusahaan Anda.':mode==='forgot'?'Masukkan email akun perusahaan Anda.':'Gunakan minimal 8 karakter.'}</p>
 {!db&&<div className="notice" role="status">Tambahkan publishable key Supabase di .env.local untuk mengaktifkan login.</div>}
 {mode!=='reset'&&<Field label="Email"><input type="email" name="email" autoComplete="email" required placeholder="nama@perusahaan.com"/></Field>}
 {mode!=='forgot'&&<Field label="Kata sandi"><span className="password"><input type={visible?'text':'password'} name="password" autoComplete={mode==='reset'?'new-password':'current-password'} required/><button type="button" onClick={()=>show(!visible)} aria-label={visible?'Sembunyikan kata sandi':'Tampilkan kata sandi'}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></Field>}
 {mode==='login'?<div className="split"><label><input type="checkbox" name="remember" defaultChecked/> Ingat sesi</label><Link to="/forgot-password">Lupa kata sandi?</Link></div>:<Link to="/login">Kembali ke login</Link>}
 {failure&&<p role="alert" className="error">{failure}</p>}
 <Busy busy={busy||!db||(mode==='reset'&&!recovery)} label={mode==='login'?'Masuk':mode==='forgot'?'Kirim tautan pemulihan':'Perbarui kata sandi'}/></form></div></main>
}

