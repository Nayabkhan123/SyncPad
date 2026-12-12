
import { useEffect, useRef, useState } from 'react'
import { DiffEditor } from '@monaco-editor/react'
import {
  ArrowLeft,
  ArrowLeftRight,
  Copy,
  ClipboardPaste,
  Trash2,
  RotateCcw,
  Check,
  AlertCircle,
  Info,
  ChevronUp,
  ChevronDown,
  WrapText,
  AlignLeft,
  Code2,
  GitCompareArrows
} from 'lucide-react'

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

const normalizeLanguage = (value) => {
  const aliases = {
    js: 'javascript',
    jsx: 'javascript',
    ts: 'typescript',
    tsx: 'typescript',
    text: 'plaintext',
    'plain text': 'plaintext',
    'c++': 'cpp',
    'c#': 'csharp'
  }

  const normalized = String(value || 'javascript').toLowerCase()
  return aliases[normalized] || normalized
}

export default function DiffViewer({
  onClose,
  currentContent = '',
  initialLanguage = 'javascript'
}) {
  // Independent comparison content
  const [original, setOriginal] = useState(() => currentContent || '')
  const [modified, setModified] = useState(() => currentContent || '')

  const [language, setLanguage] = useState(() =>
    normalizeLanguage(initialLanguage)
  )

  const [feedback, setFeedback] = useState(null)

  const [copyFeedback, setCopyFeedback] = useState({
    original: '',
    modified: ''
  })

  const [wordWrap, setWordWrap] = useState(false)

  const [changeIndex, setChangeIndex] = useState(0)
  const [changeCount, setChangeCount] = useState(0)

  // Responsive layout
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia('(max-width: 640px)').matches
  )

  const diffEditorRef = useRef(null)
  const originalEditorRef = useRef(null)
  const modifiedEditorRef = useRef(null)

  const feedbackTimer = useRef(null)
  const copyTimers = useRef({})

  // Detect mobile screen size
  useEffect(() => {
    const media = window.matchMedia('(max-width: 640px)')

    const handleChange = (event) => {
      setIsMobile(event.matches)
    }

    setIsMobile(media.matches)
    media.addEventListener('change', handleChange)

    return () => {
      media.removeEventListener('change', handleChange)
    }
  }, [])

  // Feedback message
  const showFeedback = (message, type = 'success') => {
    setFeedback({ message, type })

    if (feedbackTimer.current) {
      clearTimeout(feedbackTimer.current)
    }

    feedbackTimer.current = setTimeout(() => {
      setFeedback(null)
    }, 2800)
  }

  // Side-specific feedback
  const showCopyFeedback = (side, message, type = 'success') => {
    setCopyFeedback(previous => ({
      ...previous,
      [side]: { message, type }
    }))

    if (copyTimers.current[side]) {
      clearTimeout(copyTimers.current[side])
    }

    copyTimers.current[side] = setTimeout(() => {
      setCopyFeedback(previous => ({
        ...previous,
        [side]: ''
      }))
    }, 2400)
  }

  // Get editor value
  const getEditorValue = (side) => {
    const editor = side === 'original'
      ? originalEditorRef.current
      : modifiedEditorRef.current

    if (editor) return editor.getValue()

    return side === 'original' ? original : modified
  }

  // Update editor without affecting SyncPad
  const updateEditor = (side, value) => {
    const editor = side === 'original'
      ? originalEditorRef.current
      : modifiedEditorRef.current

    if (editor && editor.getValue() !== value) {
      editor.setValue(value)
    }

    if (side === 'original') {
      setOriginal(value)
    } else {
      setModified(value)
    }
  }

  // Keyboard shortcut: Escape
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)

      if (feedbackTimer.current) {
        clearTimeout(feedbackTimer.current)
      }

      Object.values(copyTimers.current).forEach(clearTimeout)
    }
  }, [onClose])

  // Clipboard fallback
  const fallbackCopy = (text) => {
    const textarea = document.createElement('textarea')

    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    textarea.style.pointerEvents = 'none'

    document.body.appendChild(textarea)
    textarea.select()

    const successful = document.execCommand('copy')

    document.body.removeChild(textarea)

    return successful
  }

  // Copy code
  const copyText = async (side) => {
    const text = getEditorValue(side)

    if (!text) {
      showCopyFeedback(side, 'Nothing to copy', 'info')
      return
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else if (!fallbackCopy(text)) {
        throw new Error('Copy failed')
      }

      showCopyFeedback(side, 'Copied!')
    } catch (error) {
      console.error('Clipboard copy failed:', error)

      try {
        if (fallbackCopy(text)) {
          showCopyFeedback(side, 'Copied!')
          return
        }
      } catch (fallbackError) {
        console.error('Fallback copy failed:', fallbackError)
      }

      showCopyFeedback(
        side,
        'Copy failed. Check permissions.',
        'error'
      )
    }
  }

  // Paste code
  const pasteText = async (side) => {
    try {
      if (!navigator.clipboard?.readText) {
        throw new Error('Clipboard API unavailable')
      }

      const text = await navigator.clipboard.readText()

      if (!text) {
        showFeedback('Your clipboard is empty.', 'info')
        return
      }

      updateEditor(side, text)

      showFeedback(
        `Pasted into ${side === 'original' ? 'Original' : 'Modified'}!`
      )
    } catch (error) {
      console.error('Clipboard paste failed:', error)

      const editor = side === 'original'
        ? originalEditorRef.current
        : modifiedEditorRef.current

      editor?.focus()

      showFeedback(
        'Paste blocked. Allow clipboard permission or use Ctrl + V.',
        'error'
      )
    }
  }

  // Swap both versions
  const swapVersions = () => {
    const oldOriginal = getEditorValue('original')
    const oldModified = getEditorValue('modified')

    updateEditor('original', oldModified)
    updateEditor('modified', oldOriginal)

    showFeedback('Versions swapped successfully!')
  }

  // Clear both editors
  const clearVersions = () => {
    updateEditor('original', '')
    updateEditor('modified', '')

    showFeedback('Both editors cleared.')
  }

  // Reset to current SyncPad content
  const resetVersions = () => {
    const content = currentContent || ''

    updateEditor('original', content)
    updateEditor('modified', content)

    setLanguage(normalizeLanguage(initialLanguage))

    showFeedback('Editors reset to current SyncPad content.')
  }

  // Monaco editor initialization
  const handleEditorMount = (editor) => {
    diffEditorRef.current = editor

    const originalEditor = editor.getOriginalEditor()
    const modifiedEditor = editor.getModifiedEditor()

    originalEditorRef.current = originalEditor
    modifiedEditorRef.current = modifiedEditor

    originalEditor.updateOptions({ readOnly: false })
    modifiedEditor.updateOptions({ readOnly: false })

    originalEditor.onDidChangeModelContent(() => {
      setOriginal(originalEditor.getValue())
    })

    modifiedEditor.onDidChangeModelContent(() => {
      setModified(modifiedEditor.getValue())
    })

    editor.onDidUpdateDiff(() => {
      const changes = editor.getLineChanges() || []

      setChangeCount(changes.length)
      setChangeIndex(0)
    })
  }

  // Navigate differences
  const navigateChange = (direction) => {
    const editor = diffEditorRef.current
    const changes = editor?.getLineChanges() || []

    if (!changes.length) return

    const nextIndex = direction === 'next'
      ? Math.min(changeIndex + 1, changes.length - 1)
      : Math.max(changeIndex - 1, 0)

    setChangeIndex(nextIndex)

    const change = changes[nextIndex]

    const line =
      change.modifiedStartLineNumber ||
      change.originalStartLineNumber ||
      1

    editor.getModifiedEditor().revealLineInCenter(line)
    editor.getModifiedEditor().focus()
  }

  // Reusable toolbar button
  const ActionButton = ({
    onClick,
    title,
    children,
    danger = false,
    active = false,
    disabled = false
  }) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      disabled={disabled}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-xs font-medium transition-all duration-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
        danger
          ? 'text-red-300 hover:bg-red-500/10 hover:text-red-200'
          : active
            ? 'bg-violet-500/15 text-violet-300'
            : 'text-zinc-300 hover:bg-white/[0.08] hover:text-white'
      }`}
    >
      {children}
    </button>
  )

  // Copy feedback component
  const CopyStatus = ({ side }) => {
    const status = copyFeedback[side]

    if (!status) return null

    return (
      <span
        className={`inline-flex items-center gap-1 text-[10px] ${
          status.type === 'error'
            ? 'text-red-400'
            : status.type === 'info'
              ? 'text-blue-400'
              : 'text-emerald-400'
        }`}
        role="status"
      >
        {status.type === 'error' ? (
          <AlertCircle size={12} />
        ) : status.type === 'info' ? (
          <Info size={12} />
        ) : (
          <Check size={12} />
        )}

        {status.message}
      </span>
    )
  }

  return (
    <section
      className="diff-page relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#0b0b0f] text-zinc-200"
      aria-label="Code comparison"
    >
      <style>{`
        @keyframes diffPageIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .diff-page {
          animation: diffPageIn 240ms ease-out;
        }

        .diff-scrollbar::-webkit-scrollbar {
          width: 5px;
          height: 5px;
        }

        .diff-scrollbar::-webkit-scrollbar-thumb {
          background: #3f3f46;
          border-radius: 10px;
        }
      `}</style>

      {/* Main Header */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#101014] px-3 py-3 sm:gap-4 sm:px-7 sm:py-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white sm:px-4"
          >
            <ArrowLeft size={16} />

            <span className="hidden sm:inline">
              Back to Editor
            </span>

            <span className="sm:hidden">
              Back
            </span>
          </button>

          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="hidden h-10 w-10 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-500/10 sm:flex">
              <GitCompareArrows
                size={19}
                className="text-violet-300"
              />
            </div>

            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold tracking-tight text-white sm:text-lg">
                Code Comparison
              </h2>

              <p className="hidden text-xs text-zinc-500 sm:block">
                Compare, edit and review your code
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden text-xs text-zinc-500 md:inline">
            Language
          </span>

          <select
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value)

              showFeedback(
                `Language changed to ${event.target.value.toUpperCase()}`,
                'info'
              )
            }}
            className="h-10 max-w-[112px] rounded-xl border border-white/[0.09] bg-[#19191f] px-2 text-xs font-medium text-zinc-200 outline-none transition focus:border-violet-500 sm:max-w-[155px] sm:px-3"
          >
            {languages.map(item => (
              <option key={item} value={item}>
                {item.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Comparison Toolbar */}
      <div className="flex shrink-0 flex-col items-start justify-between gap-3 border-b border-white/[0.07] bg-[#101014]/70 px-3 py-3 sm:flex-row sm:items-center sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10">
            <Code2 size={15} className="text-violet-300" />
          </div>

          <div>
            <p className="text-xs font-medium text-zinc-200">
              Comparison workspace
            </p>

            <p className="text-[10px] text-zinc-500 sm:text-[11px]">
              Changes stay separate from your SyncPad room
            </p>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto">
          <ActionButton
            onClick={() => setWordWrap(previous => !previous)}
            title="Toggle word wrap"
            active={wordWrap}
          >
            {wordWrap ? (
              <WrapText size={15} />
            ) : (
              <AlignLeft size={15} />
            )}

            <span>Wrap</span>
          </ActionButton>

          <div className="mx-1 hidden h-6 w-px bg-white/10 sm:block" />

          <ActionButton
            onClick={() => navigateChange('previous')}
            title="Previous change"
            disabled={changeCount === 0 || changeIndex === 0}
          >
            <ChevronUp size={15} />
            <span className="hidden sm:inline">Previous</span>
          </ActionButton>

          <ActionButton
            onClick={() => navigateChange('next')}
            title="Next change"
            disabled={
              changeCount === 0 ||
              changeIndex >= changeCount - 1
            }
          >
            <ChevronDown size={15} />
            <span className="hidden sm:inline">Next</span>
          </ActionButton>

          <span className="rounded-md bg-white/[0.05] px-2 py-2 text-[10px] text-zinc-400">
            {changeCount
              ? `${changeIndex + 1} / ${changeCount}`
              : 'No changes'}
          </span>

          <div className="mx-1 hidden h-6 w-px bg-white/10 sm:block" />

          <ActionButton
            onClick={swapVersions}
            title="Swap versions"
          >
            <ArrowLeftRight size={15} />
            <span className="hidden sm:inline">Swap</span>
          </ActionButton>

          <ActionButton
            onClick={clearVersions}
            title="Clear both versions"
            danger
          >
            <Trash2 size={15} />
            <span className="hidden sm:inline">Clear</span>
          </ActionButton>
        </div>
      </div>

      {/* Editor Panel Headers */}
      <div className="grid shrink-0 grid-cols-2 border-b border-white/[0.08] bg-[#111116]">
        <div className="flex min-w-0 items-center justify-between gap-1 border-r border-white/[0.08] px-2 py-3 sm:gap-2 sm:px-7 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-400 shadow-[0_0_10px_rgba(248,113,113,0.3)]" />

            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-100 sm:text-sm">
                Original
              </p>

              <p className="hidden text-[10px] text-zinc-500 sm:block">
                Previous version
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0 sm:gap-2">
            <CopyStatus side="original" />

            <ActionButton
              onClick={() => pasteText('original')}
              title="Paste into Original"
            >
              <ClipboardPaste size={15} />
            </ActionButton>

            <ActionButton
              onClick={() => copyText('original')}
              title="Copy Original"
            >
              <Copy size={15} />
            </ActionButton>
          </div>
        </div>

        <div className="flex min-w-0 items-center justify-between gap-1 px-2 py-3 sm:gap-2 sm:px-7 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.3)]" />

            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-100 sm:text-sm">
                Modified
              </p>

              <p className="hidden text-[10px] text-zinc-500 sm:block">
                Updated version
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0 sm:gap-2">
            <CopyStatus side="modified" />

            <ActionButton
              onClick={() => pasteText('modified')}
              title="Paste into Modified"
            >
              <ClipboardPaste size={15} />
            </ActionButton>

            <ActionButton
              onClick={() => copyText('modified')}
              title="Copy Modified"
            >
              <Copy size={15} />
            </ActionButton>
          </div>
        </div>
      </div>

      {/* Monaco Diff Editor */}
      <div className="diff-scrollbar min-h-0 min-w-0 flex-1 bg-[#0d0d12]">
        <DiffEditor
          height="100%"
          language={language}
          theme="vs-dark"
          original={original}
          modified={modified}
          onMount={handleEditorMount}
          options={{
            // Desktop: side-by-side
            // Mobile: inline comparison
            renderSideBySide: !isMobile,
            useInlineViewWhenSpaceIsLimited: true,

            readOnly: false,
            originalEditable: true,

            automaticLayout: true,

            minimap: {
              enabled: false
            },

            fontSize: isMobile ? 12 : 14,
            lineHeight: isMobile ? 20 : 23,

            lineNumbers: isMobile ? 'off' : 'on',

            scrollBeyondLastLine: false,

            wordWrap: wordWrap ? 'on' : 'off',
            diffWordWrap: wordWrap ? 'on' : 'off',

            renderIndicators: true,
            renderOverviewRuler: !isMobile,

            ignoreTrimWhitespace: false,

            padding: {
              top: isMobile ? 12 : 20,
              bottom: isMobile ? 12 : 20
            },

            smoothScrolling: true,
            cursorBlinking: 'smooth',

            scrollbar: {
              vertical: 'auto',
              horizontal: 'visible',
              verticalScrollbarSize: isMobile ? 6 : 12,
              horizontalScrollbarSize: isMobile ? 6 : 12,
              alwaysConsumeMouseWheel: false
            },

            overviewRulerBorder: false,
            overviewRulerLanes: isMobile ? 0 : 2,

            diffAlgorithm: 'advanced',

            enableSplitViewResizing: !isMobile,

            originalAriaLabel: 'Original code',
            modifiedAriaLabel: 'Modified code'
          }}
        />
      </div>

      {/* Footer */}
      <footer className="flex min-h-[58px] shrink-0 items-center justify-between gap-3 border-t border-white/[0.07] bg-[#101014] px-3 py-3 sm:min-h-[62px] sm:px-7">
        <div
          className="flex min-w-0 flex-1 items-center gap-2 text-xs"
          aria-live="polite"
          role="status"
        >
          {feedback ? (
            <div
              className={`flex min-w-0 items-center gap-2 ${
                feedback.type === 'error'
                  ? 'text-red-400'
                  : feedback.type === 'info'
                    ? 'text-blue-400'
                    : 'text-emerald-400'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertCircle size={15} />
              ) : feedback.type === 'info' ? (
                <Info size={15} />
              ) : (
                <Check size={15} />
              )}

              <span className="truncate">
                {feedback.message}
              </span>
            </div>
          ) : (
            <span className="truncate text-zinc-500">
              Edit either version to compare changes.
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={resetVersions}
          className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white active:scale-95 sm:px-4"
        >
          <RotateCcw size={14} />
          Reset
        </button>
      </footer>
    </section>
  )
}
