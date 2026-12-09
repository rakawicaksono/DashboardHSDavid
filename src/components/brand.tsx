export function BrandMark(){
 return <img className="brand-mark" src={import.meta.env.BASE_URL+'favicon.svg'} width={36} height={36} alt=""/>
}

export function BrandLoading({label}:{label:string}){
 return <div className="brand-loading" role="status"><BrandMark/><span>{label}</span></div>
}
