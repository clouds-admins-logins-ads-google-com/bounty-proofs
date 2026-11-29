#!/usr/bin/env node
/*
  Ambil CVE terbaru dari https://www.tenable.com/cve/newest, terjemahkan ke
  Bahasa Indonesia, lalu tulis:
    - articles/cve-xxxx-nnnn.md      (satu artikel per CVE, dilewati kalau sudah ada)
    - src/cves.auto.json             (daftar CVE untuk beranda, terbaru dulu)

  Pemakaian:
    node scripts/fetch-tenable-cves.mjs              # 10 CVE terbaru
    node scripts/fetch-tenable-cves.mjs --limit 25
    node scripts/fetch-tenable-cves.mjs --min-severity high   # hanya High/Critical
    node scripts/fetch-tenable-cves.mjs --dry-run    # tampilkan saja, tidak menulis file

  Env opsional:
    CVE_LIMIT, CVE_MIN_SEVERITY, CVE_KEEP (jumlah entri di cves.auto.json, default 40)
*/
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ARTICLES_DIR = join(ROOT, 'articles')
const INDEX_FILE = join(ROOT, 'src', 'cves.auto.json')
const UA = 'Mozilla/5.0 (compatible; BountyProofsCveSync/1.0)'

const args = process.argv.slice(2)
const argValue = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const LIMIT = Number(argValue('--limit') ?? process.env.CVE_LIMIT ?? 10)
const KEEP = Number(process.env.CVE_KEEP ?? 40)
const MIN_SEVERITY = (argValue('--min-severity') ?? process.env.CVE_MIN_SEVERITY ?? 'low').toLowerCase()
const DRY_RUN = args.includes('--dry-run')

const SEVERITY_RANK = { none: 0, low: 1, medium: 2, high: 3, critical: 4 }
const SEVERITY_ID = { critical: 'Kritis', high: 'Tinggi', medium: 'Sedang', low: 'Rendah', none: 'Rendah' }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchText(url, tries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,application/json' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch (error) {
      if (attempt >= tries) throw new Error(`${url}: ${error.message}`)
      await sleep(1000 * attempt)
    }
  }
}

/** Tenable memakai Next.js; datanya ada di <script id="__NEXT_DATA__">. */
function nextData(html) {
  const match = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html)
  if (!match) throw new Error('__NEXT_DATA__ tidak ditemukan; struktur halaman Tenable mungkin berubah')
  return JSON.parse(match[1]).props.pageProps
}

async function listNewest() {
  const page = nextData(await fetchText('https://www.tenable.com/cve/newest'))
  return (page.cves ?? []).map((hit) => ({ id: hit._id, ...hit._source }))
}

async function cveDetail(id) {
  const page = nextData(await fetchText(`https://www.tenable.com/cve/${id}`))
  if (!page.cve) throw new Error(`${id}: detail kosong`)
  return page.cve
}

/* ---------- terjemahan ---------- */

/** Endpoint publik Google Translate (tanpa API key). Teks dipotong per kalimat agar < 4000 karakter. */
async function translateChunk(text) {
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=id&dt=t&q=' + encodeURIComponent(text)
  const data = JSON.parse(await fetchText(url))
  return data[0].map((part) => part[0]).join('')
}

const cache = new Map()
async function translate(text) {
  const clean = (text ?? '').trim()
  if (!clean) return ''
  if (cache.has(clean)) return cache.get(clean)

  // Lindungi path, nama fungsi, dan versi supaya tidak ikut diterjemahkan.
  const kept = []
  const masked = clean.replace(/(`[^`]+`|\/[\w./-]+|\b\w+\(\)|\b\w+_\w+\b|\b\d+(?:\.\d+){1,}\w*\b)/g, (m) => {
    kept.push(m)
    return `[[${kept.length - 1}]]`
  })

  const sentences = masked.match(/[^.!?]+[.!?]*\s*/g) ?? [masked]
  const chunks = []
  let current = ''
  for (const s of sentences) {
    if ((current + s).length > 3500 && current) {
      chunks.push(current)
      current = ''
    }
    current += s
  }
  if (current) chunks.push(current)

  let out = ''
  for (const chunk of chunks) {
    try {
      out += await translateChunk(chunk)
    } catch (error) {
      console.warn(`  ! terjemahan gagal (${error.message}), memakai teks asli`)
      out += chunk
    }
    await sleep(300)
  }
  const result = out.replace(/\[\[\s*(\d+)\s*\]\]/g, (_m, i) => kept[Number(i)] ?? '').trim()
  cache.set(clean, result)
  return result
}

/* ---------- penyusun artikel ---------- */

function vendorProduct(cpes = []) {
  const items = [
    ...new Set(
      cpes.map((cpe) => {
        const [, , , vendor, product] = cpe.split(':')
        const nice = (s) => (s ?? '').replace(/_/g, ' ')
        return [nice(vendor), nice(product)].filter(Boolean).join(' ')
      }),
    ),
  ].filter(Boolean)
  return items
}

function guessVendor(cve) {
  const products = vendorProduct(cve.cpe)
  if (products.length) {
    const vendor = cve.cpe[0].split(':')[3]?.replace(/_/g, ' ') ?? ''
    return vendor.charAt(0).toUpperCase() + vendor.slice(1)
  }
  // Tanpa CPE: ambil frasa setelah "in" pada kalimat pertama, misal "in TRENDnet TEW-751DR".
  const desc = cve.description ?? ''
  // "ntfy before v2.38.3 ...", "mcp-video-analyzer 0.2.0 before ..."
  const lead = /^([\w@./-]+)\s+(?:before|prior|through|versions?|v?\d)/i.exec(desc)
  if (lead && !/^(a|an|the|in|this)$/i.test(lead[1])) return lead[1]
  const m = /\bin\s+([A-Z][\w.+-]*(?:\s+[A-Z0-9][\w.+-]*){0,2})/.exec(desc)
  if (m) return m[1]
  // "HCL Verse for Android ..." → dua kata pertama yang berhuruf kapital.
  const caps = /^([A-Z][\w.+-]*(?:\s+[A-Z][\w.+-]*)?)/.exec(desc)
  if (caps && !/^(A|An|The|This|In)$/.test(caps[1].split(' ')[0])) return caps[1]
  const plain = /\bfound in\s+([\w.+-]+)/i.exec(desc)
  return plain ? plain[1] : 'Tidak diketahui'
}

function pickScore(cve) {
  for (const v of ['cvss4', 'cvss3', 'cvss2']) {
    const score = cve[`${v}_base_score`]
    if (typeof score === 'number') return { score, version: v.toUpperCase().replace('CVSS', 'CVSS v'), vector: cve[`${v}_base_vector`] }
  }
  return { score: 0, version: '', vector: '' }
}

function yamlString(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`
}

function shortTitle(text, max = 110) {
  // Akhir kalimat = titik yang diikuti spasi/akhir teks, jadi "1.03B01" tidak ikut terpotong.
  const sentences = text.match(/[\s\S]*?[.!?](?=\s|$)|[\s\S]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [text]
  let first = sentences[0]
  // Kalimat pembuka seperti "Sebuah cacat ditemukan di GIMP." terlalu umum; sambung kalimat kedua.
  if (first.length < 50 && sentences[1]) first = `${first.replace(/[.!?]$/, '')}: ${sentences[1]}`
  first = first.replace(/[.!?]$/, '')
  if (first.length <= max) return first
  return first.slice(0, max).replace(/\s+\S*$/, '') + '…'
}

const REF_LABEL = {
  exploits: 'Exploit / PoC publik',
  advisories: 'Advisory resmi',
  intelligence: 'Intelijen ancaman',
  blogs: 'Blog & analisis',
  other: 'Referensi lain',
}

async function buildArticle(cve) {
  const id = cve.public_display ?? cve.doc_id
  const slug = id.toLowerCase()
  const severityKey = (cve.severity ?? 'none').toLowerCase()
  const severity = SEVERITY_ID[severityKey] ?? 'Rendah'
  const { score, version, vector } = pickScore(cve)
  const date = (cve.publication_date ?? cve.nvd_published ?? new Date().toISOString()).slice(0, 10)
  const vendor = guessVendor(cve)
  const products = vendorProduct(cve.cpe)

  const descId = await translate(cve.description)
  const title = shortTitle(descId)

  const lines = []
  lines.push('---')
  lines.push(`title: ${yamlString(`${id}: ${title}`)}`)
  lines.push(`date: ${date}`)
  lines.push(`tags: cve, ${severity.toLowerCase()}, tenable, otomatis`)
  lines.push('---')
  lines.push('')
  lines.push(descId)
  lines.push('')
  lines.push('## Ringkasan')
  lines.push('')
  lines.push(`| | |`)
  lines.push(`|---|---|`)
  lines.push(`| ID | \`${id}\` |`)
  lines.push(`| Tingkat keparahan | **${severity}** (${cve.severity ?? '-'}) |`)
  if (version) lines.push(`| Skor ${version} | **${score.toFixed(1)}** |`)
  if (vector) lines.push(`| Vektor | \`${vector}\` |`)
  if (typeof cve.epss_score === 'number') lines.push(`| EPSS | ${(cve.epss_score * 100).toFixed(2)}% peluang dieksploitasi dalam 30 hari |`)
  lines.push(`| CISA KEV | ${cve.cisa_kev_status ? '**Ya**, sudah dieksploitasi di dunia nyata' : 'Tidak'} |`)
  lines.push(`| Dipublikasikan | ${date} |`)
  lines.push('')

  if (products.length) {
    lines.push('## Produk terdampak')
    lines.push('')
    for (const p of products) lines.push(`- ${p}`)
    lines.push('')
  }

  const cats = cve.reference_categories ?? {}
  const hasRefs = Object.values(cats).some((list) => list?.length)
  if (hasRefs) {
    lines.push('## Referensi')
    lines.push('')
    for (const [key, label] of Object.entries(REF_LABEL)) {
      const list = (cats[key] ?? []).filter((r) => r.display !== false)
      if (!list.length) continue
      lines.push(`**${label}**`)
      lines.push('')
      for (const r of list) lines.push(`- <${r.url}>`)
      lines.push('')
    }
  }

  lines.push('## Catatan')
  lines.push('')
  lines.push(
    'Artikel ini dibuat otomatis dari data Tenable dan diterjemahkan mesin ke Bahasa Indonesia, jadi istilah teknis bisa kurang pas. Rujuk deskripsi asli di bawah sebelum mengambil keputusan, dan jangan menguji exploit publik pada sistem yang bukan milikmu.',
  )
  lines.push('')
  lines.push('<details><summary>Deskripsi asli (English)</summary>')
  lines.push('')
  lines.push(cve.description ?? '')
  lines.push('')
  lines.push('</details>')
  lines.push('')
  lines.push(`Sumber: [Tenable ${id}](https://www.tenable.com/cve/${id}) · [NVD ${id}](https://nvd.nist.gov/vuln/detail/${id})`)
  lines.push('')

  return {
    markdown: lines.join('\n'),
    entry: { id, title, vendor, date, cvss: Number(score.toFixed(1)), severity, slug },
  }
}

/* ---------- main ---------- */

async function main() {
  console.log(`Mengambil daftar CVE terbaru dari Tenable…`)
  const minRank = SEVERITY_RANK[MIN_SEVERITY] ?? 0
  const newest = (await listNewest()).filter(
    (c) => (SEVERITY_RANK[(c.severity ?? 'none').toLowerCase()] ?? 0) >= minRank,
  )
  const targets = newest.slice(0, LIMIT)
  console.log(`  ${newest.length} CVE lolos filter, memproses ${targets.length}.`)

  let index = []
  try {
    index = JSON.parse(await readFile(INDEX_FILE, 'utf8'))
  } catch {
    index = []
  }
  const known = new Set(index.map((c) => c.id))

  let created = 0
  for (const item of targets) {
    const file = join(ARTICLES_DIR, `${item.id.toLowerCase()}.md`)
    if (existsSync(file) && known.has(item.id)) {
      console.log(`  = ${item.id} sudah ada, dilewati`)
      continue
    }
    try {
      const detail = await cveDetail(item.id)
      const { markdown, entry } = await buildArticle(detail)
      if (DRY_RUN) {
        console.log(`\n----- ${file} -----\n${markdown}`)
      } else {
        if (!existsSync(file)) await writeFile(file, markdown)
        index = [entry, ...index.filter((c) => c.id !== entry.id)]
      }
      created++
      console.log(`  + ${entry.id} [${entry.severity} ${entry.cvss}] ${entry.title}`)
    } catch (error) {
      console.warn(`  ! ${item.id} gagal: ${error.message}`)
    }
    await sleep(800)
  }

  if (!DRY_RUN) {
    index.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id, 'en', { numeric: true }))
    await writeFile(INDEX_FILE, JSON.stringify(index.slice(0, KEEP), null, 2) + '\n')
  }
  console.log(`Selesai: ${created} CVE baru${DRY_RUN ? ' (dry run, tidak ada file ditulis)' : ''}.`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
