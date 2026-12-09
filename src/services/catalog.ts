import type {Category,Product} from '../lib/domain'

export type Position = Pick<Product,'id'|'category_id'|'subcategory_id'>
const natural = new Intl.Collator('id',{numeric:true,sensitivity:'base'})

export function canonicalProducts<T extends {product_code:string;sort_order?:number|null}>(products:T[],companyCode:string){
 return [...products].sort((a,b)=>{
  if(companyCode!=='PMP'){
   const position=(a.sort_order??Infinity)-(b.sort_order??Infinity)
   if(position)return position
  }
  return natural.compare(a.product_code??'',b.product_code??'')
 })
}

export function orderTaxonomy(rows:Category[],products:Position[],field:'category_id'|'subcategory_id'){
 const ranks=new Map<string,number>()
 for(const [index,product] of products.entries()){
  const id=product[field]
  if(id&&!ranks.has(id))ranks.set(id,index)
 }
 return [...rows].sort((a,b)=>{
  const rank=(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity)
  return rank || natural.compare(a.name,b.name)
 })
}

export function groupedProducts<T extends Position>(rows:T[],canonical:Position[]){
 const groups=new Map<string,Map<string|null,T[]>>()
 for(const row of rows){
  const group=groups.get(row.category_id)??new Map<string|null,T[]>()
  const list=group.get(row.subcategory_id)??[]
  list.push(row)
  group.set(row.subcategory_id,list)
  groups.set(row.category_id,group)
 }
 const ordered: {id:string; sections:{id:string|null;rows:T[]}[]}[]=[]
 const seen=new Map<string,Set<string|null>>()
 const orderedById=new Map<string,(typeof ordered)[number]>()
 for(const row of canonical){
  const visible=groups.get(row.category_id)
  if(!visible)continue
  let group=orderedById.get(row.category_id)
  if(!group){
   group={id:row.category_id,sections:[]}
   ordered.push(group)
   orderedById.set(row.category_id,group)
   seen.set(row.category_id,new Set())
  }
  const list=visible.get(row.subcategory_id)
  const sections=seen.get(row.category_id)!
  if(list&&!sections.has(row.subcategory_id)){
   sections.add(row.subcategory_id)
   group.sections.push({id:row.subcategory_id,rows:list})
  }
 }
 return ordered
}

export function groupRecords<T extends {product_id:string}>(records:T[]){
 const grouped=new Map<string,T[]>()
 for(const record of records){
  const list=grouped.get(record.product_id)??[]
  list.push(record)
  grouped.set(record.product_id,list)
 }
 return grouped
}
export function partNumber(label:string){
 return Number(/^\s*part\s*(\d+)\b/i.exec(label)?.[1]??Infinity)
}
export function compareAssetLabels(a:string,b:string){return partNumber(a)-partNumber(b)||natural.compare(a,b)}

