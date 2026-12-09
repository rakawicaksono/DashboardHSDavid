import {useWorkspace} from '../../app/workspace'
import {RemoveAction} from '../../components/remove-action'
import type {Product} from '../../lib/domain'
import {setProductArchived} from '../../services/database'

export function ArchiveProduct({product}:{product:Product}){
 const {company}=useWorkspace()
 const restoring=Boolean(product.archived_at)
 return <RemoveAction name={product.name} mode={restoring?'restore':'archive'}
  impact={restoring?'Produk akan kembali ke katalog aktif dalam urutan kode aslinya.':'Produk akan keluar dari katalog aktif. Aset, catatan, batch upload, dan riwayat pekerjaan tetap dapat dibuka dari daftar produk arsip.'}
  run={()=>setProductArchived(company.id,product.id,!restoring)}/>
}

