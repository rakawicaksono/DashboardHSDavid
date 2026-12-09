-- Run with a read-authorized session. Each check returns a boolean named passed.
begin read only;
with workspace as (
 select id from public.companies where code = 'PMP'
), catalog as (
 select p.* from public.products p join workspace w on w.id = p.company_id
), expected_categories(position, name, total) as (
 values (1,'HEWAN DAN TERNAK',28),(2,'MATERIAL DASAR UTAMA',90),
 (3,'MATERIAL OLAHAN UTAMA',132),(4,'PAKAIAN DAN AKSESORIS LAKI LAKI',48),
 (5,'PAKAIAN DAN AKSESORIS PEREMPUAN',71),(6,'PERIKANAN',46),(7,'PERKAKAS',69),
 (8,'PESAWAT ANGKAT',40),(9,'PESAWAT ANGKUT',12),(10,'PESAWAT TENAGA DAN PRODUKSI',3),
 (11,'PESAWAT/PERALATAN KONTRUKSI LAINNYA',85),(12,'TANAMAN DAN SARANA PENDUKUNG',57)
), actual_categories as (
 select row_number() over (order by min(p.product_code)) as position, c.name, count(*) as total
 from catalog p join public.categories c on c.id = p.category_id and c.company_id = p.company_id
 group by c.id,c.name
), expected_products(position, name) as (
 values (1,'Embrio Impor'),(2,'Semen Beku Impor'),(3,'Hewan Anjing'),
 (4,'Obat Hewan dan Ternak Produk Jadi'),(5,'Obat Hewan dan Ternak Bahan Baku'),
 (6,'Vaksin Hewan dan Ternak'),(7,'Vitamin Hewan dan Ternak'),(8,'Obat Hewan dan Ternak Lainnya'),
 (677,'Pupuk Organik Cair'),(678,'Pupuk Organik Padat'),(679,'Pupuk Organik Granul'),
 (680,'Pupuk Organik Remah'),(681,'Pupuk Organik Lainnya')
)
select 'Jumlah workspace PMP' as check_name, count(*) = 1 as passed from workspace
union all select '681 produk',count(*) = 681 from catalog
union all select '12 kategori',count(*) = 12 from public.categories where company_id in (select id from workspace)
union all select '105 subkategori',count(*) = 105 from public.subcategories where company_id in (select id from workspace)
union all select 'Urutan kode PMP-0001 sampai PMP-0681',
 (select array_agg(product_code::text order by product_code) from catalog)
 = array(select 'PMP-' || lpad(n::text,4,'0') from generate_series(1,681) n)
union all select 'Urutan dan jumlah per kategori',not exists (
 select 1 from expected_categories e full join actual_categories a using(position)
 where (e.name,e.total) is distinct from (a.name,a.total)
)
union all select 'Delapan produk awal dan lima produk akhir',not exists (
 select 1 from expected_products e
 left join catalog p on p.product_code = 'PMP-' || lpad(e.position::text,4,'0')
 where lower(trim(p.name)) is distinct from lower(e.name)
)
union all select 'Slag Nikel satu-satunya tanpa subkategori',
 count(*) = 1 and coalesce(bool_and(lower(trim(p.name)) = 'slag nikel' and c.name = 'MATERIAL OLAHAN UTAMA'),false)
 from catalog p left join public.categories c on c.id = p.category_id and c.company_id = p.company_id
 where p.subcategory_id is null
union all select 'RLS aktif untuk katalog dan arsip',count(*) = 6 and coalesce(bool_and(c.relrowsecurity),false)
 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relname in ('products','categories','subcategories','image_assets','upload_records','company_members');
rollback;

