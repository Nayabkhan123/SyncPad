
import {
  BookOpen, Code2, Copy, CopyCheck, ClipboardPaste, Download, Hash, History, Lightbulb,
  Lock, Pencil, QrCode, Save, Share2, SlidersHorizontal, Trash2, Sparkles,
  GitCompareArrows
} from 'lucide-react'

export default function Toolbar({
  readingMode, IS_TOUCH, iconButton, blurLockedAt, touchEditing,
  lockTouchEditing, enableTouchEditing, setShowLineNumbers, showLineNumbers,
  formatCode, buttonStatus, copyAll, pasteFromClipboard, clearContent, downloadText,
  saveCurrentVersion, setShowQR, setSelectedVersion, versions,
  setShowVersionHistory, showButtonStatus, shareRoom, setTorchActive,
  torchActive, setShowTorchSettings, showTorchSettings, setReadingMode,
  setShowAIChat, setShowDiffViewer
}) {
  return (
    <>
      {!readingMode && (
        <aside
          aria-label="Editor actions"
          className="z-20 flex w-11 shrink-0 flex-col items-center gap-1.5 overflow-y-auto border-l border-white/[0.07] bg-[#0d0d10] py-2 sm:w-16 sm:gap-2 sm:py-1.5 lg:w-14"
        >

          {/* AI Assistant */}
          <button
            onClick={() => setShowAIChat(true)}
            className={`${iconButton} border-violet-400/30 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25`}
            title="AI Assistant"
            aria-label="Open AI Assistant"
          >
            <Sparkles size={17} />
          </button>

          {/* Diff Viewer */}
          <button
            onClick={() => setShowDiffViewer(true)}
            className={iconButton}
            title="Compare code"
            aria-label="Open Diff Viewer"
          >
            <GitCompareArrows size={17} />
          </button>

          <div className="my-1 h-px w-6 shrink-0 bg-white/10" />

          {/* Touch editing controls */}
          {IS_TOUCH && (
            <>
              <button
                onClick={() => {
                  const justLocked = Date.now() - blurLockedAt.current < 500

                  if (touchEditing || justLocked) {
                    lockTouchEditing()
                  } else {
                    enableTouchEditing()
                  }
                }}
                className={`${iconButton} ${
                  touchEditing
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : ''
                }`}
                title={touchEditing ? 'Editing on (tap to lock)' : 'Tap the code to edit'}
                aria-label="Toggle editing"
              >
                {touchEditing ? <Pencil size={16} /> : <Lock size={16} />}
              </button>

              <div className="my-0.5 h-px w-5 shrink-0 bg-white/10" />
            </>
          )}

          {/* Line numbers */}
          <button
            onClick={() => setShowLineNumbers((previous) => !previous)}
            className={`${iconButton} ${
              showLineNumbers
                ? 'border-violet-400/40 bg-violet-500/15 text-violet-300'
                : ''
            }`}
            title={showLineNumbers ? 'Hide line numbers' : 'Show line numbers'}
            aria-label="Toggle line numbers"
          >
            <Hash size={17} />
          </button>

          {/* Format code */}
          <button
            onClick={formatCode}
            className={iconButton}
            title="Format code (Shift + Alt + F)"
            aria-label="Format code"
          >
            <Code2
              size={17}
              className={buttonStatus === 'format' ? 'text-emerald-400' : ''}
            />
          </button>

          {/* Copy all */}
          <button
            onClick={copyAll}
            className={iconButton}
            title={
              buttonStatus === 'copy'
                ? 'Copied!'
                : buttonStatus === 'copy-error'
                  ? 'Copy failed'
                  : 'Copy all'
            }
            aria-label="Copy all"
          >
            {buttonStatus === 'copy'
              ? <CopyCheck size={17} className="text-emerald-400" />
              : <Copy size={17} />}
          </button>

          {/* Paste from clipboard */}
          <button
            onClick={pasteFromClipboard}
            className={iconButton}
            title={
              buttonStatus === 'paste'
                ? 'Pasted!'
                : buttonStatus === 'paste-error'
                  ? 'Paste failed'
                  : 'Paste from clipboard'
            }
            aria-label="Paste from clipboard"
          >
            <ClipboardPaste
              size={17}
              className={buttonStatus === 'paste' ? 'text-emerald-400' : ''}
            />
          </button>

          {/* Clear editor */}
          <button
            onClick={clearContent}
            className={iconButton}
            title={buttonStatus === 'clear' ? 'Editor cleared!' : 'Clear editor'}
            aria-label="Clear editor"
          >
            <Trash2
              size={17}
              className={buttonStatus === 'clear' ? 'text-rose-400' : ''}
            />
          </button>

          {/* Download */}
          <button
            onClick={downloadText}
            className={iconButton}
            title="Download as text file"
            aria-label="Download"
          >
            <Download size={17} />
          </button>

          {/* Save version */}
          <button
            onClick={saveCurrentVersion}
            className={iconButton}
            title={
              buttonStatus === 'version'
                ? 'Saved!'
                : buttonStatus === 'version-unchanged'
                  ? 'Already saved'
                  : buttonStatus === 'version-empty'
                    ? 'No code to save'
                    : 'Save version'
            }
            aria-label="Save version"
          >
            <Save
              size={17}
              className={buttonStatus === 'version' ? 'text-emerald-400' : ''}
            />
          </button>

          {/* Version history */}
          <button
            onClick={() => {
              setShowQR(false)
              setSelectedVersion(versions[0] || null)
              setShowVersionHistory(true)
              showButtonStatus('history')
            }}
            className={`${iconButton} relative`}
            title={`Version history${versions.length ? ` (${versions.length})` : ''}`}
            aria-label="Version history"
          >
            <History
              size={17}
              className={buttonStatus === 'history' ? 'text-violet-300' : ''}
            />

            {versions.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-500 px-1 text-[9px] text-white">
                {versions.length}
              </span>
            )}
          </button>

          {/* Share room */}
          <button
            onClick={shareRoom}
            className={iconButton}
            title={
              buttonStatus === 'share'
                ? 'Link copied!'
                : buttonStatus === 'share-error'
                  ? 'Copy link failed'
                  : 'Copy room link'
            }
            aria-label="Copy room link"
          >
            <Share2
              size={17}
              className={buttonStatus === 'share' ? 'text-emerald-400' : ''}
            />
          </button>

          {/* QR code */}
          <button
            onClick={() => setShowQR(true)}
            className={`${iconButton} text-violet-300 hover:text-violet-200`}
            title="Show QR code"
            aria-label="Show QR code"
          >
            <QrCode size={17} />
          </button>

          {/* Torch */}
          <button
            onClick={() => setTorchActive((previous) => !previous)}
            title={torchActive ? 'Turn torch off (Alt + T)' : 'Turn torch on (Alt + T)'}
            aria-label="Toggle torch mode"
            className={`${iconButton} ${
              torchActive
                ? 'border-violet-400 bg-violet-600/30 text-violet-200'
                : ''
            }`}
          >
            <Lightbulb size={17} />
          </button>

          {/* Torch settings */}
          <div data-torch-settings className="shrink-0">
            <button
              onClick={() => setShowTorchSettings((previous) => !previous)}
              title="Torch settings"
              aria-label="Torch settings"
              className={`${iconButton} ${
                showTorchSettings
                  ? 'border-violet-400 bg-violet-500/20 text-violet-300'
                  : ''
              }`}
            >
              <SlidersHorizontal size={17} />
            </button>
          </div>

          {/* Reading mode */}
          <button
            onClick={() => setReadingMode(true)}
            title="Reading mode (Alt + R)"
            aria-label="Reading mode"
            className={iconButton}
          >
            <BookOpen size={17} />
          </button>

        </aside>
      )}
    </>
  )
}
