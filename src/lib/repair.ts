export type RepairOutputFormat = 'json' | 'typescript' | 'zod' | 'pydantic'

export interface RepairResult {
  fixedJson: string
  codeOutput: string
  repairs: string[]
  parsedValue: unknown
  error?: string
}

function stripCodeFenceAndProse(raw: string, repairs: string[]): string {
  const fenceMatch = raw.match(/```(?:json|jsonc|json5|javascript|ts)?\s*\r?\n([\s\S]*?)(?:```|$)/i)
  if (fenceMatch) {
    repairs.push('extracted payload from markdown code fence')
    return fenceMatch[1].trim()
  }
  const firstBrace = raw.search(/[{[]/)
  if (firstBrace > 0) {
    repairs.push('trimmed leading conversational prose before JSON root')
    return raw.slice(firstBrace).trim()
  }
  return raw.trim()
}

function sanitizeJsonCharacters(input: string, repairs: string[]): string {
  let out = ''
  let i = 0
  let strippedComments = false
  let normalizedQuotes = false
  let fixedPythonLiterals = false
  let quotedBareKeys = false

  while (i < input.length) {
    const ch = input[i]

    // Preserve double-quoted strings cleanly
    if (ch === '"') {
      out += ch
      i++
      while (i < input.length) {
        const sc = input[i]
        out += sc
        if (sc === '\\' && i + 1 < input.length) {
          out += input[++i]
          i++
          continue
        }
        i++
        if (sc === '"') break
      }
      continue
    }

    // Convert single-quoted strings to valid double-quoted strings
    if (ch === "'") {
      normalizedQuotes = true
      out += '"'
      i++
      while (i < input.length) {
        const sc = input[i]
        if (sc === '\\' && i + 1 < input.length) {
          const next = input[++i]
          if (next === "'") out += "'"
          else out += '\\' + next
          i++
          continue
        }
        if (sc === '"') {
          out += '\\"'
          i++
          continue
        }
        if (sc === "'") {
          i++
          break
        }
        out += sc
        i++
      }
      out += '"'
      continue
    }

    // Strip // line comments
    if (ch === '/' && input[i + 1] === '/') {
      strippedComments = true
      i += 2
      while (i < input.length && input[i] !== '\n') i++
      continue
    }

    // Strip /* block comments */
    if (ch === '/' && input[i + 1] === '*') {
      strippedComments = true
      i += 2
      while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i++
      i += 2
      continue
    }

    // Bare identifiers: Python True/False/None or unquoted object keys
    if (/[A-Za-z_$]/.test(ch)) {
      let ident = ''
      const start = i
      while (i < input.length && /[A-Za-z0-9_$-]/.test(input[i])) {
        ident += input[i++]
      }
      let look = i
      while (look < input.length && /\s/.test(input[look])) look++
      if (input[look] === ':') {
        quotedBareKeys = true
        out += JSON.stringify(ident)
      } else if (ident === 'True') {
        fixedPythonLiterals = true
        out += 'true'
      } else if (ident === 'False') {
        fixedPythonLiterals = true
        out += 'false'
      } else if (ident === 'None' || ident === 'undefined') {
        fixedPythonLiterals = true
        out += 'null'
      } else {
        out += input.slice(start, i)
      }
      continue
    }

    out += ch
    i++
  }

  if (strippedComments) repairs.push('removed JS // or /* */ comments')
  if (normalizedQuotes) repairs.push("normalized single quotes '...' to double quotes")
  if (fixedPythonLiterals) repairs.push('converted Python True/False/None to JSON literals')
  if (quotedBareKeys) repairs.push('quoted unquoted object keys')

  return out
}

function removeTrailingCommasAndBalance(input: string, repairs: string[]): string {
  // Remove trailing commas outside strings before } or ]
  let out = ''
  let inStr = false
  let i = 0
  let removedCommas = false

  while (i < input.length) {
    const ch = input[i]
    if (ch === '"') {
      inStr = !inStr
      out += ch
      i++
      continue
    }
    if (inStr && ch === '\\' && i + 1 < input.length) {
      out += ch + input[i + 1]
      i += 2
      continue
    }
    if (!inStr && ch === ',') {
      let look = i + 1
      while (look < input.length && /\s/.test(input[look])) look++
      if (look >= input.length || input[look] === '}' || input[look] === ']') {
        removedCommas = true
        i++
        continue
      }
    }
    out += ch
    i++
  }

  // If truncated inside a string, close the string
  if (inStr) {
    out += '"'
    repairs.push('closed truncated string literal at EOF')
  }

  // Strip dangling colon or partial key after comma at EOF
  const cleanedTail = out.replace(/,\s*$/, '').replace(/,\s*"[^"]*"\s*:\s*$/, '')
  if (cleanedTail !== out) {
    out = cleanedTail
    removedCommas = true
  }
  if (removedCommas) repairs.push('stripped trailing commas')

  // Balance unclosed { and [
  const stack: string[] = []
  let sStr = false
  for (let idx = 0; idx < out.length; idx++) {
    const c = out[idx]
    if (c === '"') {
      sStr = !sStr
      continue
    }
    if (sStr && c === '\\') {
      idx++
      continue
    }
    if (!sStr) {
      if (c === '{') stack.push('}')
      else if (c === '[') stack.push(']')
      else if ((c === '}' || c === ']') && stack.length > 0) stack.pop()
    }
  }

  if (stack.length > 0) {
    repairs.push(`auto-closed ${stack.length} truncated bracket(s) (${stack.reverse().join('')})`)
    out += stack.join('')
  }

  return out
}

function pascalCase(s: string): string {
  return s
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('') || 'Payload'
}

function toTypeScript(val: unknown, name = 'AgentPayload', indent = 0): string {
  const pad = '  '.repeat(indent)
  if (val === null) return 'null'
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') return typeof val
  if (Array.isArray(val)) {
    if (val.length === 0) return 'unknown[]'
    return `${toTypeScript(val[0], `${name}Item`, indent)}[]`
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>)
    if (entries.length === 0) return 'Record<string, unknown>'
    const lines = entries.map(([k, v]) => {
      const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k)
      return `${pad}  ${safeKey}: ${toTypeScript(v, pascalCase(k), indent + 1)};`
    })
    const body = `{\n${lines.join('\n')}\n${pad}}`
    return indent === 0 ? `export interface ${name} ${body}` : body
  }
  return 'unknown'
}

function toZod(val: unknown, indent = 0): string {
  const pad = '  '.repeat(indent)
  if (val === null) return 'z.null()'
  if (typeof val === 'string') return 'z.string()'
  if (typeof val === 'number') return Number.isInteger(val) ? 'z.number().int()' : 'z.number()'
  if (typeof val === 'boolean') return 'z.boolean()'
  if (Array.isArray(val)) {
    return `z.array(${val.length > 0 ? toZod(val[0], indent) : 'z.unknown()'})`
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>)
    if (entries.length === 0) return 'z.record(z.unknown())'
    const lines = entries.map(([k, v]) => {
      const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k)
      return `${pad}  ${safeKey}: ${toZod(v, indent + 1)},`
    })
    const obj = `z.object({\n${lines.join('\n')}\n${pad}})`
    return indent === 0 ? `import { z } from "zod";\n\nexport const AgentPayloadSchema = ${obj};` : obj
  }
  return 'z.unknown()'
}

function toPydantic(val: unknown): string {
  const classes: string[] = []
  const buildModel = (node: unknown, clsName: string): string => {
    if (node === null) return 'Any | None'
    if (typeof node === 'string') return 'str'
    if (typeof node === 'number') return Number.isInteger(node) ? 'int' : 'float'
    if (typeof node === 'boolean') return 'bool'
    if (Array.isArray(node)) {
      const inner = node.length > 0 ? buildModel(node[0], `${clsName}Item`) : 'Any'
      return `list[${inner}]`
    }
    if (typeof node === 'object') {
      const entries = Object.entries(node as Record<string, unknown>)
      const fields = entries.map(([k, v]) => {
        const pyType = buildModel(v, pascalCase(k))
        return `    ${k}: ${pyType}`
      })
      classes.push(
        `class ${clsName}(BaseModel):\n${fields.length > 0 ? fields.join('\n') : '    pass'}`
      )
      return clsName
    }
    return 'Any'
  }

  buildModel(val, 'AgentPayload')
  return `from typing import Any\nfrom pydantic import BaseModel\n\n\n${classes.join('\n\n\n')}`
}

export function repairAndConvertJson(raw: string, format: RepairOutputFormat): RepairResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { fixedJson: '', codeOutput: '', repairs: [], parsedValue: null }
  }

  const repairs: string[] = []
  let candidate = stripCodeFenceAndProse(trimmed, repairs)

  try {
    const direct = JSON.parse(candidate)
    const fixedJson = JSON.stringify(direct, null, 2)
    return {
      fixedJson,
      codeOutput: formatCode(direct, fixedJson, format),
      repairs,
      parsedValue: direct,
    }
  } catch {
    // Proceed through progressive repairs
  }

  candidate = sanitizeJsonCharacters(candidate, repairs)
  candidate = removeTrailingCommasAndBalance(candidate, repairs)

  try {
    const parsed = JSON.parse(candidate)
    const fixedJson = JSON.stringify(parsed, null, 2)
    return {
      fixedJson,
      codeOutput: formatCode(parsed, fixedJson, format),
      repairs,
      parsedValue: parsed,
    }
  } catch (err) {
    return {
      fixedJson: candidate,
      codeOutput: candidate,
      repairs,
      parsedValue: null,
      error: err instanceof Error ? err.message : 'Unable to parse repaired JSON.',
    }
  }
}

function formatCode(val: unknown, fixedJson: string, format: RepairOutputFormat): string {
  if (format === 'typescript') return toTypeScript(val)
  if (format === 'zod') return toZod(val)
  if (format === 'pydantic') return toPydantic(val)
  return fixedJson
}
