import type { ReactNode } from 'react'
import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { toast } from 'sonner'

interface FileDropZoneProps {
  accept?: string
  label?: string
  onFileText: (content: string, filename: string) => void
  children: ReactNode
}

export function FileDropZone({
  accept = '.json,.toml,.yaml,.yml,.md,.mdc,.txt,.log,.ts,.tsx,.py',
  label = 'load local file',
  onFileText,
  children,
}: FileDropZoneProps) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const readFile = async (file: File | undefined) => {
    if (!file) return
    if (file.size > 4_000_000) {
      toast.error('file exceeds 4 MB local browser limit')
      return
    }
    const text = await file.text()
    onFileText(text, file.name)
    toast.success(`loaded ${file.name} locally (0 B uploaded)`)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        if (!dragging) setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragging(false)
        }
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        void readFile(e.dataTransfer.files?.[0])
      }}
      className="relative"
    >
      <div className="mb-2 flex items-center justify-end">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            void readFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-2.5 py-1 text-[11px] text-[var(--color-muted)] transition-colors duration-75 [transition-timing-function:steps(1)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
        >
          <Upload className="h-3 w-3" />
          {label} (or drag &amp; drop)
        </button>
      </div>

      {children}

      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center border border-[var(--color-accent)] bg-[var(--color-paper)]/90">
          <div className="border border-[var(--color-accent)] bg-[var(--color-paper-2)] px-4 py-2 text-xs text-[var(--color-accent)]">
            &gt; drop file to read strictly in browser RAM
          </div>
        </div>
      )}
    </div>
  )
}
