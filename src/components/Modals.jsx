
import Editor from '@monaco-editor/react'
import { QRCodeSVG } from 'qrcode.react'
import {
  Check, Maximize2, QrCode, RotateCcw, Settings2, Share2, X, History
} from 'lucide-react'
import { detectCodeLanguage } from '../utils/helpers'

export default function Modals({
  readingMode, showReadingSettings, setShowReadingSettings,
  editorFontSize, setEditorFontSize, editorLineHeight, setEditorLineHeight,
  editorWordWrap, setEditorWordWrap, setReadingMode, showTorchSettings,
  setShowTorchSettings, torchRadius, setTorchRadius, torchDarkness,
  setTorchDarkness, torchActive, torchOverlayRef, torchPosition,
  getTorchBackground, showVersionHistory, setShowVersionHistory,
  setSelectedVersion, versions, selectedVersion, restoreSelectedVersion,
  showQR, setShowQR, shareRoom, buttonStatus
}) {
  return (
    <>
      {/* Reading mode controls */}
      {readingMode && (
        <div className="fixed right-4 top-4 z-[90] flex items-center gap-2">
          <button
            onClick={() => setShowReadingSettings((previous) => !previous)}
            title="Reading Settings"
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs shadow-xl transition ${
              showReadingSettings
                ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                : 'border-white/10 bg-[#18181b] text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Settings2 size={14} />
            Settings
          </button>

          <button
            onClick={() => {
              setReadingMode(false)
              setShowReadingSettings(false)
            }}
            className="flex items-center gap-2 rounded-lg border border-violet-500/30 bg-[#18181b] px-3 py-2 text-xs text-violet-300 shadow-xl hover:bg-violet-500/20"
          >
            <Maximize2 size={14} />
            Exit
          </button>
        </div>
      )}

      {/* Reading settings popup */}
      {readingMode && showReadingSettings && (
        <div className="fixed right-4 top-16 z-[90] w-72 rounded-xl border border-white/10 bg-[#18181b] p-4 shadow-2xl shadow-black/50">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Reading Settings</h3>
            <button
              onClick={() => setShowReadingSettings(false)}
              className="text-zinc-500 hover:text-white"
              aria-label="Close reading settings"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs text-zinc-300">Font Size</label>
              <span className="text-xs text-violet-400">{editorFontSize}px</span>
            </div>
            <input
              type="range"
              min="12"
              max="24"
              step="1"
              value={editorFontSize}
              onChange={(event) => setEditorFontSize(Number(event.target.value))}
              className="w-full accent-violet-500"
            />
          </div>

          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs text-zinc-300">Line Spacing</label>
              <span className="text-xs text-violet-400">{editorLineHeight}px</span>
            </div>
            <input
              type="range"
              min="18"
              max="36"
              step="1"
              value={editorLineHeight}
              onChange={(event) => setEditorLineHeight(Number(event.target.value))}
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs text-zinc-300">Word Wrap</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setEditorWordWrap('on')}
                className={`rounded-lg border px-3 py-2 text-xs transition ${
                  editorWordWrap === 'on'
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-300'
                    : 'border-white/10 text-zinc-400 hover:bg-white/5'
                }`}
              >
                On
              </button>
              <button
                onClick={() => setEditorWordWrap('off')}
                className={`rounded-lg border px-3 py-2 text-xs transition ${
                  editorWordWrap === 'off'
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-300'
                    : 'border-white/10 text-zinc-400 hover:bg-white/5'
                }`}
              >
                Off
              </button>
            </div>
          </div>

          <button
            onClick={() => {
              setEditorFontSize(14)
              setEditorLineHeight(22)
              setEditorWordWrap('on')
            }}
            className="mt-5 w-full rounded-lg border border-white/10 py-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-white"
          >
            Reset to Default
          </button>
        </div>
      )}

      {/* Torch settings popup */}
      {showTorchSettings && (
        <div
          data-torch-settings
          className="fixed right-4 top-20 z-[90] w-72 rounded-xl border border-white/10 bg-[#18181b] p-4 shadow-2xl shadow-black/50"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Torch Settings
            </h3>

            <button
              onClick={() => setShowTorchSettings(false)}
              className="text-zinc-500 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs text-zinc-300">
                Spotlight Radius
              </label>
              <span className="text-xs text-violet-400">
                {torchRadius}px
              </span>
            </div>

            <input
              type="range"
              min="100"
              max="350"
              step="10"
              value={torchRadius}
              onChange={(event) => setTorchRadius(Number(event.target.value))}
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs text-zinc-300">
                Surrounding Darkness
              </label>
              <span className="text-xs text-violet-400">
                {torchDarkness}%
              </span>
            </div>

            <input
              type="range"
              min="70"
              max="98"
              step="1"
              value={torchDarkness}
              onChange={(event) => setTorchDarkness(Number(event.target.value))}
              className="w-full accent-violet-500"
            />
          </div>

          <button
            onClick={() => {
              setTorchRadius(150)
              setTorchDarkness(92)
            }}
            className="mt-4 w-full rounded-lg border border-white/10 py-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-white"
          >
            Reset to Default
          </button>
        </div>
      )}

      {/* Global Torch Overlay */}
      {torchActive && (
        <div
          ref={torchOverlayRef}
          className="pointer-events-none fixed inset-0 z-50"
          style={{
            background: getTorchBackground(
              torchPosition.current.x,
              torchPosition.current.y,
              torchRadius,
              torchDarkness
            )
          }}
        />
      )}

      {/* Version History */}
      {showVersionHistory && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
          onClick={() => {
            setShowVersionHistory(false)
            setSelectedVersion(null)
          }}
        >
          <div
            className="flex h-[min(88vh,760px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111114] shadow-2xl sm:flex-row"
            onClick={(event) => event.stopPropagation()}
          >
            <aside className="flex max-h-[42%] w-full shrink-0 flex-col border-b border-white/10 sm:h-full sm:max-h-none sm:w-80 sm:border-b-0 sm:border-r">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
                <div>
                  <h2 className="text-sm font-semibold text-white">Version History</h2>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Latest {versions.length} saved versions
                  </p>
                </div>

                <button
                  onClick={() => {
                    setShowVersionHistory(false)
                    setSelectedVersion(null)
                  }}
                  className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-white"
                  aria-label="Close version history"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                {versions.length === 0 ? (
                  <div className="px-3 py-8 text-center">
                    <History className="mx-auto mb-3 text-zinc-600" size={26} />
                    <p className="text-sm text-zinc-300">No versions yet</p>
                    <p className="mt-1 text-xs leading-5 text-zinc-500">
                      Save a version manually, or wait 1 minute after your last edit for an automatic snapshot.
                    </p>
                  </div>
                ) : (
                  versions.map((version, index) => (
                    <button
                      key={version.id}
                      onClick={() => setSelectedVersion(version)}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        selectedVersion?.id === version.id
                          ? 'border-violet-500/50 bg-violet-500/10'
                          : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-zinc-200">
                          {index === 0 ? 'Latest version' : `Version ${versions.length - index}`}
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          {version.language || 'plaintext'}
                        </span>
                      </div>

                      <p className="mt-1.5 text-[11px] text-zinc-500">
                        {version.createdAt
                          ? new Date(version.createdAt).toLocaleString()
                          : 'Date unavailable'}
                      </p>

                      <p className="mt-2 line-clamp-2 whitespace-pre-wrap break-all text-[11px] text-zinc-400">
                        {version.content || '(Empty document)'}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </aside>

            <section className="flex min-h-0 min-w-0 flex-1 flex-col">
              {selectedVersion ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                    <div>
                      <p className="text-xs font-medium text-white">Preview</p>
                      <p className="mt-1 text-[10px] text-zinc-500">
                        {selectedVersion.createdAt
                          ? new Date(selectedVersion.createdAt).toLocaleString()
                          : 'Date unavailable'}
                      </p>
                    </div>

                    <button
                      onClick={restoreSelectedVersion}
                      className="flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-violet-500 active:scale-95"
                    >
                      <RotateCcw size={13} />
                      Restore this version
                    </button>
                  </div>

                  <div className="min-h-0 flex-1">
                    <Editor
                      height="100%"
                      theme="vs-dark"
                      language={selectedVersion.language || detectCodeLanguage(selectedVersion.content)}
                      value={selectedVersion.content}
                      options={{
                        readOnly: true,
                        domReadOnly: true,
                        minimap: { enabled: false },
                        fontSize: 13,
                        wordWrap: 'on',
                        automaticLayout: true,
                        scrollBeyondLastLine: false,
                        lineNumbersMinChars: 3,
                        overviewRulerLanes: 0
                      }}
                    />
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-zinc-500">
                  Select a saved version to preview it.
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* QR Popup */}
      {showQR && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setShowQR(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-[#18181b] p-6 text-center shadow-2xl shadow-violet-950/20"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              onClick={() => setShowQR(false)}
              className="absolute right-4 top-4 rounded-lg p-2 text-zinc-500 transition hover:bg-white/5 hover:text-white"
            >
              <X size={18} />
            </button>

            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <QrCode size={22} />
            </div>

            <h2 className="text-lg font-semibold text-white">
              Share your SyncPad
            </h2>

            <p className="mt-1 text-xs text-zinc-500">
              Scan this QR code to join the session
            </p>

            <div className="my-6 inline-block rounded-xl bg-white p-4">
              <QRCodeSVG
                value={window.location.href}
                size={180}
                level="H"
              />
            </div>

            <p className="text-xs text-zinc-500">
              Open the camera app on another device to scan
            </p>

            <button
              onClick={shareRoom}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500 active:scale-[0.98]"
            >
              {buttonStatus === 'share'
                ? <Check size={15} />
                : <Share2 size={15} />}

              {buttonStatus === 'share' ? 'Copied!' : 'Copy Room Link'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
