export type SchemaTarget = 'openai-strict' | 'anthropic' | 'gemini'

export interface SchemaIssue {
  severity: 'error' | 'warn'
  path: string
  message: string
}

export interface SchemaConvertResult {
  toolName: string
  description: string
  outputSchema: Record<string, unknown>
  issues: SchemaIssue[]
  error?: string
}

export const SAMPLE_SCHEMA_INPUT = `{
  "name": "search_invoices",
  "description": "Search customer invoices by date range and status.",
  "parameters": {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "properties": {
      "customerId": {
        "type": "string",
        "description": "Customer UUID"
      },
      "status": {
        "type": "string",
        "enum": ["paid", "pending", "overdue"],
        "default": "pending"
      },
      "filters": {
        "type": "object",
        "properties": {
          "minAmount": { "type": "number" },
          "currency": { "type": "string" }
        }
      }
    },
    "required": ["customerId"]
  }
}`

function inferSchemaFromExample(val: unknown): Record<string, unknown> {
  if (val === null) return { type: 'null' }
  if (Array.isArray(val)) {
    return {
      type: 'array',
      items: val.length > 0 ? inferSchemaFromExample(val[0]) : { type: 'string' },
    }
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>
    const properties: Record<string, unknown> = {}
    const required: string[] = []
    for (const [k, v] of Object.entries(obj)) {
      properties[k] = inferSchemaFromExample(v)
      required.push(k)
    }
    return { type: 'object', properties, required }
  }
  if (typeof val === 'number') return { type: Number.isInteger(val) ? 'integer' : 'number' }
  if (typeof val === 'boolean') return { type: 'boolean' }
  return { type: 'string' }
}

function tryParseTsInterface(raw: string): { name: string; schema: Record<string, unknown> } | null {
  const match = raw.match(/(?:export\s+)?interface\s+([A-Za-z0-9_]+)\s*\{([\s\S]*)\}/)
  if (!match) return null
  const name = match[1]
  const body = match[2]
  const properties: Record<string, unknown> = {}
  const required: string[] = []

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim().replace(/;$/, '')
    if (!line || line.startsWith('//') || line.startsWith('/*')) continue
    const propMatch = line.match(/^([A-Za-z0-9_]+)(\?)?:\s*(.+)$/)
    if (!propMatch) continue
    const [, propName, optional, typeExpr] = propMatch
    const t = typeExpr.trim()
    let propSchema: Record<string, unknown> = { type: 'string' }
    if (t === 'number') propSchema = { type: 'number' }
    else if (t === 'boolean') propSchema = { type: 'boolean' }
    else if (t.endsWith('[]') || t.startsWith('Array<')) propSchema = { type: 'array', items: { type: 'string' } }
    else if (t.includes('|') && t.includes("'")) {
      const vals = [...t.matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1])
      if (vals.length > 0) propSchema = { type: 'string', enum: vals }
    }
    properties[propName] = propSchema
    if (!optional) required.push(propName)
  }

  return {
    name: name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase(),
    schema: { type: 'object', properties, required },
  }
}

function walkAndFix(
  node: Record<string, unknown>,
  target: SchemaTarget,
  path: string,
  issues: SchemaIssue[],
  autoFix: boolean
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...node }

  if (target === 'gemini') {
    for (const badKey of ['$schema', 'additionalProperties', 'default', 'const', '$defs', 'definitions']) {
      if (badKey in out) {
        issues.push({
          severity: 'error',
          path: `${path}.${badKey}`,
          message: `Gemini rejects "${badKey}" inside function parameter schemas.`,
        })
        if (autoFix) {
          if (badKey === 'const') {
            out.enum = [out.const]
          }
          delete out[badKey]
        }
      }
    }
  }

  if (out.type === 'object' || out.properties) {
    out.type = 'object'
    const props = (out.properties && typeof out.properties === 'object'
      ? out.properties
      : {}) as Record<string, unknown>
    const propKeys = Object.keys(props)

    if (target === 'openai-strict') {
      if (out.additionalProperties !== false) {
        issues.push({
          severity: 'error',
          path,
          message: 'OpenAI strict mode requires "additionalProperties: false" on every object.',
        })
        if (autoFix) out.additionalProperties = false
      }
      const existingReq = Array.isArray(out.required) ? out.required.map(String) : []
      const missingReq = propKeys.filter((k) => !existingReq.includes(k))
      if (missingReq.length > 0) {
        issues.push({
          severity: 'error',
          path: `${path}.required`,
          message: `OpenAI strict mode requires every property in "required" (missing: ${missingReq.join(', ')}). Make optional fields nullable.`,
        })
        if (autoFix) {
          out.required = [...propKeys]
        }
      }
    }

    const nextProps: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(props)) {
      if (v && typeof v === 'object') {
        const originalReq = Array.isArray(node.required) ? node.required.map(String) : []
        const fixedChild = walkAndFix(v as Record<string, unknown>, target, `${path}.${k}`, issues, autoFix)
        if (
          target === 'openai-strict' &&
          autoFix &&
          !originalReq.includes(k) &&
          typeof fixedChild.type === 'string'
        ) {
          fixedChild.type = [fixedChild.type, 'null']
        }
        nextProps[k] = fixedChild
      } else {
        nextProps[k] = v
      }
    }
    out.properties = nextProps
  }

  if (out.type === 'array' && out.items && typeof out.items === 'object') {
    out.items = walkAndFix(out.items as Record<string, unknown>, target, `${path}[]`, issues, autoFix)
  }

  return out
}

export function convertAndLintSchema(
  raw: string,
  target: SchemaTarget,
  autoFix: boolean
): SchemaConvertResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return {
      toolName: 'tool_fn',
      description: '',
      outputSchema: {},
      issues: [],
    }
  }

  let toolName = 'custom_tool'
  let description = 'Generated tool schema'
  let rootSchema: Record<string, unknown>

  const tsParsed = tryParseTsInterface(trimmed)
  if (tsParsed) {
    toolName = tsParsed.name
    rootSchema = tsParsed.schema
  } else {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          toolName,
          description,
          outputSchema: {},
          issues: [],
          error: 'Input must be a JSON object, JSON Schema, or TypeScript interface.',
        }
      }
      if (typeof parsed.name === 'string' && parsed.parameters && typeof parsed.parameters === 'object') {
        toolName = parsed.name
        description = typeof parsed.description === 'string' ? parsed.description : description
        rootSchema = parsed.parameters as Record<string, unknown>
      } else if (parsed.type === 'function' && parsed.function && typeof parsed.function === 'object') {
        const fn = parsed.function as Record<string, unknown>
        toolName = typeof fn.name === 'string' ? fn.name : toolName
        description = typeof fn.description === 'string' ? fn.description : description
        rootSchema = (fn.parameters as Record<string, unknown>) ?? { type: 'object', properties: {} }
      } else if ('type' in parsed || 'properties' in parsed || '$schema' in parsed) {
        rootSchema = parsed
      } else {
        rootSchema = inferSchemaFromExample(parsed)
      }
    } catch (err) {
      return {
        toolName,
        description,
        outputSchema: {},
        issues: [],
        error: err instanceof Error ? err.message : 'Invalid JSON or TypeScript syntax.',
      }
    }
  }

  const issues: SchemaIssue[] = []
  if (!/^[a-zA-Z_][a-zA-Z0-9_-]{0,63}$/.test(toolName)) {
    issues.push({
      severity: 'error',
      path: 'name',
      message: 'Function name must match ^[a-zA-Z_][a-zA-Z0-9_-]{0,63}$ across providers.',
    })
    if (autoFix) {
      toolName = toolName.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/^[^a-zA-Z_]/, 'fn_')
    }
  }

  const fixedParams = walkAndFix(rootSchema, target, 'parameters', issues, autoFix)

  let outputSchema: Record<string, unknown>
  if (target === 'openai-strict') {
    outputSchema = {
      type: 'function',
      function: {
        name: toolName,
        description,
        strict: true,
        parameters: fixedParams,
      },
    }
  } else if (target === 'anthropic') {
    outputSchema = {
      name: toolName,
      description,
      input_schema: fixedParams,
    }
  } else {
    outputSchema = {
      functionDeclarations: [
        {
          name: toolName,
          description,
          parameters: fixedParams,
        },
      ],
    }
  }

  return { toolName, description, outputSchema, issues }
}
