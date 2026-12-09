import assert from 'node:assert/strict'
import {test} from 'node:test'
import {canonicalProducts,compareAssetLabels,groupedProducts,groupRecords,orderTaxonomy} from '../src/services/catalog'

const rows=[
 {id:'a',category_id:'cat2',subcategory_id:null,product_code:'PMP-0003',name:'Nama sama'},
 {id:'z',category_id:'cat1',subcategory_id:'sub1',product_code:'PMP-0001',name:'Nama sama'},
 {id:'b',category_id:'cat2',subcategory_id:'sub2',product_code:'PMP-0002',name:'Produk'},
 {id:'c',category_id:'cat1',subcategory_id:'sub3',product_code:'PMP-0004',name:'Produk'}
]

test('canonical PMP ordering uses product codes and retains products with identical names',()=>{
 const sorted=canonicalProducts(rows,'PMP')
 assert.deepEqual(sorted.map(row=>row.id),['z','b','a','c'])
 assert.equal(sorted.filter(row=>row.name==='Nama sama').length,2)
})

test('filtered grouping retains first occurrence from the unfiltered catalog and preserves null',()=>{
 const sorted=canonicalProducts(rows,'PMP')
 const groups=groupedProducts(sorted.filter(row=>row.id!=='z'),sorted)
 assert.deepEqual(groups.map(group=>group.id),['cat1','cat2'])
 assert.deepEqual(groups[1].sections.map(section=>section.id),['sub2',null])
 const categories=[{id:'cat2',name:'A',company_id:'PMP'},{id:'cat1',name:'Z',company_id:'PMP'}]
 assert.deepEqual(orderTaxonomy(categories,sorted,'category_id').map(row=>row.id),['cat1','cat2'])
})

test('other workspaces honor an explicit position and use natural code order for missing positions',()=>{
 const products=[{product_code:'Q-10'},{product_code:'Q-2'},{product_code:'Z-1',sort_order:1}]
 assert.deepEqual(canonicalProducts(products,'OTHER').map(row=>row.product_code),['Z-1','Q-2','Q-10'])
 assert.deepEqual(canonicalProducts(products,'PMP').map(row=>row.product_code),['Q-2','Q-10','Z-1'])
})

test('asset parts sort numerically and joining archives retains products with no records',()=>{
 assert.deepEqual(['Part 10','Part 2','Part 1'].sort(compareAssetLabels),['Part 1','Part 2','Part 10'])
 const records=groupRecords([{product_id:'b',id:'archive'}])
 assert.deepEqual(canonicalProducts(rows,'PMP').map(row=>records.get(row.id)?.length??0),[0,1,0,0])
})

