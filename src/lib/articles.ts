import { marked } from 'marked'

/*
  Articles are plain markdown files in /articles. Vite inlines them at build
  time (raw text), so there is no fetch, no database and no admin page: add a
  file, and it appears.

  Frontmatter is a small `---` block at the top, in the shape blog exports
  (Hashnode, etc.) already use:
    title: ...            (required)
    date: 2026-11-24      (or a full ISO timestamp)
    excerpt: ...          (optional; the first paragraph is used when missing)
    tags: desain, animasi (or a `- tag` list)
    coverImage, slug      (ignored)
*/

export type Article = {
  slug: string
  title: string
  date: string
  excerpt: string
  /** True when the excerpt was taken from the body, so the article page can skip it. */
  excerptIsAuto: boolean
  tags: string[]
  html: string
  minutes: number
}

const sources = import.meta.glob('/articles/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** `\U0001F525` and `\_` show up in exported titles; turn them back into text. */
function decodeEscapes(value: string) {
  return value
    .replace(/\\U([0-9a-fA-F]{8})/g, (_match, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_match, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\\([_*`'"[\]#])/g, '$1')
}

/** A single YAML scalar: plain, single-quoted, or double-quoted. */
function scalar(raw: string) {
  const value = raw.trim()
  if (value.length > 1 && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/''/g, "'")
  }
  if (value.length > 1 && value.startsWith('"') && value.endsWith('"')) {
    return decodeEscapes(value.slice(1, -1))
  }
  return decodeEscapes(value)
}

function parseFrontmatter(source: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source)
  const fields: Record<string, string> = {}
  const tags: string[] = []
  let body = source
  if (!match) return { fields, tags, body }

  body = source.slice(match[0].length)
  const lines = match[1].split(/\r?\n/)
  let key = ''

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line.trim() || line.trimStart().startsWith('#')) continue

    const item = /^\s+-\s+(.*)$/.exec(line)
    if (item && key) {
      if (key === 'tags') tags.push(scalar(item[1]))
      continue
    }

    const at = line.indexOf(':')
    if (at < 1 || /^\s/.test(line)) continue
    key = line.slice(0, at).trim().toLowerCase()
    const rest = line.slice(at + 1).trim()

    // Folded (`>-`) or literal (`|`) block: the value continues, indented.
    if (/^[>|][+-]?$/.test(rest)) {
      const collected: string[] = []
      while (i + 1 < lines.length && (lines[i + 1].trim() === '' || /^\s+\S/.test(lines[i + 1]))) {
        collected.push(lines[++i].trim())
      }
      const parts = collected.filter(Boolean)
      fields[key] = rest.startsWith('|') ? parts.join('\n') : parts.join(' ')
      continue
    }

    fields[key] = rest ? scalar(rest) : ''
  }

  // `tags: cve, java` on one line.
  if (fields.tags) {
    for (const tag of fields.tags.replace(/^\[|\]$/g, '').split(',')) {
      const value = scalar(tag)
      if (value) tags.push(value)
    }
  }

  return { fields, tags: [...new Set(tags)], body }
}

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')

/** marked does not emit heading ids; the article page's mini table of contents needs them. */
function withHeadingIds(html: string) {
  return html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_match, level: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, '').trim()
    return `<h${level} id="${slugify(text)}">${inner}</h${level}>`
  })
}

/** `![alt](url align="center")` is an export artifact; marked would treat it as a broken URL. */
function cleanMarkdown(markdown: string) {
  return markdown.replace(/(!\[[^\]]*\]\()([^)\s]+)\s+align="?[a-z]+"?\)/g, '$1$2)')
}

function plainText(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>#~|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function excerptOf(markdown: string, max = 170) {
  const text = plainText(markdown)
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > 60 ? cut.slice(0, space) : cut).trim()}…`
}

function readingMinutes(markdown: string) {
  const words = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`|-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

/** ISO timestamp or `YYYY-MM-DD`; 0 when unparseable. */
const time = (iso: string) => {
  const parsed = Date.parse(iso.includes('T') ? iso : `${iso}T00:00:00`)
  return Number.isNaN(parsed) ? 0 : parsed
}

export const articles: Article[] = Object.entries(sources)
  .map(([path, source]) => {
    const slug = path.split('/').pop()!.replace(/\.md$/, '')
    const { fields, tags, body } = parseFrontmatter(source)
    return {
      slug,
      title: fields.title || slug.replace(/-/g, ' '),
      date: fields.date || '1970-01-01',
      excerpt: fields.excerpt || excerptOf(body),
      excerptIsAuto: !fields.excerpt,
      tags,
      html: withHeadingIds(marked.parse(cleanMarkdown(body), { async: false }) as string),
      minutes: readingMinutes(body),
    }
  })
  .sort((a, b) => time(b.date) - time(a.date) || b.slug.localeCompare(a.slug))

export const getArticle = (slug: string) => articles.find((a) => a.slug === slug)

/** Daftar PoC di beranda: tanpa artikel CVE otomatis (tag `otomatis`), yang sudah tampil di daftar CVE. */
export const pocArticles = articles.filter((a) => !a.tags.includes('otomatis'))

export const formatDate = (iso: string) => {
  const parsed = time(iso)
  if (!parsed) return iso
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(parsed),
  )
}
