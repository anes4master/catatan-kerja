# Catatan Kerja: panduan pasang & pakai

Aplikasi pribadi (PWA) untuk mencatat **log kegiatan harian**, **pengecekan data unit**, dan **deadline/to-do**. Bisa dibuka di Android dan web, tetap jalan **offline**, data tersimpan di **Google Sheets** milikmu, dan ada **email pengingat tiap pagi**.

```
catatan-kerja/
├── index.html, style.css, manifest.webmanifest, sw.js
├── js/            → app.js (tampilan), data.js (database & sync), xlsx-mini.js (export Excel)
├── icons/         → ikon aplikasi
└── apps-script/   → Code.gs (backend di Google Sheets, tidak perlu diupload ke GitHub)
```

---

## Langkah 1: Siapkan Google Sheets + Apps Script (±10 menit)

1. Buka **sheets.new** dan beri nama, misalnya `DB Catatan Kerja`.
2. Buka menu **Extensions → Apps Script**. Hapus isi `Code.gs`, lalu tempel seluruh isi file `apps-script/Code.gs`. Simpan (Ctrl+S).
3. Klik ⚙️ **Project Settings**, lalu ubah **Time zone** ke `(GMT+07:00) Jakarta`.
4. Kembali ke editor, pilih fungsi **`setup`** di dropdown, lalu klik **Run**.
   - Akan muncul permintaan izin: pilih **Review permissions**, pilih akunmu, klik **Advanced → Go to … (unsafe) → Allow**. Peringatan ini normal karena script buatan sendiri.
   - Buka **Execution log** dan **salin TOKEN** yang muncul.
5. Klik **Deploy → New deployment**, pilih tipe **Web app**, lalu atur:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Klik **Deploy** dan **salin URL Web App** (berakhiran `/exec`).
   - `setup` juga menyalakan **laporan otomatis** ke Google Sheets (pemicu tiap 10 menit).
6. Pilih fungsi **`pasangPengingatPagi`**, lalu **Run**. Email pengingat akan dikirim tiap hari kerja sekitar pukul 06.30 WIB.
   - Pengaturan jam, hari, dan alamat email ada di bagian `CONFIG` di atas file.
   - Untuk mencoba langsung, jalankan `kirimPengingatPagi`.

> Setiap kali kamu mengubah `Code.gs`, buka **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy** agar perubahan aktif. URL-nya tetap sama.

## Langkah 2: Upload aplikasi ke GitHub Pages (gratis)

1. Buat akun di github.com (jika belum punya), lalu buat repository baru, misalnya `catatan-kerja` (Public).
2. Klik **Add file → Upload files**, lalu seret semua file **kecuali folder `apps-script`**: `index.html`, `style.css`, `sw.js`, `manifest.webmanifest`, folder `js/`, dan folder `icons/`. Klik **Commit**.
3. Buka **Settings → Pages**, pilih Source: **Deploy from a branch**, Branch: **main / (root)**, lalu **Save**.
4. Tunggu 1–2 menit. Aplikasi bisa dibuka di `https://USERNAME.github.io/catatan-kerja/`.

> Repository publik hanya berisi **kode**. Datamu tidak ikut terupload; data tetap ada di Google Sheet-mu dan dilindungi token.

## Langkah 3: Hubungkan aplikasi ke Google Sheets

1. Buka aplikasi, lalu ketuk ⚙️ **Pengaturan**.
2. Tempel **URL Web App** dan **Token**, lalu ketuk **Simpan & tes koneksi**. Harus muncul "Koneksi berhasil ✓".
3. Isi juga **Nama, NIP, Jabatan, Unit kerja** untuk kop file Excel.
4. Ulangi langkah ini di setiap perangkat (HP dan laptop). Data akan tersinkron otomatis.

## Langkah 4: Install di Android

Buka URL aplikasi di **Chrome**, ketuk menu **⋮ → Install app / Tambahkan ke layar utama**. Ikon "Catatan Kerja" akan muncul di home screen.
Di laptop, Chrome menampilkan ikon install di address bar.

---

## Cara pakai

### Log Harian
- Ketuk **+**, isi jam mulai–selesai (durasi terhitung otomatis), pilih **kegiatan utama** (18 kegiatan dari form poin), lalu tulis **rincian kegiatan**.
- **Rencana aksi** E-Office otomatis terpilih sesuai kegiatan utama dan bisa diganti. Pemetaan default bisa diubah di Pengaturan → Master kegiatan.
- Jam mulai otomatis diisi dari jam selesai kegiatan sebelumnya.
- Saran "Pernah ditulis" muncul agar kamu tidak perlu mengetik ulang uraian yang sama.
- Atur status hari (**Cuti / Sakit / Dinas Luar / Libur**) dari dropdown di atas. Status ini masuk ke Excel, misalnya kolom "CUTI".
- Tab **Format E-Office** menampilkan 16 rencana aksi beserta rinciannya hari itu. Tombol salin per baris atau **Salin semua** memudahkan tempel ke E-Office.

**Rumus poin:** total menit per kegiatan dalam sehari ÷ menit standar × poin standar, lalu dibulatkan ke 0,5 terdekat (bisa diubah di Pengaturan). Contoh: clearing 140 menit → 140/15 × 0,5 = 4,67 → **4,5 poin**.

### Cek Data
1. Ketuk **+**, isi unit, periode data, dan indikator (opsional).
2. **Putaran 1**: tulis sheet yang perlu diperbaiki beserta masalahnya.
3. Setelah unit memperbaiki, buka unit tersebut lalu pilih **Cek perbaikan (putaran 2)**. Centang sheet yang sudah OK dan tambahkan temuan baru jika ada.
4. Jika semua sudah OK, centang **Data unit sudah FIX**.
5. Setiap putaran otomatis **tercatat ke Log Harian** (kegiatan no. 8 "clearing") dengan uraian yang dibuat otomatis, sehingga waktu pengecekan langsung menjadi poin.

### To-Do & Deadline
Isi judul, deadline, dan prioritas. Beranda menampilkan to-do yang terlambat, jatuh tempo hari ini, dan besok. Email pagi berisi to-do yang terlambat, jatuh tempo hari ini, dan H+3, ditambah to-do penting tanpa deadline dan unit yang datanya belum fix.

### Catatan Lepas
Tempat menulis apa saja: info rapat, nomor kontak, ide, atau checklist kecil. Setiap catatan bisa diberi **warna**, **tag** (pisahkan dengan koma), dan **disematkan** di atas. Untuk membuat checklist, tekan **Tambah checklist** atau tulis `- [ ] tugas` (tanda `- [x]` berarti selesai). Catatan juga tersinkron ke sheet `catatan` di Google Sheets.

### Laporan → Google Sheets (otomatis)
Setelah aplikasi terhubung, Apps Script membuat spreadsheet baru bernama **"Laporan Kinerja — Catatan Kerja"** di Google Drive-mu. Isinya:
1. **Poin YYYY-MM**: matriks kegiatan × tanggal seperti form resmi (akhir pekan merah, kolom CUTI vertikal, rumus SUM, baris Validasi Kasi). Ada satu tab per bulan.
2. **E-Office YYYY-MM**: per tanggal, per rencana aksi, beserta rincian kegiatannya.
3. **Cek Data**: status semua unit dan sheet yang diperbaiki.

Laporan **diperbarui otomatis** paling lambat ±10 menit setelah ada data yang berubah. Kalau ingin langsung, buka menu **Laporan → Perbarui sekarang**, lalu **Buka Google Sheets**.
Tombol **Download .xlsx** masih tersedia sebagai cadangan saat offline.

> Jika kamu memasang versi lama sebelumnya: tempel ulang `Code.gs`, jalankan `pasangLaporanOtomatis` sekali, lalu buat versi deployment baru (Manage deployments → Edit → New version).

---

## Tips & pemecahan masalah

| Masalah | Solusi |
|---|---|
| "Respon bukan JSON" | Cek URL berakhiran `/exec` dan akses Web App sudah **Anyone**. |
| "Token salah" | Salin ulang token dari log `setup` (tanpa spasi). |
| Perubahan kode tidak muncul di HP | Naikkan `VERSION` di `sw.js` (mis. `ck-v1.0.1`), upload ulang, lalu tutup dan buka aplikasi 2 kali. |
| Laporan Sheets belum muncul | Buka aplikasi, tunggu tersinkron, lalu tekan **Perbarui sekarang** di menu Laporan. Pastikan pemicu `perbaruiLaporan` ada di menu ⏰ Triggers. |
| Email pagi tidak datang | Pastikan sudah menjalankan `pasangPengingatPagi`. Cek di menu ⏰ Triggers Apps Script. Lihat juga folder Spam. |
| Lupa token / token bocor | Jalankan `gantiToken`, lalu isi token baru di semua perangkat. |

- Status sinkron ada di bawah judul aplikasi. Saat offline, perubahan disimpan di HP dan otomatis terkirim saat online lagi.
- Sesekali buat **Backup (JSON)** dari menu Pengaturan.
- Jangan edit kolom `_json` di Google Sheet secara manual. Kolom lain hanya untuk dibaca.
