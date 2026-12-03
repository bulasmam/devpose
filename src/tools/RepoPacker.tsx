import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, FolderOpen } from 'lucide-react'
import { toast } from 'sonner'
import { ToggleSwitch } from '../components/ui/RadixPrimitives'
import {
  PackFormat,
  PackedFile,
  SAMPLE_DEMO_REPO_FILES,
  buildPackedPrompt,
  createPackedFile,
  recountFilesExactBpe,
  shouldIgnoreDirName,
  shouldIgnorePath,
} from '../lib/repoPacker'

export interface RepoPackerPresetPayload {
  id: number
  loadDemo?: boolean
}

interface RepoPackerProps {
  preset?: RepoPackerPresetPayload | null
}

const MAX_FILE_BYTES = 350_000
const MAX_TOTAL_FILES = 350

async function collectFromFileList(
  fileList: FileList,
  ignoreSecrets: boolean
): Promise<{ files: PackedFile[]; projectName: string; skipped: number }> {
  const entries = Array.from(fileList)
  let skipped = 0
  let rootName = 'repository'
  const loaded: PackedFile[] = []

  for (const file of entries) {
    const relPath =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    const cleanRel = relPath.replace(/\\/g, '/')
    if (cleanRel.includes('/')) {
      rootName = cleanRel.split('/')[0] || rootName
    }
    const stripped = cleanRel.includes('/') ? cleanRel.split('/').slice(1).join('/') : cleanRel
    if (!stripped || shouldIgnorePath(stripped, ignoreSecrets) || file.size > MAX_FILE_BYTES) {
      skipped++
      continue
    }
    if (loaded.length >= MAX_TOTAL_FILES) {
      skipped++
      continue
    }
    const content = await file.text()
    if (content.includes('\u0000')) {
      skipped++
      continue
    }
    loaded.push(createPackedFile(stripped, content))
  }

  return { files: loaded, projectName: rootName, skipped }
}

interface EntryLike {
  isFile: boolean
  isDirectory: boolean
  name: string
  fullPath: string
  file?: (cb: (f: File) => void) => void
  createReader?: () => { readEntries: (cb: (entries: EntryLike[]) => void) => void }
}

async function readAllDirEntries(entry: EntryLike): Promise<EntryLike[]> {
  const reader = entry.createReader?.()
  if (!reader) return []
  const all: EntryLike[] = []
  while (true) {
    const batch = await new Promise<EntryLike[]>((resolve) => reader.readEntries(resolve))
    if (batch.length === 0) break
    all.push(...batch)
  }
  return all
}

async function collectDroppedEntries(
  items: DataTransferItemList,
  ignoreSecrets: boolean
): Promise<{ files: PackedFile[]; projectName: string; skipped: number }> {
  const loaded: PackedFile[] = []
  let skipped = 0
  let projectName = 'repository'

  const walk = async (entry: EntryLike, rootPrefix: string) => {
    if (loaded.length >= MAX_TOTAL_FILES) {
      skipped++
      return
    }
    if (entry.isDirectory) {
      if (shouldIgnoreDirName(entry.name)) {
        skipped++
        return
      }
      const children = await readAllDirEntries(entry)
      for (const child of children) {
        await walk(child, rootPrefix)
      }
      return
    }
    if (entry.isFile && entry.file) {
      const rel = entry.fullPath.replace(/^\/+/, '')
      const stripped = rootPrefix && rel.startsWith(`${rootPrefix}/`)
        ? rel.slice(rootPrefix.length + 1)
        : rel
      if (shouldIgnorePath(stripped, ignoreSecrets)) {
        skipped++
        return
      }
      const file = await new Promise<File>((resolve) => entry.file!(resolve))
      if (file.size > MAX_FILE_BYTES) {
        skipped++
        return
      }
      const text = await file.text()
      if (text.includes('\u0000')) {
        skipped++
        return
      }
      loaded.push(createPackedFile(stripped, text))
    }
  }

  for (const item of Array.from(items)) {
    const getEntry = (item as DataTransferItem & { webkitGetAsEntry?: () => EntryLike | null })
      .webkitGetAsEntry
    const entry = getEntry?.call(item)
    if (entry) {
      if (entry.isDirectory && projectName === 'repository') {
        projectName = entry.name
      }
      await walk(entry, entry.isDirectory ? entry.name : '')
    }
  }

  return { files: loaded, projectName, skipped }
}

export default function RepoPacker({ preset }: RepoPackerProps) {
  const [projectName, setProjectName] = useState('agent-gateway')
  const [files, setFiles] = useState<PackedFile[]>(() =>
    SAMPLE_DEMO_REPO_FILES.map((f) => createPackedFile(f.path, f.content))
  )
  const [format, setFormat] = useState<PackFormat>('xml')
  const [ignoreSecrets, setIgnoreSecrets] = useState(true)
  const [sortByTokens, setSortByTokens] = useState(true)
  const [filter, setFilter] = useState('')
  const [exactBpeReady, setExactBpeReady] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [copied, setCopied] = useState(false)
  const folderInputRef = useRef<HTMLInputElement | null>(null)

  const runExactRecount = (targetFiles: PackedFile[]) => {
    setExactBpeReady(false)
    recountFilesExactBpe(targetFiles, 'o200k_base')
      .then((updated) => {
        setFiles(updated)
        setExactBpeReady(true)
      })
      .catch(() => {
        setExactBpeReady(false)
      })
  }

  useEffect(() => {
    runExactRecount(files)
  }, [])

  useEffect(() => {
    if (!preset?.loadDemo) return
    const demo = SAMPLE_DEMO_REPO_FILES.map((f) => createPackedFile(f.path, f.content))
    setProjectName('agent-gateway')
    setFiles(demo)
    runExactRecount(demo)
  }, [preset?.id])

  const loadFolder = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const res = await collectFromFileList(fileList, ignoreSecrets)
    setProjectName(res.projectName)
    setFiles(res.files)
    runExactRecount(res.files)
    toast.success(`packed ${res.files.length} files (${res.skipped} ignored/binary skipped)`)
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      const res = await collectDroppedEntries(e.dataTransfer.items, ignoreSecrets)
      if (res.files.length > 0) {
        setProjectName(res.projectName)
        setFiles(res.files)
        runExactRecount(res.files)
        toast.success(`packed ${res.files.length} files locally (${res.skipped} skipped)`)
        return
      }
    }
    if (e.dataTransfer.files?.length) {
      await loadFolder(e.dataTransfer.files)
    }
  }

  const visibleFiles = useMemo(() => {
    const q = filter.trim().toLowerCase()
    const filtered = q ? files.filter((f) => f.path.toLowerCase().includes(q)) : files
    return [...filtered].sort((a, b) =>
      sortByTokens ? b.tokens - a.tokens : a.path.localeCompare(b.path)
    )
  }, [files, filter, sortByTokens])

  const selectedFiles = useMemo(() => files.filter((f) => f.selected), [files])
  const totalTokens = useMemo(
    () => selectedFiles.reduce((sum, f) => sum + f.tokens, 0),
    [selectedFiles]
  )
  const totalBytes = useMemo(
    () => selectedFiles.reduce((sum, f) => sum + f.bytes, 0),
    [selectedFiles]
  )

  const packedOutput = useMemo(
    () => buildPackedPrompt(files, format, projectName),
    [files, format, projectName]
  )
  const previewTruncated = packedOutput.length > 42_000
  const previewText = previewTruncated
    ? `${packedOutput.slice(0, 42_000)}\n\n# ... preview truncated in DOM (${packedOutput.length.toLocaleString()} chars total). Copy / Download exports 100%.`
    : packedOutput

  const toggleFile = (path: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.path === path ? { ...f, selected: !f.selected } : f))
    )
  }

  const setAllSelected = (selected: boolean) => {
    const q = filter.trim().toLowerCase()
    setFiles((prev) =>
      prev.map((f) => {
        if (!q || f.path.toLowerCase().includes(q)) {
          return { ...f, selected }
        }
        return f
      })
    )
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(packedOutput)
    setCopied(true)
    toast.success(`copied ${selectedFiles.length} files (${totalTokens.toLocaleString()} tokens)`)
    setTimeout(() => setCopied(false), 1400)
  }

  const handleDownload = () => {
    const ext = format === 'xml' ? 'xml' : format === 'markdown' ? 'md' : 'txt'
    const blob = new Blob([packedOutput], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${projectName}-packed.${ext}`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`downloaded ${projectName}-packed.${ext}`)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        if (!dragging) setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false)
      }}
      onDrop={handleDrop}
      className="relative space-y-4"
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border border-[var(--color-accent)] bg-[var(--color-paper)]/90">
          <div className="border border-[var(--color-accent)] bg-[var(--color-paper-2)] px-5 py-3 text-xs text-[var(--color-accent)]">
            &gt; drop local project folder to pack into prompt (0 B uploaded)
          </div>
        </div>
      )}

      {/* Top Controls */}
      <div className="t-well flex flex-wrap items-center justify-between gap-3 px-4 py-0">
        <div className="flex flex-wrap items-center gap-5">
          {(
            [
              { id: 'xml', label: 'xml (frontier)' },
              { id: 'markdown', label: 'markdown' },
              { id: 'manifest', label: 'token tree' },
            ] as const
          ).map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              onClick={() => setFormat(fmt.id)}
              className={`border-b-2 py-3 text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
                format === fmt.id
                  ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                  : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
              }`}
            >
              {fmt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 py-2">
          <input
            ref={folderInputRef}
            type="file"
            webkitdirectory=""
            multiple
            className="hidden"
            onChange={(e) => {
              void loadFolder(e.target.files)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="t-btn-primary inline-flex items-center gap-1.5 px-3 py-1 text-xs"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            pick local folder
          </button>
          <button
            type="button"
            onClick={() => {
              const demo = SAMPLE_DEMO_REPO_FILES.map((f) => createPackedFile(f.path, f.content))
              setProjectName('agent-gateway')
              setFiles(demo)
              runExactRecount(demo)
              toast.info('loaded demo repository')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            demo repo
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-[var(--color-rule)] border border-[var(--color-rule)] bg-[var(--color-paper-2)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># selected files</div>
          <div className="t-figure mt-1 text-xl text-[var(--color-ink)]">
            {selectedFiles.length} / {files.length}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]">
            # {exactBpeReady ? 'exact o200k tokens' : 'estimated tokens'}
          </div>
          <div className="t-figure mt-1 text-xl text-[var(--color-accent)]">
            {totalTokens.toLocaleString()}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># context fit (128K / 200K / 1M)</div>
          <div className="t-figure mt-1 text-xs text-[var(--color-ink-2)] sm:text-sm">
            {((totalTokens / 128_000) * 100).toFixed(1)}% ·{' '}
            {((totalTokens / 200_000) * 100).toFixed(1)}% ·{' '}
            {((totalTokens / 1_048_576) * 100).toFixed(1)}%
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># packed size</div>
          <div className="t-figure mt-1 text-xl text-[var(--color-ink)]">
            {(totalBytes / 1024).toFixed(1)} KB
          </div>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="t-well flex flex-col lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-rule-2)] px-4 py-2 text-xs">
            <span className="text-[var(--color-muted)]">tree · {projectName}/</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAllSelected(true)}
                className="text-[var(--color-accent)] hover:underline"
              >
                all
              </button>
              <button
                type="button"
                onClick={() => setAllSelected(false)}
                className="text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                none
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-rule)] px-3 py-2 text-xs">
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="filter path (e.g. src/)..."
              className="min-w-[140px] flex-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-accent)] focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[var(--color-muted)]">skip .env</span>
              <ToggleSwitch
                checked={ignoreSecrets}
                onCheckedChange={setIgnoreSecrets}
                ariaLabel="Skip .env and key files"
              />
              <button
                type="button"
                onClick={() => setSortByTokens((s) => !s)}
                className="border border-[var(--color-rule)] bg-[var(--color-paper)] px-2 py-1 text-[11px] text-[var(--color-ink-2)] hover:border-[var(--color-accent)]"
              >
                sort: {sortByTokens ? 'tokens' : 'name'}
              </button>
            </div>
          </div>

          <div className="max-h-[380px] flex-1 divide-y divide-[var(--color-rule)] overflow-auto bg-[var(--color-paper)]">
            {visibleFiles.map((f) => {
              const share = totalTokens > 0 && f.selected ? (f.tokens / totalTokens) * 100 : 0
              return (
                <label
                  key={f.path}
                  className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-xs hover:bg-[var(--color-paper-2)]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={f.selected}
                      onChange={() => toggleFile(f.path)}
                      className="h-3.5 w-3.5 accent-[#9af8ac]"
                    />
                    <span
                      className={`truncate ${
                        f.selected ? 'text-[var(--color-ink)]' : 'text-[var(--color-muted)] line-through'
                      }`}
                    >
                      {f.path}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-[11px]">
                    <span className="t-figure text-[var(--color-accent)]">
                      {f.tokens.toLocaleString()} tok
                    </span>
                    <span className="t-figure w-10 text-right text-[var(--color-muted)]">
                      {share > 0 ? `${share.toFixed(0)}%` : '-'}
                    </span>
                  </div>
                </label>
              )
            })}
          </div>

          <div className="border-t border-[var(--color-rule-2)] bg-[var(--color-paper-2)] px-4 py-2 text-[11px] text-[var(--color-muted)]">
            # auto-skips node_modules, .git, dist, lockfiles, binaries &amp; .env keys
          </div>
        </div>

        <div className="t-well flex flex-col lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-rule-2)] px-4 py-2 text-xs">
            <span className="text-[var(--color-accent)]">
              stdout · {format} ({selectedFiles.length} files)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              >
                <Download className="h-3.5 w-3.5" />
                save
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'ok' : 'copy prompt'}
              </button>
            </div>
          </div>
          <pre className="min-h-[380px] max-h-[430px] flex-1 overflow-auto bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink-2)]">
            {previewText}
          </pre>
        </div>
      </div>
    </div>
  )
}
