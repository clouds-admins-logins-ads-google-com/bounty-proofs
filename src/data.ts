import autoCves from './cves.auto.json'
// Every string the site shows. Edit this file first.

export const BRAND = {
  name: 'BountyProofs',
  tagline: 'PoC bug bounty dan CVE terbaru — jelas, bisa diulang, tanpa drama.',
}

export const NAV = [
  { label: 'PoC', to: '/#arsip' },
  { label: 'CVE', to: '/#cve' },
  { label: 'Tentang', to: '/#tentang' },
] as const

export const HOME = {
  eyebrow: 'BountyProofs / 2026',
  title: ['PoC bug bounty dan CVE', 'yang bisa kamu', 'uji ulang sendiri.'],
  body: 'Setiap tulisan di sini punya satu tujuan: kamu bisa mengulang langkahnya sendiri. Ada request asli, alasan sebuah temuan dianggap valid, dan catatan kenapa triager menerimanya — bukan cuma tangkapan layar.',
  scroll: 'Lihat PoC',
  cveEyebrow: 'CVE terbaru',
  cveTitle: 'Yang sedang ramai',
  cveBody: 'Kerentanan yang paling banyak dibahas belakangan ini, lengkap dengan skor dan konteks singkat supaya kamu tahu harus mulai dari mana.',
  cveNote: 'CVE terbaru diambil otomatis dari Tenable dan diterjemahkan mesin. Detail resmi dan skor terbaru selalu ada di NVD.',
  listEyebrow: 'PoC',
  listTitle: 'PoC terbaru, siap diuji ulang',
}

export const ART = {
  caption: 'poc.txt · bukti, bukan klaim',
}

export type Cve = {
  id: string
  title: string
  vendor: string
  date: string
  cvss: number
  severity: 'Kritis' | 'Tinggi' | 'Sedang' | 'Rendah'
  slug: string
}

/*
  CVE otomatis dari Tenable (scripts/fetch-tenable-cves.mjs → src/cves.auto.json),
  tampil di atas daftar manual. Jalankan `bun run cve:sync` untuk memperbarui.
*/
const AUTO_CVES = autoCves as Cve[]

const MANUAL_CVES: Cve[] = [
  {
    id: 'CVE-2024-6387',
    title: 'regreSSHion: race condition di sshd yang berujung eksekusi kode root',
    vendor: 'OpenSSH',
    date: '2024-07-01',
    cvss: 8.1,
    severity: 'Tinggi',
    slug: 'cve-2024-6387-regresshion',
  },
  {
    id: 'CVE-2024-3094',
    title: 'Backdoor di xz/liblzma 5.6.0–5.6.1, disisipkan lewat tarball rilis',
    vendor: 'xz-utils',
    date: '2024-03-29',
    cvss: 10.0,
    severity: 'Kritis',
    slug: 'cve-2024-3094-xz-backdoor',
  },
  {
    id: 'CVE-2023-4863',
    title: 'Heap buffer overflow di libwebp saat mendekode gambar WebP lossless',
    vendor: 'libwebp',
    date: '2023-09-12',
    cvss: 8.8,
    severity: 'Tinggi',
    slug: 'cve-2023-4863-libwebp',
  },
  {
    id: 'CVE-2022-22965',
    title: 'Spring4Shell: data binding di Spring MVC membuka jalan ke remote code execution',
    vendor: 'Spring Framework',
    date: '2022-04-01',
    cvss: 9.8,
    severity: 'Kritis',
    slug: 'cve-2022-22965-spring4shell',
  },
  {
    id: 'CVE-2021-44228',
    title: 'Log4Shell: JNDI lookup di pesan log yang bisa dipicu dari input pengguna',
    vendor: 'Apache Log4j',
    date: '2021-12-10',
    cvss: 10.0,
    severity: 'Kritis',
    slug: 'cve-2021-44228-log4shell',
  },
]

const autoIds = new Set(AUTO_CVES.map((c) => c.id))
export const CVES: Cve[] = [...AUTO_CVES, ...MANUAL_CVES.filter((c) => !autoIds.has(c.id))]

export const ABOUT = {
  eyebrow: 'Tentang',
  title: 'Bug bounty bukan soal siapa paling cepat, tapi siapa paling jelas.',
  body: [
    'Banyak laporan bagus kalah bukan karena temuannya lemah, tapi karena tidak bisa direproduksi. BountyProofs ada untuk menutup jarak itu: langkah yang jelas, dampak yang jujur, dan bukti yang bisa diperiksa ulang kapan saja.',
    'Cakupannya kerentanan web dan browser — IDOR, race condition, business logic, sampai abuse fitur browser yang sering dianggap sepele. Kalau kamu menemukan hal serupa, catatan di sini bisa jadi titik awal sebelum menulis laporan sendiri.',
  ],
  facts: [
    { label: 'Fokus', value: 'Web & browser' },
    { label: 'Isi', value: 'PoC + CVE' },
    { label: 'Bahasa', value: 'Indonesia' },
  ],
}

export const FOOTER = {
  blurb: 'Catatan PoC bug bounty dan CVE terbaru. Ditulis supaya bisa diuji ulang, bukan cuma dipercaya.',
  columns: [
    { title: 'Situs', links: [['PoC', '/#arsip'], ['CVE', '/#cve'], ['Tentang', '/#tentang']] },
    { title: 'Lainnya', links: [['Status', '/api/health']] },
  ],
  legal: '© 2026 bountyproofs.com',
}
