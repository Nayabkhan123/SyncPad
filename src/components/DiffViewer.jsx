
import { useEffect, useRef, useState } from 'react'
import { DiffEditor } from '@monaco-editor/react'
import {
  X,
  ArrowLeftRight,
  Copy,
  ClipboardPaste,
  Trash2,
  RotateCcw,
  Check,
  AlertCircle,
  Info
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
  const [feedback, setFeedback] = useState(null)
  const [isAnimating, setIsAnimating] = useState(false)

  const diffEditorRef = useRef(null)
  const originalEditorRef = useRef(null)
  const modifiedEditorRef = useRef(null)
  const feedbackTimer = useRef(null)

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

  // Show animated feedback.
  const showFeedback = (message, type = 'success') => {
    setFeedback({ message, type })

    if (feedbackTimer.current) {
      clearTimeout(feedbackTimer.current)
    }

    feedbackTimer.current = setTimeout(() => {
      setFeedback(null)
    }, 2800)
  }

  // Update Monaco and React state together.
  const updateEditor = (side, value) => {
    const editor =
      side === 'original'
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

  // Initialize when the modal opens.
  useEffect(() => {
    if (!isOpen) return

    setIsAnimating(true)
    setOriginal(currentContent || '')
    setModified(currentContent || '')
    setLanguage(initialLanguage || 'plaintext')
    setFeedback(null)
  }, [isOpen])

  // Keyboard Escape and cleanup.
  useEffect(() => {
    if (!isOpen) return

    const handleEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, onClose])

  useEffect(() => {
    return () => {
      if (feedbackTimer.current) {
        clearTimeout(feedbackTimer.current)
      }
    }
  }, [])

  if (!isOpen) return null

  // Read the latest text directly from Monaco.
  const getEditorValue = (side) => {
    const editor =
      side === 'original'
        ? originalEditorRef.current
        : modifiedEditorRef.current

    if (editor) return editor.getValue()

    return side === 'original' ? original : modified
  }

  // Fallback for browsers where Clipboard API is unavailable.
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

  const copyText = async (side) => {
    const text = getEditorValue(side)

    if (!text) {
      showFeedback('Nothing to copy in this editor.', 'info')
      return
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        const copied = fallbackCopy(text)

        if (!copied) throw new Error('Copy command failed')
      }

      showFeedback(
        `${side === 'original' ? 'Original' : 'Modified'} code copied!`
      )
    } catch (error) {
      console.error('Clipboard copy failed:', error)

      try {
        if (fallbackCopy(text)) {
          showFeedback('Code copied successfully!')
          return
        }
      } catch (fallbackError) {
        console.error('Fallback copy failed:', fallbackError)
      }

      showFeedback(
        'Copy blocked by browser. Check clipboard permissions.',
        'error'
      )
    }
  }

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

      const editor =
        side === 'original'
          ? originalEditorRef.current
          : modifiedEditorRef.current

      editor?.focus()

      showFeedback(
        'Paste access blocked. Allow clipboard permission or use Ctrl + V in the editor.',
        'error'
      )
    }
  }

  const swapVersions = () => {
    const oldOriginal = getEditorValue('original')
    const oldModified = getEditorValue('modified')

    updateEditor('original', oldModified)
    updateEditor('modified', oldOriginal)

    showFeedback('Versions swapped successfully!')
  }

  const clearVersions = () => {
    updateEditor('original', '')
    updateEditor('modified', '')

    showFeedback('Both editors cleared.')
  }

  const resetVersions = () => {
    updateEditor('original', currentContent || '')
    updateEditor('modified', currentContent || '')
    setLanguage(initialLanguage || 'plaintext')

    showFeedback('Editors reset to the current SyncPad content.')
  }

  const handleEditorMount = (editor) => {
    diffEditorRef.current = editor

    const originalEditor = editor.getOriginalEditor()
    const modifiedEditor = editor.getModifiedEditor()

    originalEditorRef.current = originalEditor
    modifiedEditorRef.current = modifiedEditor

    originalEditor.updateOptions({ readOnly: false })
    modifiedEditor.updateOptions({ readOnly: false })

    // Keep Original state updated when the user types.
    originalEditor.onDidChangeModelContent(() => {
      setOriginal(originalEditor.getValue())
    })

    // Keep Modified state updated when the user types.
    modifiedEditor.onDidChangeModelContent(() => {
      setModified(modifiedEditor.getValue())
    })
  }

  const closeModal = () => {
    setIsAnimating(false)
    onClose()
  }

  const feedbackStyles = {
    success: 'text-emerald-400',
    error: 'text-red-400',
    info: 'text-blue-400'
  }

  const ActionButton = ({
    onClick,
    title,
    children,
    danger = false
  }) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs transition-all duration-200 active:scale-95 ${
        danger
          ? 'text-red-300 hover:bg-red-500/10 hover:text-red-200'
          : 'text-zinc-300 hover:bg-white/10 hover:text-white'
      }`}
    >
      {children}
    </button>
  )

  return (
    <>
      <style>{`
        @keyframes diffBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes diffModalIn {
          from {
            opacity: 0;
            transform: translateY(18px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes diffToastIn {
          from {
            opacity: 0;
            transform: translateY(7px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .diff-backdrop {
          animation: diffBackdropIn 180ms ease-out;
        }

        .diff-modal {
          animation: diffModalIn 220ms cubic-bezier(.2,.8,.2,1);
        }

        .diff-toast {
          animation: diffToastIn 180ms ease-out;
        }
      `}</style>

      <div
        className="diff-backdrop fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-5"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeModal()
        }}
      >
        <section
          className="diff-modal flex h-[90vh] w-full max-w-7xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0d0d10] shadow-2xl"
          role="dialog"
          aria-modal="true"
          aria-label="Code Diff Viewer"
        >
          {/* Header */}
          <header className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-4 py-3 sm:px-5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100 sm:text-base">
                Code Diff Viewer
              </h2>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Compare and edit two versions of your code
              </p>
            </div>

            <button
              type="button"
              onClick={closeModal}
              title="Close"
              aria-label="Close Diff Viewer"
              className="rounded-lg p-2 text-zinc-400 transition-all duration-200 hover:rotate-90 hover:bg-white/10 hover:text-white"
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
              <ActionButton onClick={swapVersions} title="Swap versions">
                <ArrowLeftRight size={14} />
                <span className="hidden sm:inline">Swap</span>
              </ActionButton>

              <ActionButton
                onClick={clearVersions}
                title="Clear both versions"
                danger
              >
                <Trash2 size={14} />
                <span className="hidden sm:inline">Clear</span>
              </ActionButton>
            </div>
          </div>

          {/* Editor labels and actions */}
          <div className="grid shrink-0 grid-cols-2 border-b border-white/[0.08]">
            <div className="flex min-w-0 items-center justify-between gap-2 border-r border-white/[0.08] px-3 py-2 sm:px-5">
              <span className="truncate text-xs font-medium text-red-300">
                Original
              </span>

              <div className="flex shrink-0 items-center gap-1">
                <ActionButton
                  onClick={() => pasteText('original')}
                  title="Paste into Original"
                >
                  <ClipboardPaste size={14} />
                </ActionButton>

                <ActionButton
                  onClick={() => copyText('original')}
                  title="Copy Original"
                >
                  <Copy size={14} />
                </ActionButton>
              </div>
            </div>

            <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2 sm:px-5">
              <span className="truncate text-xs font-medium text-emerald-300">
                Modified
              </span>

              <div className="flex shrink-0 items-center gap-1">
                <ActionButton
                  onClick={() => pasteText('modified')}
                  title="Paste into Modified"
                >
                  <ClipboardPaste size={14} />
                </ActionButton>

                <ActionButton
                  onClick={() => copyText('modified')}
                  title="Copy Modified"
                >
                  <Copy size={14} />
                </ActionButton>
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
              onMount={handleEditorMount}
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
            />
          </div>

          {/* Footer */}
          <footer className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-t border-white/[0.08] px-3 py-2.5 sm:px-5">
            <div
              className="flex min-w-0 flex-1 items-center gap-2 text-[10px] sm:text-xs"
              aria-live="polite"
              role="status"
            >
              {feedback ? (
                <div
                  key={feedback.message}
                  className={`diff-toast flex min-w-0 items-center gap-2 ${feedbackStyles[feedback.type]}`}
                >
                  {feedback.type === 'success' && <Check size={14} />}
                  {feedback.type === 'error' && <AlertCircle size={14} />}
                  {feedback.type === 'info' && <Info size={14} />}

                  <span className="truncate">{feedback.message}</span>
                </div>
              ) : (
                <span className="text-zinc-500">
                  Compare changes between your two code versions
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={resetVersions}
              className="flex shrink-0 items-center gap-1.5 rounded-md border border-white/10 px-3 py-2 text-xs text-zinc-300 transition-all duration-200 hover:bg-white/10 hover:text-white active:scale-95"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </footer>
        </section>
      </div>
    </>
  )
}
