import { z } from 'zod'
export const design = ['not_started','in_progress','done','revision','quantity_mismatch'] as const
export const upload = ['not_started','in_progress','ready','review','done','revision','quantity_mismatch'] as const
export const labels: Record<string,string> = {not_started:'Belum dikerjakan',in_progress:'On Progress',done:'Done',revision:'Perlu Revisi',quantity_mismatch:'Jumlah Tidak Sesuai',ready:'Ready Upload',review:'Pending QC',active:'Aktif',inactive:'Nonaktif',needs_verification:'Perlu verifikasi',restricted:'Terbatas'}
export const http = z.url({protocol:/^https?$/})
export const optionalUrl = z.union([http,z.literal('')]).transform(value => value || null)
export const productInput = z.object({
 name:z.string().trim().min(1), product_code:z.string().trim().min(1), category_id:z.uuid(),
 subcategory_id:z.string().transform(v=>v||null).pipe(z.uuid().nullable()),
 source_url:optionalUrl, notes:z.string(), design_status:z.enum(design), title_status:z.enum(design), upload_status:z.enum(upload)
})
export type Product = z.output<typeof productInput> & {id:string;company_id:string;created_at:string;sort_order?:number|null;archived_at?:string|null;assigned_to:string|null;design_notes?:string|null;design_completed_at?:string|null;design_pic_name?:string|null;title_pic_name?:string|null;upload_pic_name?:string|null;design_deadline?:string|null;title_deadline?:string|null;upload_deadline?:string|null}
export type Company = {
 id:string;code:string;name:string;description:string|null;created_at:string
 logo_url?:string|null;contact_info?:string|null;address?:string|null;website_url?:string|null
 operational_info?:string|null;internal_notes?:string|null
}
export type Category = {id:string;name:string;company_id:string;category_id?:string}
export type ImageAsset = {id:string;product_id:string;asset_type:string;label:string;url:string;revision:number;created_by:string;created_at:string}
export type UploadRecord = {id:string;product_id:string;platform:string;status:string;quantity:number;csv_url:string|null;proof_url:string|null;uploaded_at:string|null;notes:string|null;created_by:string;created_at:string}
export type Account = {id:string;platform:string;login_url:string|null;username:string;access_owner:string|null;vault_reference:string|null;status:string;verified_at:string|null;notes:string|null}
export type Activity = {id:string;actor_id:string|null;entity:string;entity_id:string;action:string;created_at:string}
export type Role = 'admin'|'manager'|'staff'
export const doneQuantity = (rows: Pick<UploadRecord,'status'|'quantity'>[]) => rows.reduce((sum,row)=>sum+(row.status==='done'?row.quantity:0),0)
export const safeLink = (url:unknown) => http.safeParse(url).data
export const csvCell = (value:unknown) => {
 const raw=String(value??'')
 return '"'+(/^[\s]*[=+\-@]|^[\t\r\n]/.test(raw) ? "'"+raw : raw).replaceAll('"','""')+'"'
}
export const dateText = (value?:string|null) => value ? new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(value)) : '—'
export const periodMatch = (stamp:string|null,from:string,to:string) => {
 if(!from&&!to) return true
 if(!stamp) return false
 const day=new Date(new Date(stamp).getTime()+7*3600000).toISOString().slice(0,10)
 return (!from||day>=from)&&(!to||day<=to)
}

