import {useEffect,useState,type FormEvent,type ReactNode} from 'react'
import {toast} from 'sonner'
import {useRefresh,useWorkspace} from '../app/workspace'
import {errorText} from '../services/database'
import {Busy,Modal} from './ui'
export const formValues=(event:FormEvent<HTMLFormElement>)=>Object.fromEntries(new FormData(event.currentTarget).entries())
export function Editor({title,close,submit,children}:{title:string;close:()=>void;submit:(values:Record<string,FormDataEntryValue>)=>Promise<void>;children:ReactNode}){
 const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[failure,setFailure]=useState('')
 const refresh=useRefresh()
 useEffect(()=>{
  if(!dirty)return
  const warning=(event:BeforeUnloadEvent)=>event.preventDefault()
  window.addEventListener('beforeunload',warning)
  return ()=>window.removeEventListener('beforeunload',warning)
 },[dirty])
 function dismiss(){if(!busy&&(!dirty||window.confirm('Buang perubahan yang belum disimpan?')))close()}
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setFailure('')
  try{await submit(formValues(event));void refresh();toast.success('Perubahan tersimpan.');close()}
  catch(error){setFailure(errorText(error))}finally{setBusy(false)}
 }
 return <Modal title={title} close={dismiss} drawer><form onSubmit={save} onChange={()=>setDirty(true)}><fieldset disabled={busy}>{children}</fieldset>{failure&&<p role="alert" className="error">{failure}</p>}<div className="form-actions"><button type="button" onClick={dismiss} disabled={busy}>Batal</button><Busy busy={busy}/></div></form></Modal>
}
export function usePreference(name:string){
 const {company,userId}=useWorkspace()
 const key=['qc-filter',userId,company.id,name].join(':')
 const [value,setValue]=useState(()=>localStorage.getItem(key)??'')
 return [value,(next:string)=>{setValue(next);localStorage.setItem(key,next)}] as const
}

