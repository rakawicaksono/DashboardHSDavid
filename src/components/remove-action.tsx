import {useRef,useState} from 'react'
import {Archive,RotateCcw,Trash2} from 'lucide-react'
import {toast} from 'sonner'
import {useRefresh} from '../app/workspace'
import {errorText} from '../services/database'
import {Busy,Modal} from './ui'

type Props={
 name:string
 impact:string
 run:()=>Promise<void>
 mode?:'delete'|'archive'|'restore'|'reset-image'
 label?:string
}

export function RemoveAction({name,impact,run,mode='delete',label}:Props){
 const [selection,setSelection]=useState<Pick<Props,'name'|'impact'|'run'|'mode'>|null>(null)
 const [busy,setBusy]=useState(false)
 const [failure,setFailure]=useState('')
 const locked=useRef(false)
 const refresh=useRefresh()
 const actions={
  delete:{title:'Hapus data ini?',action:'Hapus',done:'Data berhasil dihapus.',icon:Trash2},
  archive:{title:'Arsipkan produk ini?',action:'Arsipkan',done:'Produk berhasil diarsipkan.',icon:Archive},
  restore:{title:'Pulihkan produk ini?',action:'Pulihkan',done:'Produk berhasil dipulihkan.',icon:RotateCcw},
  'reset-image':{title:'Hapus dan reset pekerjaan gambar?',action:'Hapus & Reset',done:'Pekerjaan gambar berhasil direset.',icon:Trash2}
 }
 const copy=actions[selection?.mode??mode]
 const Icon=actions[mode].icon

 function close(){if(!locked.current)setSelection(null)}
 async function submit(){
  if(locked.current||!selection)return
  locked.current=true
  setBusy(true)
  setFailure('')
  try{
   await selection.run()
   toast.success(copy.done)
   setSelection(null)
   void refresh()
  }catch(error){
   setFailure('Operasi gagal. '+errorText(error))
   if(error&&typeof error==='object'&&'code' in error&&error.code==='40001')void refresh()
  }finally{
   locked.current=false
   setBusy(false)
  }
 }

 return <>
  <button type="button" className={mode==='restore'?undefined:'danger-action'} onClick={()=>{setFailure('');setSelection({name,impact,run,mode})}} aria-label={(label??actions[mode].action)+' '+name}>
   <Icon size={16} aria-hidden="true"/>{label??actions[mode].action}
  </button>
  {selection&&<Modal title={copy.title} close={close}>
   <form onSubmit={event=>{event.preventDefault();void submit()}} aria-busy={busy}>
    <p><strong>{selection.name}</strong></p>
    <p>{selection.impact}</p>
    {failure&&<p className="error" role="alert">{failure}</p>}
    <div className="form-actions">
     <button type="button" autoFocus disabled={busy} onClick={close}>Batal</button>
     <Busy label={selection.mode==='reset-image'?copy.action:'Ya, '+copy.action} busy={busy}/>
    </div>
   </form>
  </Modal>}
 </>
}

