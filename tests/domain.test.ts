import assert from 'node:assert/strict'
import {test} from 'node:test'
import {csvCell,design,doneQuantity,labels,periodMatch,productInput,safeLink,upload} from '../src/lib/domain'

test('quantity mismatch is available across work stages and does not count as completed upload',()=>{
 assert.ok(design.includes('quantity_mismatch'))
 assert.ok(upload.includes('quantity_mismatch'))
 assert.equal(labels.quantity_mismatch,'Jumlah Tidak Sesuai')
 assert.equal(doneQuantity([{status:'quantity_mismatch',quantity:8},{status:'done',quantity:3}]),3)
})
test('counts only quantities from completed batches',()=>{
 assert.equal(doneQuantity([{status:'done',quantity:4},{status:'review',quantity:100},{status:'done',quantity:7}]),11)
})
test('uses Jakarta day boundaries for reporting',()=>{
 assert.equal(periodMatch('2026-12-07T17:00:00Z','2026-12-08','2026-12-08'),true)
 assert.equal(periodMatch('2026-12-07T16:59:59Z','2026-12-08','2026-12-08'),false)
 assert.equal(periodMatch(null,'2026-12-08',''),false)
})
test('allows web links and rejects executable protocols',()=>{
 assert.equal(safeLink('javascript:alert(1)'),undefined)
 assert.equal(safeLink('https://example.org/file'),'https://example.org/file')
})
test('escapes CSV formulas and quotes',()=>{
 assert.equal(csvCell(' =1+1'),'"\' =1+1"')
 assert.equal(csvCell('Part "A"'),'"Part ""A"""')
})
test('preserves products without a subcategory',()=>{
 const row=productInput.parse({name:'Produk',product_code:'P1',category_id:'12345678-1234-4234-9234-123456789abc',subcategory_id:'',source_url:'',notes:'',design_status:'not_started',title_status:'not_started',upload_status:'not_started'})
 assert.equal(row.subcategory_id,null)
 const legacyRow=productInput.parse({...row,subcategory_id:'',source_url:'',assigned_to:'12345678-1234-4234-9234-123456789abc',design_pic_name:'Nama lama'})
 assert.equal(Object.hasOwn(legacyRow,'assigned_to'),false)
 assert.equal(Object.hasOwn(legacyRow,'design_pic_name'),false)
})

