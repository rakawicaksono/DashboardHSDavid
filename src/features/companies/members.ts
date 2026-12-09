import {useQuery} from '@tanstack/react-query'
import {useWorkspace} from '../../app/workspace'
import {client} from '../../services/database'
type Member={id:string;name:string}
export function useMembers(){
 const {company,userId}=useWorkspace()
 return useQuery({queryKey:['company',userId,company.id,'members'],queryFn:async()=>{
  const {data,error}=await client().rpc('qc_workspace_people',{workspace:company.id})
  if(error?.code==='PGRST202')return [] as Member[]
  if(error)throw error
  return data as Member[]
 }})
}
export function memberName(members:Member[]|undefined,id:string){return members?.find(member=>member.id===id)?.name??id}

