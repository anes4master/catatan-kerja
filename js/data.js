/*
 * data.js — master data, penyimpanan offline (IndexedDB), sinkronisasi ke
 * Google Sheets (via Apps Script), dan perhitungan poin.
 */
'use strict';

const APP_VERSION = '1.12.0';
const TABLES = ['log', 'hari', 'cek', 'putaran', 'temuan', 'todo', 'master', 'catatan', 'pelaporan', 'lapor', 'fixdata'];

// ---------- Master default (dari form resmi) ----------
const DEFAULT_RA = [
  ['ra01', 'Membuat rekapitulasi data sesuai kategori indikator'],
  ['ra02', 'Melaksanakan pengecekan, pengolahan, dan agregasi Indikator'],
  ['ra03', 'Memfasilitasi pembuatan/revisi terkait Indikator (profil, form pengumpulan data, pj dan pengumpul data)'],
  ['ra04', 'Melaksanakan supervisi/koordinasi/konfirmasi dengan Unit'],
  ['ra05', 'Melaksanakan penyebaran informasi terkait kegiatan peningkatan mutu'],
  ['ra06', 'Melaksanakan Tindak Lanjut terkait permasalahan input data unit'],
  ['ra07', 'Melaksanakan pengelolaan Spreadsheet Penginputan Data Indikator (penambahan baris/form/rumus, perbaikan rumus, share spreadsheet inputan data, pembuatan form inputan bulan berikutnya )'],
  ['ra08', 'Pelaksanaan Kegiatan Administrasi'],
  ['ra09', 'Melaksanakan diskusi/rapat dengan pimpinan/internal sub peningkatan mutu dan/atau komite mutu serta unit'],
  ['ra10', 'Melaksanakan pengecekan dan mengarsipkan dokumen pelaporan unit'],
  ['ra11', 'Membuat draft laporan sub peningkatan mutu'],
  ['ra12', 'Melaksanakan pembuatan data pendukung terkait pelaporan indikator'],
  ['ra13', 'Melaksanakan pelaporan indikator sesuai jadwal pelaporan'],
  ['ra14', 'Mengikuti kegiatan terkait peningkatan kompetensi'],
  ['ra15', 'Melaksanakan tugas tambahan yang diberikan oleh pimpinan di luar tugas rutin'],
  ['ra16', 'Melaksanakan pemutakhiran data pegawai'],
];

// [id, nama, menit standar, poin standar, rencana aksi default]
const DEFAULT_KATEGORI = [
  ['k01', 'Apel Pagi/Upacara Peringatan/Wirid', 30, 1, ''],
  ['k02', 'Menghadiri Briefing/Rapat/Diskusi', 30, 1, 'ra09'],
  ['k03', 'Mengikuti Workshop/ Pelatihan', 60, 2, 'ra14'],
  ['k04', 'Melaksanakan supervisi/koordinasi/konfirmasi dengan Unit', 15, 0.5, 'ra04'],
  ['k05', 'Melaksanakan pelaporan data Indikator (INM, Surveilans HAIs, Inisiatif, IKT Dirut, PK/Direktif)', 15, 0.5, 'ra13'],
  ['k06', 'Melaksanakan pengelolaan Spreadsheet Penginputan Data Indikator (penambahan baris/form/rumus, perbaikan rumus, share spreadsheet inputan data, pembuatan form inputan bulan berikutnya )', 15, 0.5, 'ra07'],
  ['k07', 'Memfasilitasi pembuatan/revisi terkait Indikator (profil, form pengumpulan data, pj dan pengumpul data)', 15, 0.5, 'ra03'],
  ['k08', 'Melaksanakan clearing (pengecekan), pengolahan, dan agregasi Indikator', 15, 0.5, 'ra02'],
  ['k09', 'Melaksanakan rekapitulasi data indikator mutu yang sudah di clearing dan dilakukan verifikasi data sesuai kelompok indikator mutu.', 30, 1, 'ra01'],
  ['k10', 'Pembuatan Draft Laporan Sub Komite Peningkatan Mutu', 30, 1, 'ra11'],
  ['k11', 'Melaksanakan pembuatan data pendukung kebutuhan unit terkait atau pelaporan data indikator', 30, 1, 'ra12'],
  ['k12', 'Verifikasi dan Rekapitulasi Abon Komite Mutu', 15, 0.5, 'ra01'],
  ['k13', 'Melaksanakan penyebaran informasi terkait kegiatan peningkatan mutu', 15, 0.5, 'ra05'],
  ['k14', 'Melaksanakan TL penginputan dan pelaporan data unit, TL disposisi srikandi', 15, 0.5, 'ra06'],
  ['k15', 'Melaksanakan pengecekan dan mengarsipkan dokumen pelaporan unit', 15, 0.5, 'ra10'],
  ['k16', 'Melaksanakan tugas administrasi lainnya', 15, 0.5, 'ra08'],
  ['k17', 'Kegiatan Mutu (Djakcha 2026, HKN & HUT Djamil)', 30, 1, 'ra15'],
  ['k18', 'Melaksanakan tugas/kegiatan tambahan', 15, 0.5, 'ra15'],
];

// ---------- Daftar unit (Cek Unit.xlsx) & daftar Fix Data (form cek data vv.xlsx) ----------
const DEFAULT_UNIT_CEK = ["IGD", "IRJ", "IPJT", "IBS", "Irna Ambun Pagi", "Irna Non Bedah 1", "Irna Non Bedah 2", "Irna Bedah 1", "Irna Bedah 2", "Irna Anak", "Irna Keb", "IRI", "Ins Radiologi", "Ins Laboratorium", "IDT", "Ins. Layanan Non JKN", "MPP", "Ponek"];
// t:"g" = judul kelompok; p = induk (baris rincian per unit)
const DEFAULT_FIXDATA = [
  {"id": "g-inm", "t": "g", "nama": "Indikator Nasional Mutu (INM)"},
  {"id": "INM01", "kode": "INM01", "nama": "Kepatuhan kebersihan tangan"},
  {"id": "INM02", "kode": "INM02", "nama": "Kepatuhan penggunaan Alat Pelindung Diri (APD)"},
  {"id": "INM03", "kode": "INM03", "nama": "Kepatuhan identifikasi pasien"},
  {"id": "INM03/irna-ambun-pagi", "nama": "Irna Ambun Pagi", "p": "INM03"},
  {"id": "INM03/irna-anak", "nama": "Irna Anak", "p": "INM03"},
  {"id": "INM03/irna-bedah-1", "nama": "Irna Bedah 1", "p": "INM03"},
  {"id": "INM03/irna-bedah-2", "nama": "Irna Bedah 2", "p": "INM03"},
  {"id": "INM03/irna-kebidanan", "nama": "Irna Kebidanan", "p": "INM03"},
  {"id": "INM03/irna-non-bedah-1", "nama": "Irna Non Bedah 1", "p": "INM03"},
  {"id": "INM03/irna-non-bedah-2", "nama": "Irna Non Bedah 2", "p": "INM03"},
  {"id": "INM03/ibs", "nama": "IBS", "p": "INM03"},
  {"id": "INM03/idt", "nama": "IDT", "p": "INM03"},
  {"id": "INM03/igd", "nama": "IGD", "p": "INM03"},
  {"id": "INM03/ipjt", "nama": "IPJT", "p": "INM03"},
  {"id": "INM03/ipjt-rajal", "nama": "IPJT RAJAL", "p": "INM03"},
  {"id": "INM03/iri", "nama": "IRI", "p": "INM03"},
  {"id": "INM03/irj", "nama": "IRJ", "p": "INM03"},
  {"id": "INM03/ins-laboratorium", "nama": "Ins. Laboratorium", "p": "INM03"},
  {"id": "INM03/ins-non-jkn", "nama": "Ins. Non JKN", "p": "INM03"},
  {"id": "INM03/ins-radiologi", "nama": "Ins. Radiologi", "p": "INM03"},
  {"id": "INM03/ins-rehab-medik", "nama": "Ins. Rehab Medik", "p": "INM03"},
  {"id": "INM04", "kode": "INM04", "nama": "Waktu tanggap operasi seksio sesarea emergensi"},
  {"id": "INM05", "kode": "INM05", "nama": "Waktu tunggu rawat jalan"},
  {"id": "INM06", "kode": "INM06", "nama": "Penundaan operasi elektif"},
  {"id": "INM07", "kode": "INM07", "nama": "Kepatuhan waktu visite dokter"},
  {"id": "INM07/irna-ambun-pagi", "nama": "Irna Ambun Pagi", "p": "INM07"},
  {"id": "INM07/irna-anak", "nama": "Irna Anak", "p": "INM07"},
  {"id": "INM07/irna-bedah-1", "nama": "Irna Bedah 1", "p": "INM07"},
  {"id": "INM07/irna-bedah-2", "nama": "Irna Bedah 2", "p": "INM07"},
  {"id": "INM07/irna-kebidanan", "nama": "Irna Kebidanan", "p": "INM07"},
  {"id": "INM07/irna-non-bedah-1", "nama": "Irna Non Bedah 1", "p": "INM07"},
  {"id": "INM07/irna-non-bedah-2", "nama": "Irna Non Bedah 2", "p": "INM07"},
  {"id": "INM07/ipjt", "nama": "IPJT", "p": "INM07"},
  {"id": "INM07/iri", "nama": "IRI", "p": "INM07"},
  {"id": "INM08", "kode": "INM08", "nama": "Pelaporan Hasil Kritis Laboratorium"},
  {"id": "INM09", "kode": "INM09", "nama": "Kepatuhan penggunaan formularium nasional"},
  {"id": "INM10", "kode": "INM10", "nama": "Kepatuhan terhadap alur klinis (clinical pathway)"},
  {"id": "INM11", "kode": "INM11", "nama": "Kepatuhan upaya pencegahan risiko pasien jatuh"},
  {"id": "INM11/irna-ambun-pagi", "nama": "Irna Ambun Pagi", "p": "INM11"},
  {"id": "INM11/irna-bedah-1", "nama": "Irna Bedah 1", "p": "INM11"},
  {"id": "INM11/irna-bedah-2", "nama": "Irna Bedah 2", "p": "INM11"},
  {"id": "INM11/irna-non-bedah-1", "nama": "Irna Non Bedah 1", "p": "INM11"},
  {"id": "INM11/irna-non-bedah-2", "nama": "Irna Non Bedah 2", "p": "INM11"},
  {"id": "INM11/irna-kebidanan", "nama": "Irna Kebidanan", "p": "INM11"},
  {"id": "INM11/irna-anak", "nama": "Irna Anak", "p": "INM11"},
  {"id": "INM11/ipjt", "nama": "IPJT", "p": "INM11"},
  {"id": "INM11/iri", "nama": "IRI", "p": "INM11"},
  {"id": "INM12", "kode": "INM12", "nama": "Kecepatan waktu tanggap komplain"},
  {"id": "INM13", "kode": "INM13", "nama": "Kepuasan pasien"},
  {"id": "g-kpi", "t": "g", "nama": "KPI"},
  {"id": "KPI01", "kode": "KPI01", "nama": "Waktu Pelayanan Rawat Jalan Tanpa Pemeriksaan Penunjang"},
  {"id": "KPI02", "kode": "KPI02", "nama": "Waktu Pemeriksaan Laboratorium"},
  {"id": "KPI03", "kode": "KPI03", "nama": "Waktu Tunggu Pelayanan Radiologi"},
  {"id": "KPI04", "kode": "KPI04", "nama": "Pembatalan Operasi Elektif"},
  {"id": "KPI04/irna-bedah-1", "nama": "Irna Bedah 1", "p": "KPI04"},
  {"id": "KPI04/irna-bedah-2", "nama": "Irna Bedah 2", "p": "KPI04"},
  {"id": "KPI04/irna-non-bedah-1", "nama": "Irna Non Bedah 1", "p": "KPI04"},
  {"id": "KPI04/irna-non-bedah-2", "nama": "Irna Non Bedah 2", "p": "KPI04"},
  {"id": "KPI04/irna-kebidanan", "nama": "Irna Kebidanan", "p": "KPI04"},
  {"id": "KPI04/irna-anak", "nama": "Irna Anak", "p": "KPI04"},
  {"id": "KPI04/irna-ambun-pagi", "nama": "Irna Ambun Pagi", "p": "KPI04"},
  {"id": "KPI05", "kode": "KPI05", "nama": "Waktu Pelayanan pasien di IGD ≤ 4 jam"},
  {"id": "KPI06", "kode": "KPI06", "nama": "Waktu Masuk Rawat Inap"},
  {"id": "KPI07", "kode": "KPI07", "nama": "Realisasi pasien yang direncanakan pulang H-1"},
  {"id": "g-ksm", "t": "g", "nama": "IKT KSM"},
  {"id": "KSM-1", "kode": "1", "nama": "IKT Gigi Mulut"},
  {"id": "KSM-2", "kode": "2", "nama": "IKT Radioterapi"},
  {"id": "KSM-3", "kode": "3", "nama": "Acara Ilmiah"},
  {"id": "KSM-4", "kode": "4", "nama": "Kehadiran DPJP Poli Rajal"},
  {"id": "KSM-5", "kode": "5", "nama": "Fornas ICU Kulkel"},
  {"id": "KSM-6", "kode": "6", "nama": "Kehadiran tindakan operasi DPJP"},
  {"id": "KSM-7", "kode": "7", "nama": "IKT Radiologi"},
  {"id": "KSM-8", "kode": "8", "nama": "Kehadiran tindakan Anestesi DPJA"},
  {"id": "KSM-9", "kode": "9", "nama": "Visite DPJP"},
  {"id": "KSM-10", "kode": "10", "nama": "Pre Visite Anestesi"},
  {"id": "KSM-10/irna-bedah-1", "nama": "Irna Bedah 1", "p": "KSM-10"},
  {"id": "KSM-10/irna-bedah-2", "nama": "Irna Bedah 2", "p": "KSM-10"},
  {"id": "KSM-10/irna-non-bedah-1", "nama": "Irna Non Bedah 1", "p": "KSM-10"},
  {"id": "KSM-10/irna-non-bedah-2", "nama": "Irna Non Bedah 2", "p": "KSM-10"},
  {"id": "KSM-10/irna-kebidanan", "nama": "Irna Kebidanan", "p": "KSM-10"},
  {"id": "KSM-10/irna-anak", "nama": "Irna Anak", "p": "KSM-10"},
  {"id": "KSM-10/irna-ambun-pagi", "nama": "Irna Ambun Pagi", "p": "KSM-10"},
  {"id": "KSM-11", "kode": "11", "nama": "Tindakan Cathlab, Hadir Poli Jantung"},
  {"id": "KSM-12", "kode": "12", "nama": "RM Rajal"},
  {"id": "KSM-13", "kode": "13", "nama": "RM Ranap"},
  {"id": "KSM-14", "kode": "14", "nama": "IKT-KSM Labor"},
  {"id": "KSM-15", "kode": "15", "nama": "Kehadiran Rapat & Implementasi hasil rapat"},
  {"id": "KSM-15b", "kode": "15b", "nama": "Kehadiran Rapat & Implementasi hasil rapat (THT)"},
  {"id": "KSM-16", "kode": "16", "nama": "Kepatuhan PPK"},
  {"id": "KSM-17", "kode": "17", "nama": "IKT Farmako"},
  {"id": "KSM-18", "kode": "18", "nama": "IKT Gizi Klinik"},
  {"id": "KSM-19", "kode": "19", "nama": "IKT Forensik"},
  {"id": "KSM-20", "kode": "20", "nama": "IKT KSM Rehab Medik"},
];

// [id, nama, link, label link, frekuensi, tgl mulai (0 = tidak ada), tgl batas]
const DEFAULT_PELAPORAN = [
  ['p01', 'INM', 'https://mutufasyankes.kemkes.go.id/simar/admin', 'SIMAR Kemenkes', 'bulanan', 0, 10],
  ['p02', 'HAIs', 'https://mutufasyankes.kemkes.go.id/simar/admin', 'SIMAR Kemenkes', 'bulanan', 0, 10],
  ['p03', 'IKT Dirut', '', 'Capaian IKT Tahun 2026.xlsx', 'bulanan', 0, 10],
  ['p04', 'MKKO-SAK', '', '13. Data Dukung SAK 2026', 'bulanan', 10, 15],
  ['p05', 'Inisiatif 2', '', 'KPI Transformasi - RS KEMENKES 2026', 'bulanan', 0, 10],
  ['p06', 'Inisiatif 5', '', 'KPI Transformasi - RS KEMENKES 2026', 'bulanan', 0, 10],
  ['p07', 'Perjanjian Kinerja', '', 'Capaian PK SKP Tahun 2026.xlsx', 'triwulan', 0, 10],
];

function defaultMaster() {
  return {
    id: 'master',
    updatedAt: 0,
    kategori: DEFAULT_KATEGORI.map(([id, nama, menit, poin, ra], i) => ({ id, no: i + 1, nama, menit, poin, ra, aktif: true })),
    ra: DEFAULT_RA.map(([id, nama], i) => ({ id, no: i + 1, nama, aktif: true })),
  };
}

const DEFAULT_SETTINGS = {
  url: '', token: '',
  nama: 'Anes', nip: '', jabatan: '', unitKerja: '',
  target: 14,            // poin harian (420 menit)
  pembulatan: 'half',    // 'half' | 'halfDown' | 'none'
  jamMasuk: '07:30',
};

const STATUS_HARI = {
  '': { label: 'Hari kerja', excel: '' },
  cuti: { label: 'Cuti', excel: 'CUTI' },
  sakit: { label: 'Sakit', excel: 'SAKIT' },
  dl: { label: 'Dinas Luar', excel: 'DL' },
  libur: { label: 'Libur', excel: 'LIBUR' },
  cb: { label: 'Cuti Bersama', excel: 'CB' },
};

// ---------- Hari libur nasional & cuti bersama (SKB 3 Menteri) ----------
// Tahun lain diambil otomatis dari kalender Google "Hari Libur di Indonesia" lewat Apps Script.
const LIBUR_SKB = {
  2026: [
    ['2026-01-01', 'Tahun Baru 2026 Masehi', 'libur'], ['2026-01-16', 'Isra Mikraj Nabi Muhammad SAW', 'libur'],
    ['2026-02-16', 'Cuti Bersama Tahun Baru Imlek', 'cb'], ['2026-02-17', 'Tahun Baru Imlek 2577 Kongzili', 'libur'],
    ['2026-03-18', 'Cuti Bersama Hari Suci Nyepi', 'cb'], ['2026-03-19', 'Hari Suci Nyepi (Tahun Baru Saka 1948)', 'libur'],
    ['2026-03-20', 'Cuti Bersama Idulfitri 1447 H', 'cb'], ['2026-03-21', 'Idulfitri 1447 H', 'libur'], ['2026-03-22', 'Idulfitri 1447 H', 'libur'],
    ['2026-03-23', 'Cuti Bersama Idulfitri 1447 H', 'cb'], ['2026-03-24', 'Cuti Bersama Idulfitri 1447 H', 'cb'],
    ['2026-04-03', 'Wafat Yesus Kristus', 'libur'], ['2026-04-05', 'Kebangkitan Yesus Kristus (Paskah)', 'libur'],
    ['2026-05-01', 'Hari Buruh Internasional', 'libur'], ['2026-05-14', 'Kenaikan Yesus Kristus', 'libur'], ['2026-05-15', 'Cuti Bersama Kenaikan Yesus Kristus', 'cb'],
    ['2026-05-27', 'Iduladha 1447 H', 'libur'], ['2026-05-28', 'Cuti Bersama Iduladha 1447 H', 'cb'], ['2026-05-31', 'Hari Raya Waisak 2570 BE', 'libur'],
    ['2026-06-01', 'Hari Lahir Pancasila', 'libur'], ['2026-06-16', 'Tahun Baru Islam 1448 H', 'libur'],
    ['2026-08-17', 'Hari Kemerdekaan RI', 'libur'], ['2026-08-25', 'Maulid Nabi Muhammad SAW', 'libur'],
    ['2026-12-24', 'Cuti Bersama Hari Natal', 'cb'], ['2026-12-25', 'Hari Raya Natal', 'libur'],
  ],
  2027: [
    ['2027-01-01', 'Tahun Baru 2027 Masehi', 'libur'], ['2027-01-05', 'Isra Mikraj Nabi Muhammad SAW 1448 H', 'libur'],
    ['2027-02-05', 'Cuti Bersama Tahun Baru Imlek', 'cb'], ['2027-02-06', 'Tahun Baru Imlek 2578 Kongzili', 'libur'],
    ['2027-03-08', 'Hari Suci Nyepi (Tahun Baru Saka 1949)', 'libur'],
    ['2027-03-09', 'Cuti Bersama Idulfitri 1448 H', 'cb'], ['2027-03-10', 'Idulfitri 1448 H', 'libur'], ['2027-03-11', 'Idulfitri 1448 H', 'libur'],
    ['2027-03-12', 'Cuti Bersama Idulfitri 1448 H', 'cb'], ['2027-03-15', 'Cuti Bersama Idulfitri 1448 H', 'cb'],
    ['2027-03-25', 'Cuti Bersama Wafat Yesus Kristus', 'cb'], ['2027-03-26', 'Wafat Yesus Kristus', 'libur'], ['2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)', 'libur'],
    ['2027-05-01', 'Hari Buruh Internasional', 'libur'], ['2027-05-06', 'Kenaikan Yesus Kristus', 'libur'],
    ['2027-05-17', 'Iduladha 1448 H', 'libur'], ['2027-05-18', 'Cuti Bersama Iduladha 1448 H', 'cb'],
    ['2027-05-19', 'Cuti Bersama Hari Raya Waisak', 'cb'], ['2027-05-20', 'Hari Raya Waisak 2571 BE', 'libur'],
    ['2027-06-01', 'Hari Lahir Pancasila', 'libur'], ['2027-06-06', 'Tahun Baru Islam 1449 H', 'libur'],
    ['2027-08-15', 'Maulid Nabi Muhammad SAW', 'libur'], ['2027-08-17', 'Hari Kemerdekaan RI', 'libur'],
    ['2027-12-24', 'Cuti Bersama Hari Natal', 'cb'], ['2027-12-25', 'Hari Raya Natal', 'libur'], ['2027-12-26', 'Isra Mikraj Nabi Muhammad SAW 1449 H', 'libur'],
  ],
};
/** Daftar libur satu tahun: SKB bawaan → dari Google Calendar → ditimpa/ditambah manual. */
function liburTahun(y) {
  y = String(y);
  const map = {};
  const base = LIBUR_SKB[y] || ((Store.meta.liburCache || {})[y] || {}).list || [];
  const src = LIBUR_SKB[y] ? 'SKB' : 'Google';
  base.forEach(([ds, nama, jenis]) => { if (!map[ds]) map[ds] = { ds, nama, jenis, src }; else map[ds].nama += ' · ' + nama; });
  const cust = Store.master.liburCustom || {};
  Object.entries(cust).forEach(([ds, c]) => {
    if (!ds.startsWith(y + '-')) return;
    if (c.hapus) delete map[ds]; else map[ds] = { ds, nama: c.nama, jenis: c.jenis || 'libur', src: 'Manual' };
  });
  return Object.values(map).sort((a, b) => a.ds.localeCompare(b.ds));
}
const _liburIdx = { key: '', map: {} };
function liburInfo(ds) {
  const key = JSON.stringify([Store.master.liburCustom || {}, Object.keys(Store.meta.liburCache || {}).map(k => Store.meta.liburCache[k].fetchedAt)]);
  if (_liburIdx.key !== key) { _liburIdx.key = key; _liburIdx.map = {}; }
  const y = ds.slice(0, 4);
  if (!_liburIdx.map[y]) { const m = {}; liburTahun(y).forEach(h => { m[h.ds] = h; }); _liburIdx.map[y] = m; }
  return _liburIdx.map[y][ds] || null;
}
/** Ambil libur tahun yang belum ada di data bawaan dari Google Calendar (lewat Apps Script). */
async function refreshLiburOnline(force = false) {
  if (!Sync.configured() || !navigator.onLine) return false;
  const cache = { ...(Store.meta.liburCache || {}) };
  const y0 = new Date().getFullYear();
  let changed = false;
  for (const y of [y0, y0 + 1]) {
    if (LIBUR_SKB[y] && !force) continue;
    const c = cache[y];
    if (!force && c && Date.now() - c.fetchedAt < 14 * 864e5) continue;
    try {
      const j = await Sync.call({ action: 'libur', year: y });
      if (Array.isArray(j.list)) { cache[y] = { fetchedAt: Date.now(), list: j.list }; changed = true; }
    } catch (e) { console.warn('Libur', y, e.message); if (force) throw e; }
  }
  if (changed) await Store.setMeta('liburCache', cache);
  return changed;
}

// ---------- Util tanggal ----------
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parseYmd(a) - parseYmd(b)) / 86400000);
const toMin = t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fromMin = m => `${pad(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${pad(((m % 60) + 60) % 60)}`;
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

// ---------- IndexedDB ----------
const IDB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const req = indexedDB.open('catatan-kerja', 5);
      req.onupgradeneeded = () => {
        const db = req.result;
        TABLES.forEach(t => { if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: 'id' }); });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs', { keyPath: 'id' });
      };
      req.onsuccess = () => { this.db = req.result; res(this.db); };
      req.onerror = () => rej(req.error);
    });
  },
  tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode);
      const s = t.objectStore(store);
      const out = fn(s);
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined);
      t.onerror = () => rej(t.error);
    });
  },
  getAll(store) { return this.tx(store, 'readonly', s => s.getAll()); },
  put(store, val) { return this.tx(store, 'readwrite', s => s.put(val)); },
  delete(store, key) { return this.tx(store, 'readwrite', s => s.delete(key)); },
  putMeta(key, val) { return this.tx('meta', 'readwrite', s => s.put(val, key)); },
  getMeta(key) { return this.tx('meta', 'readonly', s => s.get(key)); },
  clear(store) { return this.tx(store, 'readwrite', s => s.clear()); },
};

// ---------- Store (cache di memori + IndexedDB) ----------
const Store = {
  data: {},
  blobs: new Map(), // foto yang belum terupload ke Drive
  meta: { settings: { ...DEFAULT_SETTINGS }, lastSync: 0, lastSyncAt: 0, reportUrl: '' },
  memoryOnly: false,

  async init() {
    TABLES.forEach(t => { this.data[t] = new Map(); });
    try {
      await IDB.open();
      for (const t of TABLES) (await IDB.getAll(t)).forEach(r => this.data[t].set(r.id, r));
      (await IDB.getAll('blobs')).forEach(b => this.blobs.set(b.id, b));
      const s = await IDB.getMeta('settings');
      this.meta.settings = { ...DEFAULT_SETTINGS, ...(s || {}) };
      this.meta.lastSync = (await IDB.getMeta('lastSync')) || 0;
      this.meta.lastSyncAt = (await IDB.getMeta('lastSyncAt')) || 0;
      this.meta.reportUrl = (await IDB.getMeta('reportUrl')) || '';
    } catch (e) {
      console.warn('IndexedDB tidak tersedia, data hanya di memori', e);
      this.memoryOnly = true;
    }
    // daftar pelaporan bawaan (sekali saja; id tetap agar tidak dobel antar perangkat)
    const seeded = this.memoryOnly ? false : await IDB.getMeta('seedPelaporan').catch(() => false);
    if (!seeded && !this.all('pelaporan').length) {
      for (const [id, nama, link, linkLabel, frek, tglMulai, tglBatas] of DEFAULT_PELAPORAN) {
        if (this.data.pelaporan.has(id)) continue;
        const r = { id, no: Number(id.slice(1)), nama, link, linkLabel, frek, tglMulai, tglBatas, aktif: true, createdAt: 1, updatedAt: 1, _dirty: 1 };
        this.data.pelaporan.set(id, r); this._persist('pelaporan', r);
      }
    }
    if (!seeded) await this.setMeta('seedPelaporan', true);
    if (!this.data.master.has('master')) {
      const m = defaultMaster();
      this.data.master.set('master', m);
      this._persist('master', m);
    }
  },
  _persist(t, r) { if (!this.memoryOnly) return IDB.put(t, r).catch(e => console.error(e)); },
  all(t) { return [...this.data[t].values()].filter(r => !r.deleted); },
  get(t, id) { const r = this.data[t].get(id); return r && !r.deleted ? r : null; },
  async put(t, rec) {
    const now = Date.now();
    if (!rec.id) rec.id = uid();
    if (!rec.createdAt) rec.createdAt = now;
    const prev = this.data[t].get(rec.id);
    rec.updatedAt = Math.max(now, prev ? (prev.updatedAt || 0) + 1 : 0);
    rec._dirty = 1;
    this.data[t].set(rec.id, rec);
    await this._persist(t, rec);
    Sync.schedule();
    return rec;
  },
  async del(t, id) {
    const r = this.data[t].get(id);
    if (!r) return;
    await this.put(t, { ...r, deleted: 1 });
  },
  async setMeta(key, val) {
    this.meta[key] = val;
    if (!this.memoryOnly) await IDB.putMeta(key, val).catch(e => console.error(e));
  },
  get settings() { return this.meta.settings; },
  async saveSettings(patch) { await this.setMeta('settings', { ...this.meta.settings, ...patch }); },
  get master() { return this.data.master.get('master') || defaultMaster(); },
  async addBlob(b) { this.blobs.set(b.id, b); if (!this.memoryOnly) await IDB.put('blobs', b).catch(e => console.error(e)); },
  async removeBlob(id) { this.blobs.delete(id); if (!this.memoryOnly) await IDB.delete('blobs', id).catch(e => console.error(e)); },
  dirtyCount() { return TABLES.reduce((n, t) => n + [...this.data[t].values()].filter(r => r._dirty).length, 0); },
};

// ---------- Sinkronisasi ----------
/** Konteks untuk laporan otomatis di Google Sheets (master & pengaturan poin). */
function syncCtx() {
  const s = Store.settings;
  const { _dirty, ...m } = Store.master;
  return { master: m, masterUpdatedAt: m.updatedAt || 0, unitCek: unitCekList(), fixData: fixDataList(), libur: (() => { const y = new Date().getFullYear(); const o = {}; [y - 1, y, y + 1].forEach(t => liburTahun(t).forEach(h => { o[h.ds] = h.jenis; })); return o; })(), pembulatan: s.pembulatan, target: s.target, nama: s.nama, nip: s.nip, jabatan: s.jabatan, unitKerja: s.unitKerja };
}
const Sync = {
  timer: null, busy: false, status: 'idle', error: '', onChange: null,
  configured() { const s = Store.settings; return !!(s.url && s.token); },
  set(status, error = '') { this.status = status; this.error = error; this.onChange && this.onChange(); },
  schedule(ms = 1500) { clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), ms); this.onChange && this.onChange(); },
  async call(body) {
    const s = Store.settings;
    const res = await fetch(s.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // hindari preflight CORS
      body: JSON.stringify({ ...body, token: s.token }),
      redirect: 'follow',
    });
    const txt = await res.text();
    let j;
    try { j = JSON.parse(txt); } catch { throw new Error('Respon bukan JSON. Cek URL Web App & akses "Anyone".'); }
    if (!j.ok) throw new Error(j.error || 'Server menolak permintaan');
    return j;
  },
  async run() {
    if (this.busy || !this.configured()) { this.onChange && this.onChange(); return; }
    if (!navigator.onLine) { this.set('offline'); return; }
    this.busy = true; this.set('syncing');
    try {
      const changes = {}; const sent = [];
      for (const t of TABLES) {
        const arr = [];
        for (const r of this.dirtyOf(t)) { const { _dirty, ...c } = r; arr.push(c); sent.push([t, r.id, r.updatedAt]); }
        if (arr.length) changes[t] = arr;
      }
      const j = await this.call({ action: 'sync', since: Store.meta.lastSync || 0, changes, ctx: syncCtx() });
      if (j.reportUrl) await Store.setMeta('reportUrl', j.reportUrl);
      for (const [t, id, u] of sent) {
        const r = Store.data[t].get(id);
        if (r && r.updatedAt === u) { delete r._dirty; await Store._persist(t, r); }
      }
      let changed = false;
      for (const t of Object.keys(j.changes || {})) {
        if (!TABLES.includes(t)) continue;
        for (const rec of j.changes[t]) {
          if (!rec || !rec.id) continue;
          const local = Store.data[t].get(rec.id);
          const newer = !local || rec.updatedAt > local.updatedAt || (!local._dirty && rec.updatedAt >= local.updatedAt);
          if (newer) {
            if (!local || local.updatedAt !== rec.updatedAt || local.deleted !== rec.deleted) changed = true;
            Store.data[t].set(rec.id, rec);
            await Store._persist(t, rec);
          }
        }
      }
      await Store.setMeta('lastSync', j.serverTime);
      await Store.setMeta('lastSyncAt', Date.now());
      this.busy = false;
      this.set('ok');
      if (changed && this.onRemoteChange) this.onRemoteChange();
      Uploader.run();
      if (Store.dirtyCount()) this.schedule(500);
    } catch (e) {
      this.busy = false;
      this.set('error', e.message || String(e));
    }
  },
  dirtyOf(t) { return [...Store.data[t].values()].filter(r => r._dirty); },
};

// ---------- Upload foto bukti ke Google Drive ----------
const Uploader = {
  busy: false, error: '',
  async run() {
    if (this.busy || !Store.blobs.size || !Sync.configured() || !navigator.onLine) return;
    this.busy = true; let changed = false;
    try {
      for (const b of [...Store.blobs.values()]) {
        const rec = Store.data[b.table] && Store.data[b.table].get(b.recId);
        if (!rec || rec.deleted || !(rec.foto || []).some(f => f.id === b.id)) { await Store.removeBlob(b.id); continue; }
        const j = await Sync.call({ action: 'upload', name: b.name, mime: 'image/jpeg', folder: b.folder, data: b.dataUrl.split(',')[1] });
        const cur = Store.data[b.table].get(b.recId);
        const foto = (cur.foto || []).map(f => f.id === b.id ? { ...f, driveId: j.fileId, url: j.url, status: 'ok' } : f);
        await Store.put(b.table, { ...cur, foto });
        await Store.removeBlob(b.id);
        changed = true;
      }
      this.error = '';
    } catch (e) {
      this.error = e.message || String(e);
      console.warn('Upload foto gagal', e);
    } finally {
      this.busy = false;
      Sync.onChange && Sync.onChange();
      if (changed && Sync.onRemoteChange) Sync.onRemoteChange();
    }
  },
};

// ---------- Master & poin ----------
function kategoriList(all = false) { return [...Store.master.kategori].filter(k => all || k.aktif !== false).sort((a, b) => a.no - b.no); }
function raList(all = false) { return [...Store.master.ra].filter(r => all || r.aktif !== false).sort((a, b) => a.no - b.no); }
function katById(id) { return Store.master.kategori.find(k => k.id === id); }
function raById(id) { return Store.master.ra.find(r => r.id === id); }

function rawPoin(menit, k) { return k && k.menit > 0 ? (menit / k.menit) * k.poin : 0; }
function roundPoin(p) {
  const m = Store.settings.pembulatan;
  if (m === 'half') return Math.round(p * 2) / 2;
  if (m === 'halfDown') return Math.floor(p * 2 + 1e-9) / 2;
  return Math.round(p * 100) / 100;
}
function logsOn(date) {
  return Store.all('log').filter(l => l.tanggal === date)
    .sort((a, b) => (a.mulai || '99').localeCompare(b.mulai || '99') || a.createdAt - b.createdAt);
}
/** Rekap satu hari: poin dihitung per kategori (menit dijumlah dulu, baru dikonversi & dibulatkan). */
function rekapHari(date) {
  const logs = logsOn(date);
  const perKat = {};
  logs.forEach(l => { perKat[l.kategoriId] = (perKat[l.kategoriId] || 0) + (Number(l.durasi) || 0); });
  const rows = Object.entries(perKat).map(([id, menit]) => {
    const k = katById(id);
    return { k, menit, poin: roundPoin(rawPoin(menit, k)) };
  }).sort((a, b) => (a.k ? a.k.no : 999) - (b.k ? b.k.no : 999));
  return {
    logs, rows,
    menit: rows.reduce((a, r) => a + r.menit, 0),
    poin: Math.round(rows.reduce((a, r) => a + r.poin, 0) * 100) / 100,
  };
}
/** Matriks bulanan kategori × tanggal (format log kinerja). ym = 'YYYY-MM' */
function buildMatrix(ym) {
  const [Y, M] = ym.split('-').map(Number);
  const n = new Date(Y, M, 0).getDate();
  const days = [];
  for (let d = 1; d <= n; d++) {
    const ds = `${ym}-${pad(d)}`;
    const dow = new Date(Y, M - 1, d).getDay();
    const h = Store.get('hari', ds);
    const lib = liburInfo(ds);
    const manual = h ? h.status || '' : '';
    days.push({ d, ds, dow, weekend: dow === 0 || dow === 6, status: manual || (lib ? (lib.jenis === 'cb' ? 'cb' : 'libur') : ''), libur: lib });
  }
  const sum = {};
  const logs = Store.all('log').filter(l => l.tanggal && l.tanggal.startsWith(ym + '-'));
  logs.forEach(l => {
    const d = Number(l.tanggal.slice(8, 10));
    sum[l.kategoriId] = sum[l.kategoriId] || {};
    sum[l.kategoriId][d] = (sum[l.kategoriId][d] || 0) + (Number(l.durasi) || 0);
  });
  const kats = kategoriList(true).filter(k => k.aktif !== false || sum[k.id]);
  const rows = kats.map(k => {
    const vals = days.map(dd => { const m = sum[k.id] && sum[k.id][dd.d]; return m ? roundPoin(rawPoin(m, k)) : null; });
    return { k, vals, total: Math.round(vals.reduce((a, v) => a + (v || 0), 0) * 100) / 100 };
  });
  const dayTotals = days.map((_, i) => Math.round(rows.reduce((a, r) => a + (r.vals[i] || 0), 0) * 100) / 100);
  days.forEach((dd, i) => { dd.hasData = rows.some(r => r.vals[i]); });
  return { ym, Y, M, days, rows, dayTotals, total: Math.round(dayTotals.reduce((a, b) => a + b, 0) * 100) / 100, logs };
}
// ---------- Fix Unit & Fix Data ----------
function unitCekList() { const m = Store.master; return (m.unitCek && m.unitCek.length ? m.unitCek : DEFAULT_UNIT_CEK).slice(); }
function fixDataList() { const m = Store.master; return (m.fixData && m.fixData.length ? m.fixData : DEFAULT_FIXDATA).slice(); }
function fixDataLeaves() { const l = fixDataList(); return l.filter(i => i.t !== 'g' && !l.some(j => j.p === i.id)); }
/** Samakan penulisan nama unit: "Bedah 2" = "Irna Bedah 2", "Ins. Laboratorium" = "Ins Laboratorium", "Irna Keb" = "Irna Kebidanan". */
function normUnit(s) {
  let x = ' ' + String(s || '').toLowerCase().replace(/[.,()/_-]+/g, ' ') + ' ';
  x = x.replace(/\s(irna|ins|instalasi|ruang|unit)\s/g, ' ').replace(/\s(irna|ins|instalasi)\s/g, ' ');
  x = x.replace(/\skeb\s/g, ' kebidanan ').replace(/\slab\s/g, ' laboratorium ').replace(/\slayanan non jkn\s/g, ' non jkn ');
  return x.replace(/\s+/g, ' ').trim();
}
/** Status unit untuk periode data ym: 'fix' | 'proses' | 'belum' | 'nanti' (bulan belum waktunya dicek). */
function statusUnit(unit, ym) {
  const n = normUnit(unit);
  const list = Store.all('cek').filter(c => c.periode === ym && normUnit(c.unit) === n);
  if (list.length) return { st: list.every(c => c.status === 'fix') ? 'fix' : 'proses', list };
  if (ym >= today().slice(0, 7)) return { st: 'nanti', list };
  return { st: 'belum', list };
}
const fixDataId = (itemId, ym) => `${itemId}_${ym}`;
function isReady(itemId, ym) { return !!Store.get('fixdata', fixDataId(itemId, ym)); }

/** Kegiatan yang dianggap rapat: nama mengandung rapat/briefing/diskusi. */
function rapatKatIds() { return Store.master.kategori.filter(k => /rapat|briefing|diskusi/i.test(k.nama)).map(k => k.id); }
function rapatList(ym) {
  const ids = rapatKatIds();
  return Store.all('log').filter(l => ids.includes(l.kategoriId) && l.tanggal && l.tanggal.startsWith(ym + '-'))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || (a.mulai || '').localeCompare(b.mulai || ''));
}
/** Rincian E-Office satu tanggal: tiap rencana aksi → daftar rincian kegiatan. */
function eofficeHari(date) {
  const logs = logsOn(date);
  const items = raList(true).map(ra => {
    const ls = logs.filter(l => l.raId === ra.id);
    return { ra, logs: ls, menit: ls.reduce((a, l) => a + (Number(l.durasi) || 0), 0), teks: rincianTeks(ls) };
  }).filter(x => x.ra.aktif !== false || x.logs.length);
  const tanpa = logs.filter(l => !l.raId || !raById(l.raId));
  return { items, tanpa };
}
/** Rekap E-Office satu bulan: tiap rencana aksi → rincian kegiatan (uraian sama digabung, tanggalnya dicantumkan). */
function eofficeBulan(ym) {
  const logs = Store.all('log').filter(l => l.tanggal && l.tanggal.startsWith(ym + '-'))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || (a.mulai || '').localeCompare(b.mulai || ''));
  const group = ls => {
    const map = new Map();
    ls.forEach(l => {
      const t = (l.uraian || '').trim() + (l.unit ? ` (${l.unit.trim()})` : '');
      if (!t.trim()) return;
      const d = Number(l.tanggal.slice(8, 10));
      if (!map.has(t)) map.set(t, { teks: t, dates: [], menit: 0 });
      const x = map.get(t); if (!x.dates.includes(d)) x.dates.push(d); x.menit += Number(l.durasi) || 0;
    });
    return [...map.values()];
  };
  const items = raList(true).map(ra => {
    const ls = logs.filter(l => l.raId === ra.id);
    return { ra, n: ls.length, hari: new Set(ls.map(l => l.tanggal)).size, menit: ls.reduce((a, l) => a + (Number(l.durasi) || 0), 0), lines: group(ls) };
  }).filter(x => x.n);
  const tanpa = logs.filter(l => !l.raId || !raById(l.raId));
  if (tanpa.length) items.push({ ra: { no: '-', nama: '(Belum dipilih rencana aksi)' }, n: tanpa.length, hari: new Set(tanpa.map(l => l.tanggal)).size, menit: tanpa.reduce((a, l) => a + (Number(l.durasi) || 0), 0), lines: group(tanpa) });
  return { ym, items, total: logs.length };
}
/** Daftar tanggal ringkas: [2,3,4,9] → "2–4, 9". */
function rangeTgl(ds) {
  const a = [...ds].sort((x, y) => x - y); const out = [];
  for (let i = 0; i < a.length; i++) { let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; out.push(j > i + 1 ? `${a[i]}–${a[j]}` : j === i + 1 ? `${a[i]}, ${a[j]}` : `${a[i]}`); i = j; }
  return out.join(', ');
}

function rincianTeks(logs) {
  const seen = new Set(); const lines = [];
  logs.forEach(l => {
    const t = (l.uraian || '').trim() + (l.unit ? ` (${l.unit.trim()})` : '');
    if (t.trim() && !seen.has(t)) { seen.add(t); lines.push(t); }
  });
  return lines.length > 1 ? lines.map(t => '- ' + t).join('\n') : (lines[0] || '');
}
