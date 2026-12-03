import type { ToolId } from './routes'

export interface SharedSnapshot {
  v: 2
  tool: ToolId
  payload: string
  meta?: Record<string, string>
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i])
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i)
  }
  return out
}

async function compressDeflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null
  try {
    const cs = new CompressionStream('deflate-raw')
    const writer = cs.writable.getWriter()
    await writer.write(new Uint8Array(data))
    await writer.close()
    const buf = await new Response(cs.readable).arrayBuffer()
    return new Uint8Array(buf)
  } catch {
    return null
  }
}

async function decompressDeflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null
  try {
    const ds = new DecompressionStream('deflate-raw')
    const writer = ds.writable.getWriter()
    await writer.write(new Uint8Array(data))
    await writer.close()
    const buf = await new Response(ds.readable).arrayBuffer()
    return new Uint8Array(buf)
  } catch {
    return null
  }
}

/**
 * Encodes a snapshot strictly into a URL #fragment (never transmitted in HTTP requests).
 */
export async function encodeShareHash(snapshot: SharedSnapshot): Promise<string> {
  const rawBytes = new TextEncoder().encode(JSON.stringify(snapshot))
  const compressed = await compressDeflateRaw(rawBytes)
  if (compressed && compressed.length < rawBytes.length) {
    return `#s=z.${bytesToBase64Url(compressed)}`
  }
  return `#s=p.${bytesToBase64Url(rawBytes)}`
}

export async function decodeShareHash(hash: string): Promise<SharedSnapshot | null> {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash
  if (!clean.startsWith('s=')) return null
  const body = clean.slice(2)
  const mode = body.slice(0, 2)
  const encoded = body.slice(2)

  try {
    const bytes = base64UrlToBytes(encoded)
    let rawBytes: Uint8Array | null = bytes
    if (mode === 'z.') {
      rawBytes = await decompressDeflateRaw(bytes)
    } else if (mode !== 'p.') {
      return null
    }
    if (!rawBytes) return null
    const parsed = JSON.parse(new TextDecoder().decode(rawBytes)) as SharedSnapshot
    if (parsed && parsed.v === 2 && typeof parsed.tool === 'string' && typeof parsed.payload === 'string') {
      return parsed
    }
    return null
  } catch {
    return null
  }
}
