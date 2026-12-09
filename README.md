# QC Central

QC Central menyediakan dashboard tugas PKL publik baca-saja khusus workspace PMP. Login admin di kanan atas membuka workspace operasional; akun non-admin tidak dapat masuk ke aplikasi. React, TypeScript, Vite, Tailwind CSS, dan Supabase.

## Menjalankan di Windows

Gunakan Node.js 22.12 atau lebih baru.

```powershell
Copy-Item .env.example .env.local
npm.cmd ci
npm.cmd run dev
```

Isi `VITE_SUPABASE_PUBLISHABLE_KEY` dengan key `sb_publishable_...` dari proyek QC Central sebelum menjalankan Vite. Buka alamat yang ditampilkan Vite. Gunakan akun administrator yang sudah dibuat. Pengguna baru dikelola oleh pihak berwenang melalui Supabase Auth.

Di Supabase Auth, nonaktifkan registrasi publik, tetapkan Site URL ke domain aplikasi, dan tambahkan `http://localhost:5173/reset-password` dan `https://DOMAIN-APLIKASI/reset-password` ke Redirect URLs. Gunakan URL origin yang sama saat membuka website. Opsi Ingat sesi menyimpan sesi Supabase untuk penggunaan berikutnya. Sesi tanpa opsi itu disimpan untuk tab yang sama. Dashboard tugas PKL di beranda bersifat publik; hanya akun admin yang dapat membuka workspace operasional.

## Pemeriksaan lokal

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

Integrasi produksi harus diuji dengan sesi admin, manager, dan staff pada dua workspace. Periksa CRUD sesuai peran, penolakan akses silang melalui Supabase, penolakan akun perusahaan untuk manager/staff, reset sandi, dan konsistensi jumlah PMP (681 jenis produk, 12 kategori, 105 subkategori). Periksa juga satu jenis produk tanpa subkategori. Aplikasi mengambil data melalui query berskala workspace dalam halaman 250 baris, kemudian memfilter dan memaginasi tampilan di browser.

## SQL untuk review pemilik

Supabase menolak akses inspeksi proyek di sesi pengerjaan. Skema kode mengikuti brief. Inventarisasi tipe kolom aktual, unique constraints, foreign keys, RLS, grants, serta trigger audit di proyek sebelum memakai berkas SQL. Jalankan di branch atau staging terlebih dahulu. Perubahan berikut disiapkan untuk review dan penerapan oleh pemilik proyek.

| File | Dampak |
| --- | --- |
| `202612080001_workspace_people.sql` | Menyediakan nama dan UUID anggota workspace melalui RPC. Data dibatasi ke workspace yang diikuti pemanggil. Mengaktifkan pilihan PIC berdasarkan keanggotaan. |
| `202612080002_company_extensions.sql` | Menambah kolom opsional logo, kontak, alamat, website, operasi, catatan internal. Pemilik dapat mengisi kolom melalui Supabase dan profil akan menampilkan nilai yang tersedia. |
| `202612080003_batch_sync.sql` | Menyelaraskan status produk saat batch INAPROC ditambahkan atau diubah. Perlu file 001 dan review trigger yang aktif. Prioritas done, revision, review, ready, in_progress, lalu not_started. |
| `202612080004_workflow_history.sql` | Menyiapkan histori tahap, timestamp, dan assignment tanpa membuat progres historis. Periksa unique constraint keanggotaan dan kebijakan SELECT anggota sebelum penerapan. UI MVP masih menggunakan status produk. |
| `202612080005_image_revision_history.sql` | Menyimpan versi link terdahulu saat aset diubah, dengan akses baca mengikuti RLS aset induk. Dialog Revisi menampilkan histori baru setelah migration 001 dan 005 diterapkan. |
| `202612080011_public_intern_dashboard.sql` | Menyimpan PIC dan tenggat per tahap serta menyediakan RPC publik baca-saja khusus nama produk, nama panggilan PKL, tahap, status, dan tenggat dari workspace PMP. Perlu migration 007 dan 010. |

Pastikan RLS menegakkan akses per perusahaan di seluruh tabel. Staff hanya boleh menulis arsip dengan `created_by = auth.uid()` untuk produk yang masih ditugaskan kepadanya, pada baris lama dan baru. Pastikan relasi produk, kategori, subkategori dan assignment tidak dapat menunjuk workspace lain. Verifikasi kode produk unik per perusahaan untuk mencegah duplikasi antar impor paralel. Aplikasi memakai audit database yang sudah ada dan jumlah item dari kuantitas batch berstatus done. Periode memakai WIB untuk tanggal batch dan log. Status produk merupakan snapshot saat laporan dibuat. PDF tersedia melalui dialog Cetak / Simpan PDF browser.

Dashboard PKL publik menampilkan nama produk, nama panggilan PKL, tahap, status, dan tenggat untuk tugas aktif di workspace PMP. Ia menggunakan RPC baca-saja yang tidak membuka tabel produk, catatan internal, arsip, maupun informasi akun perusahaan.

## Dashboard tugas PKL

1. Jalankan `database/checks/intern_dashboard_preflight.sql` di Supabase SQL Editor staging. Pastikan ada tepat satu workspace PMP, RLS aktif pada `products` dan `companies`, serta migrasi 007 dan 010 tersedia.
2. Tinjau lalu jalankan `database/migrations/202612080011_public_intern_dashboard.sql` setelah 007 dan 010. RPC publik hanya mengembalikan tugas yang memiliki nama panggilan PIC dan tidak mengubah akses tabel langsung.
3. Deploy aplikasi setelah migrasi. Admin memilih workspace PMP lalu mengatur PIC dan tenggat melalui **Tugas PKL**. Status mengikuti status tahap produk yang sudah ada.
4. Uji dashboard tanpa login, penolakan login manager/staff, login admin, serta pastikan hanya kolom yang disepakati tampil. Jalankan pemeriksaan ini di staging sebelum produksi.

Workflow independen untuk scraping, download gambar, edit CSV, serta histori perubahan tahap memerlukan penggunaan tabel tahap dan implementasi editor lanjutan. MVP menampilkan status desain, judul, dan upload, nomor revisi aset terbaru, dan audit entitas. Versi lama sebelum trigger pencatatan aktif tidak dapat dibangun dari nomor revisi yang ada. Penyimpanan menggunakan tautan yang divalidasi dan sistem mencatat unggahan INAPROC yang dilakukan tim.

## Cloudflare Pages

1. Hubungkan repositori pada proyek Cloudflare Pages. Pilih preset Vite.
2. Gunakan build command `npm run build` dan output directory `dist`. Atur Node versi 22.12 atau lebih baru.
3. Tambahkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` ke environment build. Vite menyematkan keduanya ke frontend.
4. Deploy. `public/_redirects` menyiapkan fallback SPA untuk rute seperti `/products/:id` dan `/reset-password`.
5. Daftarkan domain deployment dan jalur reset di Supabase Auth. Jalankan pemeriksaan integrasi dengan ketiga peran sebelum membagikan URL.

Referensi: [Supabase Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Cloudflare Pages SPA routing](https://developers.cloudflare.com/pages/configuration/serving-pages/).



## Urutan katalog

PMP menggunakan urutan `product_code` dari sumber. Kategori dan subkategori mengikuti kemunculan pertama di katalog lengkap. Tampilan grup memulai dengan kategori tertutup, lalu menampilkan maksimal delapan produk per subkategori saat pertama dibuka. Gunakan Table View untuk melihat urutan produk datar dan Reset urutan untuk membatalkan sortir kolom.

Workspace lain dapat menggunakan posisi eksplisit `sort_order` melalui migration opsional `202612080006_product_sort_order.sql`. Posisi baru dikelola oleh pemilik data. Produk tanpa posisi muncul sesudah posisi eksplisit, berdasarkan urutan alami kode produk. Migrasi tidak mengisi atau mengubah posisi katalog yang sudah ada.

Jalankan `database/checks/pmp_catalog_order.sql` sebagai pemeriksaan baca-saja dengan akses katalog PMP yang sah. Skrip memeriksa 681 kode berurutan, kategori dan jumlah per kategori, subkategori, Slag Nikel, produk pembuka dan penutup, dan status RLS tabel terkait. Pemeriksaan status RLS melengkapi pengujian izin per pengguna dan workspace.

## Hapus data dan arsip produk

1. Di staging, jalankan `database/checks/data_management_preflight.sql` melalui Supabase SQL Editor. Cocokkan tipe kolom, foreign key, grants, kebijakan baca dan tulis, serta trigger audit. Pastikan UPDATE produk dibatasi admin dan UPDATE batch untuk staff dibatasi ke batch miliknya pada produk yang ditugaskan. Periksa trigger audit yang sudah ada agar audit tidak menyalin isi catatan, URL, atau data akun.
2. Sebagai pemilik proyek, jalankan seluruh isi `database/migrations/202612080007_data_management.sql` di SQL Editor. Migrasi ini transaksional dan tidak menghapus data lama. Jalankan di produksi setelah verifikasi staging.
3. Jika perusahaan secara eksplisit mengizinkan staff menghapus aset milik sendiri, pemilik proyek dapat menjalankan `insert into qc_private.staff_image_delete_workspaces (company_id) values ('UUID_PERUSAHAAN'::uuid);`. Cabut opsi melalui `delete from qc_private.staff_image_delete_workspaces where company_id = 'UUID_PERUSAHAAN'::uuid;`. Default setiap workspace adalah nonaktif.
4. Uji dengan akun admin, staff, dan manager di dua workspace. Pastikan admin dapat mengarsipkan dan memulihkan produk, menghapus batch dan akun, dan menghapus satu aset tanpa memengaruhi part lain. Pastikan staff hanya dapat menghapus aset sendiri pada produk yang ditugaskan jika opsi diaktifkan. Verifikasi penolakan lintas perusahaan, satu jejak audit per tindakan, dan status upload setelah batch terakhir dihapus.

Admin dapat membuka kembali produk melalui **Produk arsip** di Master Produk. Riwayat terkait tetap tersimpan. Penghapusan aset membuang referensi dan versi revisi QC Central jika tabel revisi sudah tersedia. Penghapusan batch mengurangi rekap, dan untuk INAPROC status produk dihitung ulang dari batch yang tersisa. Catatan dihapus dengan mengosongkan kolom catatan, tanpa menghapus produk atau batch. Audit mencatat ID dan aksi tabel, menggunakan UPDATE untuk arsip, pulihkan, dan pengosongan catatan.

## Progress pekerjaan

- Status desain, edit judul, dan upload keseluruhan disimpan pada produk. Status batch, jumlah, tanggal, tautan, dan catatan batch tetap berada di riwayat upload. Perubahan status produk tidak membuat batch.
- Admin mengubah status dengan menekan badge. Kontrol progress juga tersedia di Arsip Gambar dan Arsip Upload. Manager tetap read-only.

Jalankan `database/checks/work_progress_preflight.sql` dalam Supabase SQL Editor di staging. Tinjau tipe kolom, CHECK constraint, kebijakan UPDATE produk, dan trigger sinkronisasi khusus. Migrasi 009 menghentikan penerapan pada CHECK multi-kolom yang mengacu ke status agar kondisi bisnis dapat ditinjau secara manual.

Jalankan kedua migrasi sebagai dua eksekusi terpisah dan berurutan melalui SQL Editor:

1. `202612080008_work_progress_enum.sql` menambah nilai enum bila dibutuhkan. Tunggu commit sebelum melanjutkan.
2. `202612080009_work_progress.sql` memperluas CHECK satu kolom bila diperlukan, menambah PIC per tahap, mengganti trigger sinkronisasi batch bawaan 003/007, dan mengaktifkan opsi baru di UI. Kolom dan kebijakan arsip, penghapusan, dan audit 007 tetap digunakan. Tidak ada backfill atau pembuatan batch.

Untuk INAPROC, perubahan batch menghitung kembali status keseluruhan dalam urutan prioritas: Jumlah Tidak Sesuai, Done, Perlu Revisi, Pending QC, Ready Upload, On Progress, lalu Belum Dikerjakan. Perubahan status produk secara manual tetap tersimpan sampai perubahan batch berikutnya. Setelah uji akun admin, staff, dan manager di staging, ulangi penerapan pada produksi dan jalankan `database/checks/pmp_catalog_order.sql` untuk memeriksa katalog PMP.
Daftar anggota workspace dari migrasi 001 tetap dipakai untuk nama pengguna di Activity Log.

## Reset pekerjaan gambar

1. Jalankan `database/checks/image_work_reset_preflight.sql` di Supabase SQL Editor staging. Periksa kolom timestamp desain dan relasi revisi serta pastikan migrasi 007 tersedia. Migrasi 010 memakai aturan admin dan opsi hapus aset staff dari 007.
2. Jalankan `database/migrations/202612080010_manual_pic_image_reset.sql` di staging. Deploy versi aplikasi ini bersama migrasi karena hapus link gambar memakai RPC baru. Hapus batch, hapus akun, dan arsip produk tetap memakai alur 007.
3. Uji penghapusan link biasa, link terakhir, reset penuh, penolakan lintas workspace, dan audit dengan akun yang berbeda. Setelah staging lulus, ulangi di produksi dan periksa katalog melalui `database/checks/pmp_catalog_order.sql`.

Tampilan, formulir, dan ekspor tidak memakai PIC. Kolom assignment dan field lama tetap di database untuk kompatibilitas dan otorisasi. Catatan umum produk tetap berada di products.notes.

Reset penuh tersedia untuk admin. Staff yang mendapat izin hapus aset sendiri dari migrasi 007 dapat menghapus link miliknya dan memicu reset jika itu link terakhir. RPC memeriksa kembali kondisi terakhir, menghapus referensi dan revisi internal, mereset status, lalu menulis audit dalam satu transaksi. Kolom `design_completed_at` dan `design_done_at` ikut dikosongkan bila tersedia sebagai timestamp nullable. Jika skema live memakai nama timestamp berbeda, tinjau migrasi agar kolom itu ikut direset.
