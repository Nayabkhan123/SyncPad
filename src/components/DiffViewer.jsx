
import { useEffect, useState } from 'react'
import { DiffEditor } from '@monaco-editor/react'
import {
  X,
  ArrowLeftRight,
  Copy,
  ClipboardPaste,
  Trash2,
  Check,
  RotateCcw
} from 'lucide-react'

export default function DiffViewer({
  isOpen,
  onClose,
  currentContent = '',
  initialLanguage = 'javascript'
}) {
  const [original, setOriginal] = useState('')
  const [modified, setModified] = useState('')
  const [language, setLanguage] = useState(initialLanguage)
  const [copied, setCopied] = useState('')

  useEffect(() => {
    if (isOpen) {
      setOriginal(currentContent)
      setModified(currentContent)
      setLanguage(initialLanguage || 'plaintext')
      setCopied('')
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    const handleEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const copyText = async (text, type) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(type)
      setTimeout(() => setCopied(''), 1500)
    } catch (error) {
      console.error('Copy failed:', error)
    }
  }

  const pasteText = async (type) => {
    try {
      const text = await navigator.clipboard.readText()

      if (type === 'original') {
        setOriginal(text)
      } else {
        setModified(text)
      }
    } catch (error) {
      console.error('Paste failed:', error)
    }
  }

  const swapVersions = () => {
    setOriginal(modified)
    setModified(original)
  }

  const clearVersions = () => {
    setOriginal('')
    setModified('')
  }

  const resetVersions = () => {
    setOriginal(currentContent)
    setModified(currentContent)
    setLanguage(initialLanguage || 'plaintext')
  }

  const languages = [
    'javascript',
    'typescript',
    'java',
    'python',
    'cpp',
    'c',
    'csharp',
    'html',
    'css',
    'json',
    'sql',
    'xml',
    'yaml',
    'markdown',
    'plaintext'
  ]

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section className="flex h-[90vh] w-full max-w-7xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0d0d10] shadow-2xl">

        {/* Header */}
        <header className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100 sm:text-base">
              Code Diff Viewer
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Compare two versions of your code
            </p>
          </div>

          <button
            onClick={onClose}
            title="Close"
            aria-label="Close Diff Viewer"
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={19} />
          </button>
        </header>

        {/* Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-2 sm:px-5">
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-500">Language</span>

            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              className="rounded-md border border-white/10 bg-[#18181b] px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-violet-500"
            >
              {languages.map((item) => (
                <option key={item} value={item}>
                  {item.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={swapVersions}
              title="Swap versions"
              className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs text-zinc-300 transition hover:bg-white/10"
            >
              <ArrowLeftRight size={14} />
              <span className="hidden sm:inline">Swap</span>
            </button>

            <button
              onClick={clearVersions}
              title="Clear both versions"
              className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs text-zinc-300 transition hover:bg-white/10"
            >
              <Trash2 size={14} />
              <span className="hidden sm:inline">Clear</span>
            </button>
          </div>
        </div>

        {/* Editor labels and actions */}
        <div className="grid shrink-0 grid-cols-2 border-b border-white/[0.08]">
          <div className="flex min-w-0 items-center justify-between gap-2 border-r border-white/[0.08] px-3 py-2 sm:px-5">
            <span className="truncate text-xs font-medium text-red-300">
              Original
            </span>

            <div className="flex shrink-0 items-center gap-1">
              <button
                onClick={() => pasteText('original')}
                title="Paste into Original"
                aria-label="Paste into Original"
                className="rounded p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <ClipboardPaste size={14} />
              </button>

              <button
                onClick={() => copyText(original, 'original')}
                title="Copy Original"
                aria-label="Copy Original"
                className="rounded p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                {copied === 'original'
                  ? <Check size={14} className="text-emerald-400" />
                  : <Copy size={14} />}
              </button>
            </div>
          </div>

          <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2 sm:px-5">
            <span className="truncate text-xs font-medium text-emerald-300">
              Modified
            </span>

            <div className="flex shrink-0 items-center gap-1">
              <button
                onClick={() => pasteText('modified')}
                title="Paste into Modified"
                aria-label="Paste into Modified"
                className="rounded p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <ClipboardPaste size={14} />
              </button>

              <button
                onClick={() => copyText(modified, 'modified')}
                title="Copy Modified"
                aria-label="Copy Modified"
                className="rounded p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                {copied === 'modified'
                  ? <Check size={14} className="text-emerald-400" />
                  : <Copy size={14} />}
              </button>
            </div>
          </div>
        </div>

        {/* Monaco Diff Editor */}
        <div className="min-h-0 flex-1">
          <DiffEditor
            height="100%"
            language={language}
            theme="vs-dark"
            original={original}
            modified={modified}
            onMount={(editor) => {
              editor.getOriginalEditor().updateOptions({
                readOnly: false
              })

              editor.getModifiedEditor().updateOptions({
                readOnly: false
              })
            }}
            options={{
              renderSideBySide: true,
              readOnly: false,
              originalEditable: true,
              automaticLayout: true,
              minimap: { enabled: false },
              fontSize: 13,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              wordWrap: 'on',
              renderIndicators: true,
              ignoreTrimWhitespace: false,
              diffWordWrap: 'on',
              padding: {
                top: 12,
                bottom: 12
              },
              scrollbar: {
                verticalScrollbarSize: 8,
                horizontalScrollbarSize: 8
              }
            }}
            onChange={(value) => {
              if (typeof value === 'string') {
                setModified(value)
              }
            }}
          />
        </div>

        {/* Footer */}
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.08] px-3 py-2.5 sm:px-5">
          <div className="text-[10px] text-zinc-500 sm:text-xs">
            Compare changes
          </div>

          <button
            onClick={resetVersions}
            className="flex items-center gap-1.5 rounded-md border border-white/10 px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/10"
          >
            <RotateCcw size={13} />
            Reset
          </button>
        </footer>

      </section>
    </div>
  )
}
