import {useEffect,useRef,type ReactNode} from 'react'
import {ExternalLink,Inbox,LoaderCircle} from 'lucide-react'
import {labels,safeLink,csvCell} from '../lib/domain'
import {errorText} from '../services/database'
export function Badge({value}:{value:string}){return <span className={'badge '+value}>{labels[value]??value}</span>}
export function Page({title,description,actions,children}:{title:string;description?:string;actions?:ReactNode;children:ReactNode}){
 return <section className="page"><header className="page-head"><div><h1>{title}</h1>{description&&<p>{description}</p>}</div><div className="actions">{actions}</div></header>{children}</section>
}
export function QueryState({queries,children}:{queries:{isPending:boolean;error:unknown;refetch:()=>unknown}[];children:ReactNode}){
 const error=queries.find(q=>q.error)
 if(error)return <div className="empty" role="alert"><p>{errorText(error.error)}</p><button onClick={()=>error.refetch()}>Coba lagi</button></div>
 if(queries.some(q=>q.isPending))return <div className="skeleton" aria-label="Memuat data"/>
 return children
}
export function Empty({text='Belum ada data untuk ditampilkan.'}:{text?:string}){return <div className="empty"><Inbox size={23}/><p>{text}</p></div>}
export function Out({url,label='Buka link'}:{url?:string|null;label?:string}){
 const href=safeLink(url)
 return href?<a className="inline-link" href={href} target="_blank" rel="noopener noreferrer">{label}<ExternalLink size={13}/></a>:<span>—</span>
}
export function Modal({title,close,children,drawer=false}:{title:string;close:()=>void;children:ReactNode;drawer?:boolean}){
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{dialog.current?.showModal()},[])
 return <dialog ref={dialog} className={drawer?'drawer':''} aria-label={title} onCancel={event=>{event.preventDefault();close()}}><header><h2>{title}</h2><button onClick={close} aria-label="Tutup">×</button></header>{children}</dialog>
}
export function Field({label,children}:{label:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>}
export function Busy({label='Simpan',busy}:{label?:string;busy:boolean}){return <button className="primary" disabled={busy}>{busy&&<LoaderCircle size={15} className="spin"/>}{label}</button>}
export function download(name:string,data:BlobPart,mime:string){
 const url=URL.createObjectURL(new Blob([data],{type:mime}))
 const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function csv(name:string,rows:unknown[][]){download(name+'.csv','\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
export async function excel(name:string,rows:unknown[][]){
 const {default:writeExcelFile}=await import('write-excel-file/browser')
 const sheet=rows.map((row,index)=>row.map(value=>({
  value:typeof value==='number'?value:String(value??''),
  ...(index===0?{fontWeight:'bold' as const,color:'#FFFFFF',backgroundColor:'#14243C'}:{})
 })))
 const columns=Array.from({length:Math.max(0,...rows.map(row=>row.length))},()=>({width:24}))
 await writeExcelFile(sheet,{columns}).toFile(name+'.xlsx')
}

