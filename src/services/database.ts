import { createClient } from '@supabase/supabase-js'
const url=import.meta.env.VITE_SUPABASE_URL
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const configured=Boolean(url && key && key.startsWith('sb_publishable_'))
const rememberKey='qc-remember'
const storage={
 getItem:(name:string)=>localStorage.getItem(name)??sessionStorage.getItem(name),
 setItem:(name:string,value:string)=>(localStorage.getItem(rememberKey)==='no'?sessionStorage:localStorage).setItem(name,value),
 removeItem:(name:string)=>{localStorage.removeItem(name);sessionStorage.removeItem(name)}
}
export const rememberSession=(remember:boolean)=>localStorage.setItem(rememberKey,remember?'yes':'no')
export const db=configured?createClient(url,key,{auth:{storage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null
export function client(){if(!db) throw new Error('Konfigurasi Supabase belum tersedia.');return db}
export async function rows<T>(table:string,company:string) {
 const results:T[]=[]
 for(let offset=0;;offset+=250){
  const query=client().from(table).select('*').eq('company_id',company)
  if(table==='products')query.order('product_code',{ascending:true})
  const {data,error}=await query.order('id').range(offset,offset+249)
  if(error) throw error
  results.push(...data as T[])
  if(data.length<250) return results
 }
}
export async function save(table:string,company:string,values:Record<string,unknown>,id?:string){
 const scoped=client().from(table)
 const query=id?scoped.update(values).eq('company_id',company).eq('id',id):scoped.insert({...values,company_id:company})
 const {error}=await query.select('id').single()
 if(error) throw error
}
export const errorText=(error:unknown)=>error&&typeof error==='object'&&'message' in error?String(error.message):'Operasi gagal. Silakan coba lagi.'

export async function deleteRecord(table:'upload_records'|'company_accounts',company:string,id:string){
 const {data,error}=await client().from(table).delete().eq('company_id',company).eq('id',id).select('id')
 if(error)throw error
 if(data.length!==1)throw new Error('Data sudah dihapus atau izin hapus tidak tersedia.')
}

export async function removeImageWork(company:string,product:string,asset:string|null,reset:boolean){
 const {error}=await client().rpc('qc_remove_image_work',{workspace:company,product,asset,expect_reset:reset})
 if(error)throw error
}

export async function clearWorkNote(table:'products'|'upload_records',company:string,id:string,previous:string){
 const {data,error}=await client().from(table).update({notes:''}).eq('company_id',company).eq('id',id).eq('notes',previous).select('id')
 if(error)throw error
 if(data.length!==1)throw new Error('Catatan telah berubah atau aksesnya tidak tersedia. Muat ulang sebelum mencoba lagi.')
}

export async function setProductArchived(company:string,id:string,archive:boolean){
 const scoped=client().from('products').update({archived_at:archive?new Date().toISOString():null}).eq('company_id',company).eq('id',id)
 const {data,error}=await (archive?scoped.is('archived_at',null):scoped.not('archived_at','is',null)).select('id')
 if(error)throw error
 if(data.length!==1)throw new Error('Status produk sudah berubah atau izin tidak tersedia.')
}

