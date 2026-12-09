import {createContext,useContext,useEffect,useMemo,useState,type ReactNode} from 'react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import type {Session} from '@supabase/supabase-js'
import {client,db,rows} from '../services/database'
import type {Company,Role,Category,Product} from '../lib/domain'
import {canonicalProducts,orderTaxonomy} from '../services/catalog'
import {BrandLoading} from '../components/brand'
type Membership={company:Company;role:Role}
export function useSession(){
 const [state,set]=useState<{session:Session|null;loading:boolean;recovery:boolean}>({session:null,loading:!!db,recovery:false})
 useEffect(()=>{
  if(!db)return
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>set(previous=>({session,loading:false,recovery:event==='PASSWORD_RECOVERY'||(!!session&&previous.recovery)})))
  return ()=>subscription.unsubscribe()
 },[])
 return {...state,finishRecovery:()=>set(old=>({...old,recovery:false}))}
}
const Workspace=createContext<Membership & {userId:string;email:string;memberships:Membership[];choose:(id:string)=>void}|null>(null)
export function WorkspaceProvider({session,children}:{session:Session;children:ReactNode}){
 const storageKey='qc-workspace-'+session.user.id
 const [selected,select]=useState(()=>localStorage.getItem(storageKey))
 const query=useQuery({queryKey:['memberships',session.user.id],queryFn:async()=>{
  const {data:members,error}=await client().from('company_members').select('company_id,role').eq('user_id',session.user.id)
  if(error)throw error
  if(!members.length)return []
  const {data:companies,error:companyError}=await client().from('companies').select('*').in('id',members.map(m=>m.company_id)).order('name')
  if(companyError)throw companyError
  return (companies as Company[]).flatMap(company=>{
   const role=members.find(m=>m.company_id===company.id)?.role
   return role==='admin'||role==='manager'||role==='staff'?[{company,role} as Membership]:[]
  })
 }})
 if(query.isPending)return <div className="standalone"><BrandLoading label="Memuat workspace"/></div>
 if(query.isError)return <div className="standalone">Workspace gagal dimuat. <button onClick={()=>query.refetch()}>Coba lagi</button> <button onClick={()=>client().auth.signOut()}>Keluar</button></div>
 const memberships=query.data
 const admins=memberships.filter(m=>m.role==='admin')
 const active=admins.find(m=>m.company.id===selected)??admins.find(m=>m.company.code==='PMP')??admins[0]
 if(!active)return <div className="standalone"><h1>{memberships.length?'Login admin saja':'Akses belum diberikan'}</h1><p>{memberships.length?'Akun ini bukan admin. Gunakan akun admin untuk masuk ke workspace operasional.':'Hubungi administrator untuk mendapatkan akses workspace.'}</p><button onClick={()=>client().auth.signOut()}>Keluar</button></div>
 return <Workspace.Provider value={{...active,userId:session.user.id,email:session.user.email??'',memberships:admins,choose:id=>{localStorage.setItem(storageKey,id);select(id)}}}>{children}</Workspace.Provider>
}
export function useWorkspace(){const value=useContext(Workspace);if(!value)throw new Error('Workspace tidak tersedia');return value}
export function useRows<T>(table:string,enabled=true){
 const {company,userId}=useWorkspace()
 return useQuery({queryKey:['company',userId,company.id,table],queryFn:()=>rows<T>(table,company.id),enabled})
}
export function useRefresh(){
 const {company,userId}=useWorkspace()
 const cache=useQueryClient()
 return ()=>cache.invalidateQueries({queryKey:['company',userId,company.id]})
}
export function useDataManagement(){
 const {company,userId,role}=useWorkspace()
 const query=useQuery({queryKey:['company',userId,company.id,'data-management'],enabled:role!=='manager',queryFn:async()=>{
  const {data,error}=await client().rpc('qc_data_management',{workspace:company.id})
  if(error?.code==='PGRST202')return null
  if(error)throw error
  return data as {manage:boolean;delete_own_images:boolean}|null
 }})
 return {ready:query.data!=null,manage:role==='admin'&&query.data?.manage===true,deleteOwnImages:role==='staff'&&query.data?.delete_own_images===true}
}
export function useCatalog(scope:'active'|'archived'|'all'='active'){
 const {company}=useWorkspace()
 const productQuery=useRows<Product>('products')
 const categoryQuery=useRows<Category>('categories')
 const subcategoryQuery=useRows<Category>('subcategories')
 const ordered=useMemo(()=>productQuery.data&&canonicalProducts(productQuery.data,company.code),[productQuery.data,company.code])
 const categoryRows=useMemo(()=>categoryQuery.data&&orderTaxonomy(categoryQuery.data,ordered??[],'category_id'),[categoryQuery.data,ordered])
 const subcategoryRows=useMemo(()=>subcategoryQuery.data&&orderTaxonomy(subcategoryQuery.data,ordered??[],'subcategory_id'),[subcategoryQuery.data,ordered])
 const visible=useMemo(()=>scope==='all'?ordered:ordered?.filter(row=>Boolean(row.archived_at)===(scope==='archived')),[ordered,scope])
 const products={...productQuery,data:visible}
 const categories={...categoryQuery,data:categoryRows}
 const subcategories={...subcategoryQuery,data:subcategoryRows}
 return {products,categories,subcategories,category:(id:string|null)=>categoryRows?.find(row=>row.id===id)?.name??'—',subcategory:(id:string|null)=>id===null?'Tanpa Subkategori':subcategoryRows?.find(row=>row.id===id)?.name??'—'}
}

