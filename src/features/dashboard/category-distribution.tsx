import {useId} from 'react'
import {Empty} from '../../components/ui'
import type {Category,Product} from '../../lib/domain'
import './category-distribution.css'

const integer = new Intl.NumberFormat('id-ID')
const percentage = new Intl.NumberFormat('id-ID',{style:'percent',maximumFractionDigits:2})

type Props = {
 categories: Pick<Category,'id'|'name'>[]
 products: Pick<Product,'category_id'>[]
}

export function CategoryDistribution({categories,products}:Props){
 const titleId=useId()
 const totals=new Map<string,number>()
 for(const product of products){
  totals.set(product.category_id,(totals.get(product.category_id)??0)+1)
 }

 return <section className="panel category-distribution" aria-labelledby={titleId}>
  <h3 id={titleId}>Distribusi kategori</h3>
  <dl className="category-distribution-summary">
   <div><dt>Total jenis produk</dt><dd>{integer.format(products.length)}</dd></div>
   <div><dt>Total kategori</dt><dd>{integer.format(categories.length)}</dd></div>
  </dl>
  {categories.length===0?<Empty text="Belum ada kategori di workspace ini."/>:<ol className="category-distribution-list">
   {categories.map((category,index)=>{
    const count=totals.get(category.id)??0
    const share=products.length?count/products.length:0
    const percent=percentage.format(share)
    const tooltipId=titleId+'-'+index

    return <li key={category.id} className="category-distribution-row" tabIndex={0} aria-describedby={tooltipId}>
     <span className="category-distribution-rank" aria-hidden="true">{index+1}</span>
     <div className="category-distribution-body">
      <div className="category-distribution-label">
       <span>{category.name}</span>
       <span className="category-distribution-values"><strong>{integer.format(count)}</strong><small>{percent}</small></span>
      </div>
      <div className="category-distribution-track" aria-hidden="true">
       <div className="category-distribution-fill" style={{width:share*100+'%'}}/>
      </div>
     </div>
     <span className="category-distribution-tooltip" id={tooltipId} role="tooltip">
      {integer.format(count)} dari {integer.format(products.length)} jenis produk ({percent})
     </span>
    </li>
   })}
  </ol>}
 </section>
}
