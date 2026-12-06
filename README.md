<div align="center">

# 🌳 Silsilah Keluarga — Pustaka Nasab & Pohon Keluarga Interaktif

**Sistem Manajemen, Dokumentasi, dan Visualisasi Silsilah Keluarga Antargenerasi Berbasis Web Secara Realtime**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://silsilah-keluarga-pro-edition.vercel.app/)
[![React](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=111827)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![React Flow](https://img.shields.io/badge/React_Flow-XYFlow_13-FF0072?style=for-the-badge&logo=react&logoColor=white)](https://reactflow.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%7C_Realtime_%7C_Storage-3ECF8E?style=for-the-badge&logo=supabase&logoColor=111827)](https://supabase.com/)
[![Recharts](https://img.shields.io/badge/Charts-Recharts_3-22B5BF?style=for-the-badge)](https://recharts.org/)

🌐 **Aplikasi Produksi:** [https://silsilah-keluarga-pro-edition.vercel.app/](https://silsilah-keluarga-pro-edition.vercel.app/)

</div>

---

## 📖 Ringkasan Proyek

**Silsilah Keluarga (Family Tree Management System)** adalah aplikasi web modern yang dirancang sebagai pusat dokumentasi nasab, sejarah, relasi keluarga, foto kenangan, dan arsip dokumen keluarga dari generasi ke generasi.

Aplikasi ini kini dilengkapi **sistem kontrol akses berbasis peran (RBAC)** — **Admin**, **Kepala Keluarga**, dan **Anggota / Mode Baca** — serta **pemisahan pohon keluarga per `family_id`** yang ditegakkan langsung di level **PostgreSQL Row Level Security (RLS)**, dukungan **Mode Siang & Mode Malam**, dan sinkronisasi **realtime** melalui **Supabase PostgreSQL**, **Supabase Realtime**, dan **Supabase Storage**.

---

## ✨ Fitur Utama

### 1. 📊 Dashboard Utama & Analitik Keluarga
- **8 Kartu Statistik Interaktif (Clickable KPI):** Total anggota, laki-laki, perempuan, total generasi, pasangan, anak, anggota yang masih hidup, dan anggota yang telah wafat—masing-masing dapat diklik untuk langsung memfilter daftar terkait.
- **Grafik Distribusi Generasi:** Visualisasi jumlah anggota tiap generasi menggunakan **Recharts**.
- **Ringkasan Keluarga:** Anggota terbaru, pengingat ulang tahun, daftar generasi tertua & terbaru, serta riwayat log aktivitas perubahan data secara nyata (*audit log*).

### 2. 🌿 Pohon Silsilah Interaktif (*Interactive Family Tree*)
- **Dibangun dengan React Flow (`@xyflow/react`):** Pan, zoom, *fit view*, reset tata letak, dan minimap navigasi.
- **Kartu Anggota Informatif dengan Ikon Info (`i`) Persisten:** Setiap node anggota pada bagan memiliki ikon info kecil yang selalu terlihat dan dapat diklik untuk membuka panel detail lengkap (*Side Drawer* pada desktop & *Bottom Sheet* pada perangkat seluler).
- **Navigasi Kekerabatan Langsung:** Dari panel detail, pengguna dapat mengklik kartu ayah, ibu, pasangan, anak, atau saudara kandung untuk berpindah fokus, menambah relasi cepat (*quick add*), mengedit profil langsung tanpa meninggalkan bagan, atau menghapus anggota dengan aman.
- **5 Mode Tampilan Bagan:**
  - `Lengkap` (*Full Tree*)
  - `Leluhur` (*Ancestors*)
  - `Keturunan` (*Descendants*)
  - `Pasangan` (*Couple & Children*)
  - `Per Generasi` (*Generation Focus*)
- **Kontrol Cabang & Pencarian:** Pencarian instan untuk memusatkan fokus ke anggota tertentu serta *collapse / expand* cabang keturunan.
- **Ekspor Visual:** Unduh bagan pohon silsilah menjadi **PNG**, **PDF**, atau cetak langsung (*Print*).

### 3. 👥 Manajemen Anggota Keluarga (CRUD & Direktori)
- Profil lengkap: nama lengkap, nama panggilan, jenis kelamin, tempat/tanggal lahir, status hidup/wafat (beserta tanggal & tempat wafat), agama, pendidikan, pekerjaan, alamat, telepon, email, biografi, kisah hidup, pencapaian, catatan, foto profil, serta penyesuaian generasi kustom.
- Pencarian multi-filter (berdasarkan nama, jenis kelamin, status hidup, generasi) dan **ekspor data ke Excel (`.xlsx`) / CSV**.
- **Penghapusan Aman:** Memeriksa relasi yang terhubung sebelum menghapus anggota agar struktur keluarga tetap konsisten.

### 4. 🔗 Manajemen Hubungan & Pernikahan
- Mendukung relasi **orang tua–anak** (`father`, `mother`, `parent`), **orang tua angkat** (`adoptive_parent`, `adopted_child`), **wali** (`guardian`), **saudara kandung** (`sibling`), dan **pernikahan** (`family_marriages`) lengkap dengan tanggal nikah, status (`married`, `divorced`, `widowed`, `separated`), tanggal pisah/cerai, serta dukungan beberapa pernikahan.
- **Pencegahan Siklus & Duplikat:** Validasi di sisi aplikasi dan *database trigger* PostgreSQL (`prevent_relationship_cycle`) untuk mencegah relasi melingkar.

### 5. 🧬 Struktur Generasi Otomatis
- Perhitungan level generasi otomatis berbasis graf relasi orang tua–anak.
- Penanganan cabang keluarga yang belum terhubung agar tetap tertata rapi tanpa memaksakan level generasi.
- Label generasi dapat dikustomisasi (misalnya *Buyut / Leluhur*, *Kakek & Nenek*, *Ayah & Ibu*, *Anak*, *Cucu*, *Cicit*).

### 6. 🖼️ Galeri Kenangan & Arsip Dokumen
- Unggah dan kelola foto keluarga (pernikahan, masa kecil, reuni, potret keluarga, arsip) melalui bucket publik `family-photos` & `family-gallery` serta penandaan (*tagging*) anggota terkait.
- Simpan dokumen penting keluarga (akta kelahiran, akta nikah, surat wasiat/akta, arsip foto) pada bucket privat `family-documents` dengan *Signed URL*.

### 7. 🕰️ Timeline Sejarah Keluarga
- Linimasa kronologis peristiwa penting keluarga (kelahiran, pernikahan, kelahiran anak, pendidikan, karier, perpindahan domisili, reuni, wafat) dengan filter kategori dan keterkaitan anggota.

### 8. ⚙️ Pengaturan Identitas, Logo, & Mode Tampilan
- Pengaturan nama keluarga/bani, deskripsi sejarah singkat, mode privasi (`Publik` / `Privat`), kustomisasi label generasi, serta unggah & hapus **logo/lambang keluarga** (khusus **Admin**).
- **Mode Siang & Mode Malam (*Light / Dark Mode*):** Ikon pengalih tema di bilah navigasi atas yang langsung mengubah seluruh halaman & kanvas pohon keluarga serta tersimpan di preferensi browser.

### 9. 🔐 Autentikasi Berbasis Peran, Pemisahan Keluarga, & Dashboard Admin
- **Login Admin (Kata Sandi + Email Opsional) & Akun Keluarga:** Ikon login di sebelah kiri tombol *Sinkronkan* mendukung aktivasi Admin pertama (`claim_initial_admin`), login Admin, serta login **Kepala Keluarga** & **Anggota**.
- **Dashboard Admin Eksklusif:** Kelola seluruh pohon keluarga terpisah (`family_id`), berpindah antar-pohon keluarga, menetapkan/mengganti **Kepala Keluarga**, serta membuat atau mengatur akun **Kepala Keluarga** dan **Anggota**.
- **Penegakan Hak Akses di UI & Database (RLS):**
  - **Admin:** Akses penuh seluruh keluarga, anggota, relasi, generasi, pengaturan silsilah, dan keamanan database.
  - **Kepala Keluarga:** Hanya dapat melihat & mengelola data anggota, relasi, struktur generasi, galeri, dan timeline milik keluarganya sendiri (`family_id`).
  - **Anggota / Mode Lihat:** Akses baca penuh terhadap pohon keluarganya sendiri tanpa tombol atau izin edit/hapus.

---

## 🛠️ Stack Teknologi

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend Framework** | React 19, TypeScript, Vite 8 |
| **Styling & UI** | Tailwind CSS v4, Lucide React |
| **Visualisasi Graf** | `@xyflow/react` (React Flow v13) |
| **Visualisasi Grafik** | Recharts v3 |
| **Database & Backend** | Supabase PostgreSQL + Row Level Security (RLS) |
| **Sinkronisasi Realtime** | Supabase Realtime (`postgres_changes` WebSocket + auto-recovery) |
| **Penyimpanan Media** | Supabase Storage (`family-photos`, `family-gallery`, `family-documents`) |
| **Ekspor Dokumen** | `html-to-image`, `jspdf`, `xlsx` |
| **Hosting & Deployment** | Vercel (Static SPA + Edge CDN Caching) |

---

## 📁 Struktur Direktori

```text
.
├── .env.example                          # Template variabel environment lokal & Vercel
├── index.html                            # Entry HTML, Google Fonts, & metadata SEO/OG
├── metadata.json                         # Metadata identitas aplikasi
├── package.json                          # Dependensi & skrip NPM
├── vercel.json                           # Konfigurasi routing SPA, header cache, & build env Vercel
├── vite.config.ts                        # Konfigurasi Vite, chunk splitting, & normalisasi env Supabase
├── supabase/
│   └── migrations/
│       └── 001_family_tree_schema.sql    # Skrip SQL terpadu (tabel, trigger, RLS, Realtime, Storage)
└── src/
    ├── App.tsx                           # Root komponen & orkestrasi navigasi 8 halaman + modal
    ├── main.tsx                          # Bootstrap React DOM
    ├── index.css                         # Konfigurasi Tailwind CSS v4 & tipografi
    ├── hooks/
    │   └── useFamilyData.ts              # Fetch dataset, state global, & sinkronisasi Supabase Realtime
    ├── lib/
    │   └── supabase.ts                   # Inisialisasi Supabase Client, normalisasi URL, & parser error
    ├── types/
    │   └── family.ts                     # Definisi tipe TypeScript seluruh entitas keluarga
    ├── services/
    │   ├── familyService.ts              # CRUD anggota, pengaturan keluarga, & audit log
    │   ├── relationshipService.ts        # CRUD relasi, pernikahan, & penghapusan aman
    │   ├── galleryService.ts             # CRUD galeri foto, dokumen, & timeline peristiwa
    │   └── storageService.ts             # Validasi MIME/ukuran & upload file ke Supabase Storage
    ├── utils/
    │   ├── formatters.ts                 # Pemformatan tanggal, usia, dan validasi URL aman (isSafeHttpUrl)
    │   ├── kinship.ts                    # Kalkulasi graf kekerabatan & generasi otomatis
    │   ├── treeLayout.ts                 # Tata letak hierarkis node & edge untuk React Flow
    │   └── exportUtils.ts                # Ekspor bagan ke PNG/PDF & direktori ke Excel/CSV
    ├── components/
    │   ├── family-tree/
    │   │   ├── FamilyNode.tsx            # Custom node React Flow dengan ikon Info persisten
    │   │   ├── FamilyTree.tsx            # Kanvas interaktif pohon silsilah
    │   │   ├── MemberInfoDrawer.tsx      # Side Drawer (desktop) / Bottom Sheet (mobile) detail anggota
    │   │   └── TreeControls.tsx          # Toolbar pencarian, filter mode tampilan, zoom, & ekspor
    │   ├── layout/
    │   │   ├── AppShell.tsx              # Layout sidebar responsif, logo keluarga, & toast notifikasi
    │   │   ├── ConfirmModal.tsx          # Dialog konfirmasi penghapusan anggota aman
    │   │   └── SetupNotice.tsx           # Panduan interaktif konfigurasi env & skrip RLS Supabase
    │   └── members/
    │       ├── MemberDetailModal.tsx     # Modal profil lengkap, galeri, dokumen, & relasi anggota
    │       └── MemberFormModal.tsx       # Modal tambah/ubah anggota & relasi cepat
    └── pages/
        ├── Dashboard.tsx                 # Ringkasan KPI, grafik generasi, ulang tahun, & log aktivitas
        ├── FamilyTreePage.tsx            # Halaman utama visualisasi pohon silsilah
        ├── Members.tsx                   # Direktori & pencarian anggota + ekspor Excel/CSV
        ├── Relationships.tsx             # Pengelola hubungan orang tua-anak, saudara, & pernikahan
        ├── Generations.tsx               # Pengelompokan generasi otomatis & editor label
        ├── Gallery.tsx                   # Galeri foto kenangan & arsip dokumen
        ├── Timeline.tsx                  # Linimasa sejarah keluarga
        └── Settings.tsx                  # Pengaturan identitas, logo keluarga, & info keamanan RLS
```

---

## 🗄️ Skema Database, RLS, Realtime & Storage

Seluruh skema database tersedia dalam **satu skrip SQL terpadu dan idempoten** pada [`supabase/migrations/001_family_tree_schema.sql`](./supabase/migrations/001_family_tree_schema.sql) yang aman dijalankan untuk instalasi awal maupun pembaruan database tanpa operasi destruktif.

### Tabel Utama (`public`)
| Tabel | Fungsi |
| :--- | :--- |
| `families` | Master pohon keluarga terpisah (`family_id`), logo, akses publik/privat, & Kepala Keluarga |
| `family_generations` | Definisi struktur tingkat generasi per keluarga (`family_id`, `generation_number`, `label`) |
| `family_members` | Data identitas lengkap anggota keluarga per `family_id` |
| `family_relationships` | Relasi terarah dalam keluarga yang sama (`father`, `mother`, `parent`, `sibling`, `guardian`, dll.) |
| `family_marriages` | Data pernikahan & status hubungan pasangan dalam keluarga yang sama |
| `family_events` | Catatan peristiwa sejarah pada timeline keluarga per `family_id` |
| `family_event_members` | Relasi *many-to-many* antara peristiwa dan anggota keluarga |
| `family_gallery` | Metadata foto kenangan keluarga per `family_id` |
| `family_gallery_members` | Penandaan anggota yang tampil pada foto galeri |
| `family_documents` | Metadata arsip dokumen keluarga per `family_id` |
| `family_settings` | Identitas keluarga besar, URL logo, mode akses, & label generasi kustom |
| `family_activity_logs` | Log riwayat aktivitas perubahan data (`create`, `update`, `delete`) |
| `app_users` | Akun **Admin**, **Kepala Keluarga**, & **Anggota** dengan hash kata sandi `bcrypt` *(terkunci via RLS)* |
| `app_sessions` | Sesi autentikasi sementara berbasis token header `x-silsilah-token` *(terkunci via RLS)* |

### Trigger, Publikasi Realtime, & Bucket Storage
- **Trigger Keamanan (`SECURITY DEFINER`):** `set_updated_at()` dan `prevent_relationship_cycle()` (mencegah siklus keturunan melingkar di level database).
- **Publikasi Realtime:** Seluruh 10 tabel didaftarkan ke publikasi `supabase_realtime` agar setiap perubahan data langsung disinkronkan ke seluruh browser/pengguna yang aktif.
- **Bucket Storage:**
  - `family-photos` *(Publik, maks. 5 MB — JPG, PNG, WEBP, GIF)* untuk avatar anggota & logo keluarga.
  - `family-gallery` *(Publik, maks. 8 MB — JPG, PNG, WEBP, GIF)* untuk galeri kenangan.
  - `family-documents` *(Privat dengan Signed URL, maks. 10 MB — PDF, JPG, PNG, WEBP, TXT)* untuk arsip dokumen.

---

## 💻 Menjalankan Secara Lokal

### Prasyarat
- **Node.js** v20+ dan **npm**
- Proyek aktif di [Supabase](https://supabase.com/)

### Langkah Instalasi

1. **Clone repositori & masuk ke direktori proyek:**
   ```bash
   git clone <url-repositori-anda>
   cd silsilah-keluarga
   ```

2. **Instal seluruh dependensi:**
   ```bash
   npm install
   ```

3. **Siapkan variabel lingkungan:**
   Salin `.env.example` menjadi `.env` dan isi kredensial proyek Supabase Anda *(hanya gunakan **Public Anon Key**, jangan pernah menggunakan `service_role` key di sisi frontend)*:
   ```env
   VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
   VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
   ```

4. **Jalankan skrip migrasi SQL di Supabase:**
   - Buka **Supabase Dashboard -> SQL Editor -> New Query**.
   - Salin seluruh isi file `supabase/migrations/001_family_tree_schema.sql` dan klik **Run**.

5. **Jalankan server pengembangan:**
   ```bash
   npm run dev
   ```
   Aplikasi dapat diakses melalui `http://localhost:3000`.

---

## 🚀 Deployment ke Vercel & Konfigurasi Realtime

Proyek ini telah dilengkapi konfigurasi siap produksi untuk **Vercel**:
- **`vercel.json`**: Menangani *SPA rewrite* (`/(.*) -> /index.html`), optimasi *cache header* untuk `/assets/*`, `no-cache` untuk `index.html`, serta dukungan `build.env`.
- **Kompatibilitas Environment Variables:** `vite.config.ts` dan `src/lib/supabase.ts` mendukung penamaan `VITE_SUPABASE_*`, `NEXT_PUBLIC_SUPABASE_*` (bawaan integrasi Supabase–Vercel), serta otomatis menormalisasi URL apabila diakhiri `/rest/v1/`.
- **Sinkronisasi Realtime Andal di Vercel:**
  - Menggunakan kanal WebSocket Supabase (`family-tree-realtime`) untuk seluruh 10 tabel dengan *debounce* 250ms agar mutasi beruntun tetap efisien.
  - Dilengkapi pemulihan sinkronisasi otomatis saat tab browser kembali aktif (`visibilitychange` / `focus`), koneksi internet pulih (`online`), serta fallback sinkronisasi berkala jika koneksi WebSocket sempat terputus.

### Checklist Deploy di Vercel Dashboard
1. Import repositori ke **Vercel** dengan preset framework **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
2. Pastikan variabel lingkungan berikut tersedia di **Project Settings -> Environment Variables** (Production, Preview, Development):
   - `VITE_SUPABASE_URL` = URL proyek Supabase Anda (`https://<project-ref>.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY` = **Anon / Public Key** dari *Supabase -> Project Settings -> API*
3. Klik **Redeploy** setiap kali memperbarui Environment Variables agar Vite menyematkan konfigurasi terbaru ke bundel produksi.

---

## 🔒 Catatan Keamanan

- **Validasi URL Media:** Seluruh URL foto, galeri, dan logo divalidasi melalui `isSafeHttpUrl()` agar hanya menerima protokol `http://` atau `https://`.
- **Upload Storage Aman:** Tipe MIME dan ukuran berkas diperiksa sebelum unggah (`image/svg+xml` ditolak), dan penulisan ke bucket Storage dibatasi oleh RLS sesuai prefiks `family_id/`.
- **Autentikasi & RLS Ketat:** Kata sandi di-hash menggunakan `pgcrypto` (`bf`) di PostgreSQL tanpa *hardcoded credentials*, token sesi hanya disimpan di memori JavaScript (`x-silsilah-token`), serta seluruh query & mutasi tabel diverifikasi langsung oleh fungsi RLS `is_app_admin()`, `can_read_family()`, dan `can_write_family()`.

---

## 📜 Daftar Skrip NPM

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan Vite pada port `3000` |
| `npm run build` | Membangun bundel produksi ke direktori `dist/` |
| `npm run preview` | Menjalankan pratinjau hasil build produksi secara lokal |
| `npm run lint` | Menjalankan pemeriksaan tipe TypeScript (`tsc --noEmit`) |
| `npm run clean` | Menghapus direktori hasil build `dist/` |
