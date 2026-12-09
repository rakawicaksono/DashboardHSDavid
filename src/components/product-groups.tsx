import {useMemo,useState,type ReactNode} from 'react'
import {ChevronRight,FolderTree} from 'lucide-react'
import {groupedProducts,type Position} from '../services/catalog'
import {Empty} from './ui'

type Props<T extends Position> = {
 rows:T[];canonical:Position[];category:(id:string)=>string;subcategory:(id:string|null)=>string
 searching?:boolean;render:(row:T)=>ReactNode
}

export function ProductGroups<T extends Position>({rows,canonical,category,subcategory,searching=false,render}:Props<T>){
 const groups=useMemo(()=>groupedProducts(rows,canonical),[rows,canonical])
 const [baseline,setBaseline]=useState<'auto'|'all'|'none'>('auto')
 const [overrides,setOverrides]=useState<Record<string,boolean>>({})
 const [limits,setLimits]=useState<Record<string,number>>({})
 const defaultOpen=baseline==='all'||baseline==='auto'&&searching
 const isOpen=(key:string)=>overrides[key]??defaultOpen
 const flip=(key:string)=>setOverrides(old=>({...old,[key]:!(old[key]??defaultOpen)}))
 function setAll(value:'all'|'none'){setBaseline(value);setOverrides({})}
 if(!groups.length)return <Empty text="Tidak ada produk yang cocok dengan filter."/>
 return <div className="catalog-groups">
 <div className="group-tools"><span>{rows.length.toLocaleString('id-ID')} produk · {groups.length} kategori</span><div className="actions"><button onClick={()=>setAll('all')}>Buka semua</button><button onClick={()=>setAll('none')}>Tutup semua</button></div></div>
 {groups.map(group=>{
  const key='category:'+group.id
  const open=isOpen(key)
  return <section key={group.id} className="product-group">
  <h2><button className="group-heading" aria-expanded={open} onClick={()=>flip(key)}><ChevronRight size={15}/><FolderTree size={17}/><span>{category(group.id)}</span><small>{group.sections.reduce((sum,section)=>sum+section.rows.length,0)} produk</small></button></h2>
  {open&&<div className="group-body">{group.sections.map(section=>{
   const sectionKey=group.id+':'+section.id
   const expanded=isOpen(sectionKey)
   const limit=limits[sectionKey]??8
   return <section key={sectionKey} className="product-section"><h3><button className="section-heading" aria-expanded={expanded} onClick={()=>flip(sectionKey)}><ChevronRight size={15}/><span>{subcategory(section.id)}</span><small>{section.rows.length} produk</small></button></h3>
    {expanded&&<div className="group-body">{section.rows.slice(0,limit).map(row=><div key={row.id} className="product-group-row">{render(row)}</div>)}{section.rows.length>limit&&<button className="more-products" onClick={()=>setLimits(old=>({...old,[sectionKey]:limit+16}))}>Tampilkan produk berikutnya ({section.rows.length-limit})</button>}</div>}
   </section>
  })}</div>}
  </section>
 })}
 </div>
}

