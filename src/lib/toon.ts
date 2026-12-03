import yaml from 'js-yaml'
import { estimateTokens } from './prompt'

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val)
}

function isPrimitive(val: unknown): val is string | number | boolean | null {
  return val === null || typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean'
}

function formatToonScalar(val: unknown): string {
  if (val === null) return 'null'
  if (typeof val === 'number' || typeof val === 'boolean') return String(val)
  const s = String(val)
  if (
    s === '' ||
    s === 'true' ||
    s === 'false' ||
    s === 'null' ||
    /^-?\d+(\.\d+)?$/.test(s) ||
    /[,\n\r:"\\]/.test(s) ||
    s.startsWith('- ') ||
    s.trim() !== s
  ) {
    return JSON.stringify(s)
  }
  return s
}

function getUniformKeys(arr: unknown[]): string[] | null {
  if (arr.length === 0) return null
  const first = arr[0]
  if (!isPlainObject(first)) return null
  const keys = Object.keys(first)
  if (keys.length === 0) return null

  for (const item of arr) {
    if (!isPlainObject(item)) return null
    const k = Object.keys(item)
    if (k.length !== keys.length) return null
    for (const key of keys) {
      if (!(key in item) || !isPrimitive(item[key])) return null
    }
  }
  return keys
}

function encodeNode(val: unknown, indent: number, keyName?: string): string[] {
  const pad = '  '.repeat(indent)

  if (isPrimitive(val)) {
    if (keyName !== undefined) return [`${pad}${keyName}: ${formatToonScalar(val)}`]
    return [`${pad}${formatToonScalar(val)}`]
  }

  if (Array.isArray(val)) {
    const prefix = keyName !== undefined ? `${pad}${keyName}[${val.length}]` : `${pad}[${val.length}]`
    if (val.length === 0) return [`${prefix}:`]

    if (val.every(isPrimitive)) {
      return [`${prefix}: ${val.map(formatToonScalar).join(',')}`]
    }

    const uniformKeys = getUniformKeys(val)
    if (uniformKeys) {
      const lines = [`${prefix}{${uniformKeys.join(',')}}:`]
      for (const row of val as Array<Record<string, unknown>>) {
        lines.push(`${pad}  ${uniformKeys.map((k) => formatToonScalar(row[k])).join(',')}`)
      }
      return lines
    }

    const lines = [`${prefix}:`]
    for (const item of val) {
      if (isPrimitive(item)) {
        lines.push(`${pad}  - ${formatToonScalar(item)}`)
      } else if (isPlainObject(item)) {
        const entries = Object.entries(item)
        if (entries.length === 0) {
          lines.push(`${pad}  - {}`)
        } else {
          const [firstK, firstV] = entries[0]
          if (isPrimitive(firstV)) {
            lines.push(`${pad}  - ${firstK}: ${formatToonScalar(firstV)}`)
          } else {
            lines.push(`${pad}  - ${firstK}:`)
            lines.push(...encodeNode(firstV, indent + 2))
          }
          for (let i = 1; i < entries.length; i++) {
            lines.push(...encodeNode(entries[i][1], indent + 2, entries[i][0]))
          }
        }
      } else {
        lines.push(...encodeNode(item, indent + 1))
      }
    }
    return lines
  }

  if (isPlainObject(val)) {
    const entries = Object.entries(val)
    const lines: string[] = []
    if (keyName !== undefined) {
      if (entries.length === 0) return [`${pad}${keyName}: {}`]
      lines.push(`${pad}${keyName}:`)
      for (const [k, v] of entries) {
        lines.push(...encodeNode(v, indent + 1, k))
      }
      return lines
    }
    for (const [k, v] of entries) {
      lines.push(...encodeNode(v, indent, k))
    }
    return lines
  }

  return []
}

export function encodeToToon(data: unknown): string {
  return encodeNode(data, 0).join('\n')
}

function parseScalar(raw: string): unknown {
  const s = raw.trim()
  if (s === '') return ''
  if (s === 'null') return null
  if (s === 'true') return true
  if (s === 'false') return false
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s)
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    try {
      if (s.startsWith('"')) return JSON.parse(s)
      return s.slice(1, -1)
    } catch {
      return s.slice(1, -1)
    }
  }
  return s
}

function splitCsvRow(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  let quoteChar = ''

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '\\' && i + 1 < line.length) {
        cur += ch + line[++i]
      } else if (ch === quoteChar) {
        inQuotes = false
        cur += ch
      } else {
        cur += ch
      }
    } else {
      if (ch === '"' || ch === "'") {
        inQuotes = true
        quoteChar = ch
        cur += ch
      } else if (ch === ',') {
        out.push(cur.trim())
        cur = ''
      } else {
        cur += ch
      }
    }
  }
  out.push(cur.trim())
  return out
}

interface LineEntry {
  indent: number
  text: string
}

function parseToonBlock(lines: LineEntry[], startIdx: number, minIndent: number): [unknown, number] {
  const obj: Record<string, unknown> = {}
  let i = startIdx

  while (i < lines.length) {
    const cur = lines[i]
    if (cur.indent < minIndent) break

    // Check tabular array header: key[N]{a,b,c}:
    const tabMatch = cur.text.match(/^([A-Za-z0-9_.-]+)?\[(\d+)\]\{([^}]+)\}:\s*$/)
    if (tabMatch) {
      const key = tabMatch[1]
      const fields = tabMatch[3].split(',').map((s) => s.trim())
      const rows: Array<Record<string, unknown>> = []
      i++
      while (i < lines.length && lines[i].indent > cur.indent) {
        const vals = splitCsvRow(lines[i].text)
        const rowObj: Record<string, unknown> = {}
        fields.forEach((f, idx) => {
          rowObj[f] = parseScalar(vals[idx] ?? '')
        })
        rows.push(rowObj)
        i++
      }
      if (!key && startIdx === 0 && Object.keys(obj).length === 0) return [rows, i]
      if (key) obj[key] = rows
      continue
    }

    // Check array header: key[N]: a,b,c OR nested block
    const arrMatch = cur.text.match(/^([A-Za-z0-9_.-]+)?\[(\d+)\]:(.*)$/)
    if (arrMatch) {
      const key = arrMatch[1]
      const inline = arrMatch[3].trim()
      if (inline) {
        const arr = splitCsvRow(inline).map(parseScalar)
        i++
        if (!key && startIdx === 0 && Object.keys(obj).length === 0) return [arr, i]
        if (key) obj[key] = arr
        continue
      }
      i++
      const list: unknown[] = []
      while (i < lines.length && lines[i].indent > cur.indent) {
        const itemLine = lines[i]
        if (itemLine.text.startsWith('- ')) {
          const rest = itemLine.text.slice(2).trim()
          const kv = rest.match(/^([A-Za-z0-9_.-]+):\s*(.*)$/)
          if (kv) {
            const itemObj: Record<string, unknown> = {}
            if (kv[2]) {
              itemObj[kv[1]] = parseScalar(kv[2])
              i++
            } else {
              i++
              const [nested, nextI] = parseToonBlock(lines, i, itemLine.indent + 2)
              itemObj[kv[1]] = nested
              i = nextI
            }
            if (i < lines.length && lines[i].indent > itemLine.indent) {
              const [more, nextI] = parseToonBlock(lines, i, itemLine.indent + 2)
              if (isPlainObject(more)) Object.assign(itemObj, more)
              i = nextI
            }
            list.push(itemObj)
          } else {
            list.push(parseScalar(rest))
            i++
          }
        } else {
          break
        }
      }
      if (!key && startIdx === 0 && Object.keys(obj).length === 0) return [list, i]
      if (key) obj[key] = list
      continue
    }

    // Plain key: value or key: (nested object)
    const kvMatch = cur.text.match(/^([^:]+):\s*(.*)$/)
    if (kvMatch) {
      const key = kvMatch[1].trim().replace(/^["']|["']$/g, '')
      const rest = kvMatch[2].trim()
      if (rest === '{}') {
        obj[key] = {}
        i++
      } else if (rest) {
        obj[key] = parseScalar(rest)
        i++
      } else {
        i++
        const [nested, nextI] = parseToonBlock(lines, i, cur.indent + 1)
        obj[key] = nested
        i = nextI
      }
      continue
    }

    i++
  }

  return [obj, i]
}

export function decodeFromToon(raw: string): unknown {
  const entries: LineEntry[] = []
  for (const rawLine of raw.split(/\r?\n/)) {
    if (!rawLine.trim()) continue
    const indent = rawLine.length - rawLine.trimStart().length
    entries.push({ indent, text: rawLine.trim() })
  }
  if (entries.length === 0) return {}
  const [val] = parseToonBlock(entries, 0, entries[0].indent)
  return val
}

export interface ToonConversionResult {
  output: string
  jsonTokens: number
  toonTokens: number
  yamlTokens: number
  savingsPct: number
  error?: string
}

export function convertToonAndMeasure(
  raw: string,
  direction: 'json-to-toon' | 'toon-to-json'
): ToonConversionResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { output: '', jsonTokens: 0, toonTokens: 0, yamlTokens: 0, savingsPct: 0 }
  }

  try {
    let data: unknown
    let toonText: string
    let jsonPretty: string

    if (direction === 'json-to-toon') {
      data = JSON.parse(trimmed)
      toonText = encodeToToon(data)
      jsonPretty = JSON.stringify(data, null, 2)
    } else {
      data = decodeFromToon(trimmed)
      toonText = trimmed
      jsonPretty = JSON.stringify(data, null, 2)
    }

    const yamlText = yaml.dump(data, { indent: 2, noRefs: true })
    const jsonTokens = estimateTokens(jsonPretty)
    const toonTokens = estimateTokens(toonText)
    const yamlTokens = estimateTokens(yamlText)
    const savingsPct =
      jsonTokens > 0 ? Math.max(0, ((jsonTokens - toonTokens) / jsonTokens) * 100) : 0

    return {
      output: direction === 'json-to-toon' ? toonText : jsonPretty,
      jsonTokens,
      toonTokens,
      yamlTokens,
      savingsPct,
    }
  } catch (err) {
    return {
      output: '',
      jsonTokens: 0,
      toonTokens: 0,
      yamlTokens: 0,
      savingsPct: 0,
      error: err instanceof Error ? err.message : 'Unable to parse input.',
    }
  }
}
