import { BrowserRouter, Routes, Route, useParams, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { Code2, Wifi, WifiOff } from 'lucide-react'
import {
  ref, onValue, set, push, query, orderByChild, limitToLast, get, remove
} from 'firebase/database'
import { database } from './firebase'
import EditorPane from './components/Editor'
import Toolbar from './components/Toolbar'
import Modals from './components/Modals'
import AIChat from './components/AIChat'
import {
  detectCodeLanguage, initializeJavaFormatter, MOBILE_QUERY, IS_TOUCH,
  applyEditMode, useIsMobile
} from './utils/helpers'
import * as prettier from 'prettier/standalone'
import * as babelPlugin from 'prettier/plugins/babel'
import * as estreePlugin from 'prettier/plugins/estree'
import * as typescriptPlugin from 'prettier/plugins/typescript'
import * as htmlPlugin from 'prettier/plugins/html'
import * as postcssPlugin from 'prettier/plugins/postcss'
import * as markdownPlugin from 'prettier/plugins/markdown'
import * as yamlPlugin from 'prettier/plugins/yaml'
import { format as formatSql } from 'sql-formatter'
import { format as formatJava } from '@scalar/java-fmt'


function Home() {
  const navigate = useNavigate()

  useEffect(() => {
    const roomId = Math.random().toString(36).substring(2, 6)
    navigate(`/${roomId}`, { replace: true })
  }, [navigate])

  return null
}


function Room() {
  const { roomId } = useParams()

  const isMobile = useIsMobile()

  const [content, setContent] = useState('')
  const [connected, setConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showQR, setShowQR] = useState(false)
  const [showAIChat, setShowAIChat] = useState(false)
  const [showVersionHistory, setShowVersionHistory] = useState(false)
  const [versions, setVersions] = useState([])
  const [selectedVersion, setSelectedVersion] = useState(null)
  const [buttonStatus, setButtonStatus] = useState('')
  const [detectedLanguage, setDetectedLanguage] = useState('plaintext')
  const [languageMode, setLanguageMode] = useState('auto')
  const [manualLanguage, setManualLanguage] = useState('javascript')
  const [indentSize, setIndentSize] = useState(2)

  // On touch devices the editor starts in view-only mode. A real tap turns
  // editing on (keyboard opens); scrolling or selecting never does.
  const [touchEditing, setTouchEditing] = useState(false)
  const editorRef = useRef(null)
  const touchEditingRef = useRef(false)
  const readingModeRef = useRef(false)
  const blurLockedAt = useRef(0)
  // Line numbers are off by default on small screens.
  const [showLineNumbers, setShowLineNumbers] = useState(
    () => !window.matchMedia(MOBILE_QUERY).matches
  )

  // Resolve the editor language before effects use it in dependency arrays.
  const activeLanguage = languageMode === 'auto' ? detectedLanguage : manualLanguage

  // Torch settings
  const [torchActive, setTorchActive] = useState(false)
  const [showTorchSettings, setShowTorchSettings] = useState(false)
  const [torchRadius, setTorchRadius] = useState(150)
  const [torchDarkness, setTorchDarkness] = useState(92)

  // Reading mode
  const [readingMode, setReadingMode] = useState(false)
  const [showReadingSettings, setShowReadingSettings] = useState(false)
  const [editorFontSize, setEditorFontSize] = useState(14)
  const [editorLineHeight, setEditorLineHeight] = useState(22)
  const [editorWordWrap, setEditorWordWrap] = useState('on')

  // Torch references
  const torchOverlayRef = useRef(null)

  const torchPosition = useRef({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2
  })

  const torchTarget = useRef({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2
  })

  const latestRemoteContent = useRef('')
  const lastSnapshotContent = useRef(null)
  const isLoaded = useRef(false)
  const statusTimer = useRef(null)

  // Touch devices: read-only unless a tap switched editing on. Desktop: always editable.
  const editorReadOnly = IS_TOUCH && (!touchEditing || readingMode)


  const enableTouchEditing = () => {
    const editor = editorRef.current
    if (!IS_TOUCH || !editor) return

    touchEditingRef.current = true
    setTouchEditing(true)
    applyEditMode(editor, true)
    editor.focus()
  }

  const lockTouchEditing = () => {
    const editor = editorRef.current

    touchEditingRef.current = false
    setTouchEditing(false)

    if (editor) applyEditMode(editor, false)
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur()
    }
  }

  // Attach tap detection to the editor. Only a short, non-moving single-finger
  // touch counts as a tap, so scrolling and long-press selection are ignored.
  const handleEditorMount = (editor) => {
    editorRef.current = editor
    if (!IS_TOUCH) return

    applyEditMode(editor, touchEditingRef.current)

    const node = editor.getDomNode()
    let start = null

    const onTouchStart = (event) => {
      if (event.touches.length !== 1) {
        start = null
        return
      }
      const touch = event.touches[0]
      start = { x: touch.clientX, y: touch.clientY, time: Date.now(), moved: false }
    }

    const onTouchMove = (event) => {
      if (!start) return
      const touch = event.touches[0]
      if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10) {
        start.moved = true
      }
    }

    const onTouchEnd = () => {
      if (!start) return
      const isTap = !start.moved && Date.now() - start.time < 350
      start = null

      if (isTap && !touchEditingRef.current && !readingModeRef.current) {
        enableTouchEditing()
      }
    }

    if (node) {
      node.addEventListener('touchstart', onTouchStart, { passive: true })
      node.addEventListener('touchmove', onTouchMove, { passive: true })
      node.addEventListener('touchend', onTouchEnd, { passive: true })
    }

    // Leaving the editor (keyboard dismissed, tapped elsewhere) goes back to view-only.
    editor.onDidBlurEditorText(() => {
      if (!touchEditingRef.current) return
      blurLockedAt.current = Date.now()
      touchEditingRef.current = false
      setTouchEditing(false)
      applyEditMode(editor, false)
    })
  }


  // Create spotlight gradient
  const getTorchBackground = (x, y, radius, darkness) => {
    const darkOpacity = darkness / 100

    return `radial-gradient(
      circle ${radius}px at ${x}px ${y}px,
      rgba(0, 0, 0, 0) 0%,
      rgba(0, 0, 0, ${darkOpacity * 0.12}) 60%,
      rgba(0, 0, 0, ${darkOpacity}) 100%
    )`
  }


  // Temporary button feedback
  const showButtonStatus = (button) => {
    setButtonStatus(button)

    if (statusTimer.current) {
      clearTimeout(statusTimer.current)
    }

    statusTimer.current = setTimeout(() => {
      setButtonStatus('')
    }, 1500)
  }


  // Save a version and keep only the latest 30 snapshots per room.
  const saveVersionSnapshot = async (snapshotContent, snapshotLanguage) => {
    if (snapshotContent === lastSnapshotContent.current) return false

    try {
      const historyRef = ref(database, `rooms/${roomId}/history`)

      await push(historyRef, {
        content: snapshotContent,
        language: snapshotLanguage || 'plaintext',
        createdAt: Date.now()
      })

      lastSnapshotContent.current = snapshotContent

      const allVersionsSnapshot = await get(
        query(historyRef, orderByChild('createdAt'))
      )
      const allVersions = Object.entries(allVersionsSnapshot.val() || {})
        .sort((a, b) => (a[1].createdAt || 0) - (b[1].createdAt || 0))

      const extraVersions = allVersions.slice(0, Math.max(0, allVersions.length - 30))
      await Promise.all(
        extraVersions.map(([versionId]) =>
          remove(ref(database, `rooms/${roomId}/history/${versionId}`))
        )
      )
      return true
    } catch (error) {
      console.error('Could not save version history:', error)
      return false
    }
  }


  // Firebase real-time listener
  useEffect(() => {
    const contentRef = ref(database, `rooms/${roomId}/content`)

    isLoaded.current = false
    lastSnapshotContent.current = null
    setLoading(true)
    setConnected(false)

    const unsubscribe = onValue(
      contentRef,
      (snapshot) => {
        const remoteContent = snapshot.val() ?? ''

        latestRemoteContent.current = remoteContent
        if (lastSnapshotContent.current === null) {
          if (remoteContent.trim()) {
            // Preserve the room's existing content as its first recoverable version.
            saveVersionSnapshot(remoteContent, detectCodeLanguage(remoteContent))
          } else {
            lastSnapshotContent.current = remoteContent
          }
        }
        setContent(remoteContent)

        isLoaded.current = true
        setLoading(false)
        setConnected(true)
      },
      (error) => {
        console.error('Firebase connection error:', error)
        setConnected(false)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [roomId])


  // Save editor changes to Firebase
  useEffect(() => {
    if (!isLoaded.current) return

    if (content === latestRemoteContent.current) return

    const timer = setTimeout(() => {
      const contentRef = ref(database, `rooms/${roomId}/content`)

      set(contentRef, content)
        .then(() => {
          latestRemoteContent.current = content
        })
        .catch((error) => {
          console.error('Error saving content:', error)
          setConnected(false)
        })
    }, 100)

    return () => clearTimeout(timer)
  }, [content, roomId])


  // Listen for the latest 30 saved versions in this room.
  useEffect(() => {
    const historyQuery = query(
      ref(database, `rooms/${roomId}/history`),
      orderByChild('createdAt'),
      limitToLast(30)
    )

    const unsubscribe = onValue(
      historyQuery,
      (snapshot) => {
        const historyData = snapshot.val() || {}
        const loadedVersions = Object.entries(historyData)
          .map(([id, version]) => ({ id, ...version }))
          .filter((version) => typeof version.content === 'string')
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

        setVersions(loadedVersions)
      },
      (error) => {
        console.error('Version history listener error:', error)
      }
    )

    return () => unsubscribe()
  }, [roomId])


  // Save one automatic snapshot after 60 seconds without editing.
  // Manual saves, Clear, and Restore can create snapshots immediately.
  useEffect(() => {
    if (!isLoaded.current || content === latestRemoteContent.current) return
    if (content === lastSnapshotContent.current) return

    const timer = setTimeout(() => {
      saveVersionSnapshot(content, activeLanguage)
    }, 60000)

    return () => clearTimeout(timer)
  }, [content, roomId, activeLanguage])


  // Multi-layer automatic language detection (only when Auto Detect is selected)
  useEffect(() => {
    if (languageMode !== 'auto') return

    const timer = setTimeout(() => {
      setDetectedLanguage(detectCodeLanguage(content))
    }, 250)

    return () => clearTimeout(timer)
  }, [content, languageMode])


  // Copy all content
  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(content)
      showButtonStatus('copy')
    } catch {
      showButtonStatus('copy-error')
    }
  }


  // Save the current code before clearing the editor.
  const clearContent = async () => {
    if (content.trim()) {
      await saveVersionSnapshot(content, activeLanguage)
    }
    setContent('')
    lastSnapshotContent.current = ''
    showButtonStatus('clear')
  }

  // Let users create a checkpoint whenever they want.
  const saveCurrentVersion = async () => {
    if (!content.trim()) {
      showButtonStatus('version-empty')
      return
    }

    const saved = await saveVersionSnapshot(content, activeLanguage)
    showButtonStatus(saved ? 'version' : 'version-unchanged')
  }


  // Format code on demand. Prettier handles common web/config languages;
  // SQL uses sql-formatter. Other languages remain untouched rather than
  // being reformatted incorrectly by a guessed formatter.
  const formatCode = async () => {
    if (!content.trim()) {
      showButtonStatus('format-empty')
      return
    }

    const language = activeLanguage
    const prettierParsers = {
      javascript: 'babel',
      typescript: 'typescript',
      json: 'json',
      html: 'html',
      css: 'css',
      markdown: 'markdown',
      yaml: 'yaml'
    }

    try {
      let formatted

      if (language === 'sql') {
        formatted = formatSql(content, {
          language: 'sql',
          tabWidth: indentSize,
          keywordCase: 'upper'
        })
      } else if (language === 'java') {
        // Load the uncompressed WASM asset before running google-java-format.
        // Its indentation rules are fixed by the formatter, so indentSize is not used.
        await initializeJavaFormatter()
        formatted = await formatJava(content)
      } else if (prettierParsers[language]) {
        formatted = await prettier.format(content, {
          parser: prettierParsers[language],
          plugins: [
            babelPlugin,
            estreePlugin,
            typescriptPlugin,
            htmlPlugin,
            postcssPlugin,
            markdownPlugin,
            yamlPlugin
          ],
          tabWidth: indentSize,
          useTabs: false,
          semi: true,
          singleQuote: true,
          printWidth: 100
        })
      } else {
        showButtonStatus('format-unsupported')
        return
      }

      if (formatted === content) {
        showButtonStatus('format-unchanged')
        return
      }

      setContent(formatted)
      showButtonStatus('format')
    } catch (error) {
      console.error('Code formatting failed:', error)
      showButtonStatus('format-error')
    }
  }


  // Download text file
  const downloadText = () => {
    const blob = new Blob([content], {
      type: 'text/plain'
    })

    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.download = 'bhaikacode.txt'

    document.body.appendChild(link)
    link.click()
    link.remove()

    URL.revokeObjectURL(url)
  }


  // Copy room link
  const shareRoom = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      showButtonStatus('share')
    } catch {
      showButtonStatus('share-error')
    }
  }


  const restoreSelectedVersion = async () => {
    if (!selectedVersion) return

    // Preserve the current editor content and record the restored version too.
    if (content !== selectedVersion.content) {
      await saveVersionSnapshot(content, activeLanguage)
      await saveVersionSnapshot(
        selectedVersion.content,
        selectedVersion.language || detectCodeLanguage(selectedVersion.content)
      )
    }

    setContent(selectedVersion.content)
    setShowVersionHistory(false)
    setSelectedVersion(null)
    showButtonStatus('restored')
  }


  // Smooth global Torch tracking
  useEffect(() => {
    if (!torchActive) return

    let animationFrame

    const handlePointerMove = (event) => {
      torchTarget.current = {
        x: event.clientX,
        y: event.clientY
      }
    }

    const handlePointerDown = (event) => {
      torchTarget.current = {
        x: event.clientX,
        y: event.clientY
      }
    }

    // Listen globally, including inside Monaco Editor
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerdown', handlePointerDown)

    // Smooth animation loop
    const animateTorch = () => {
      const current = torchPosition.current
      const target = torchTarget.current

      // Higher value = faster response
      const smoothness = 0.22

      current.x += (target.x - current.x) * smoothness
      current.y += (target.y - current.y) * smoothness

      if (torchOverlayRef.current) {
        torchOverlayRef.current.style.background =
          getTorchBackground(
            current.x,
            current.y,
            torchRadius,
            torchDarkness
          )
      }

      animationFrame = requestAnimationFrame(animateTorch)
    }

    animationFrame = requestAnimationFrame(animateTorch)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      cancelAnimationFrame(animationFrame)
    }
  }, [torchActive, torchRadius, torchDarkness])


  // Update spotlight when settings change
  useEffect(() => {
    if (!torchOverlayRef.current) return

    const { x, y } = torchPosition.current

    torchOverlayRef.current.style.background =
      getTorchBackground(
        x,
        y,
        torchRadius,
        torchDarkness
      )
  }, [torchRadius, torchDarkness])


  // Format shortcut: Shift + Alt + F
  useEffect(() => {
    const handleFormatShortcut = (event) => {
      if (event.shiftKey && event.altKey && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        formatCode()
      }
    }

    window.addEventListener('keydown', handleFormatShortcut)
    return () => window.removeEventListener('keydown', handleFormatShortcut)
  }, [content, activeLanguage, indentSize])


  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.altKey && event.key.toLowerCase() === 't') {
        event.preventDefault()
        setTorchActive((previous) => !previous)
      }

      if (event.altKey && event.key.toLowerCase() === 'r') {
        event.preventDefault()
        setReadingMode((previous) => !previous)
      }

      if (event.key === 'Escape') {
        setTorchActive(false)
        setReadingMode(false)
        setShowQR(false)
        setShowVersionHistory(false)
        setSelectedVersion(null)
        setShowTorchSettings(false)
        setShowReadingSettings(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])


  // Close settings when clicking outside
  useEffect(() => {
    if (!showTorchSettings) return

    const handleClick = (event) => {
      if (!event.target.closest('[data-torch-settings]')) {
        setShowTorchSettings(false)
      }
    }

    document.addEventListener('pointerdown', handleClick)

    return () => {
      document.removeEventListener('pointerdown', handleClick)
    }
  }, [showTorchSettings])


  // Keep reading-mode ref current and leave editing when reading starts.
  useEffect(() => {
    readingModeRef.current = readingMode
    if (readingMode && touchEditingRef.current) lockTouchEditing()
  }, [readingMode])


  // Clean up timer
  useEffect(() => {
    return () => {
      if (statusTimer.current) {
        clearTimeout(statusTimer.current)
      }
    }
  }, [])


  const iconButton =
    "flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-transparent text-zinc-400 transition-all duration-200 hover:border-violet-500/30 hover:bg-violet-500/10 hover:text-violet-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60"

  const languageLabels = {
    plaintext: 'Plain Text',
    javascript: 'JavaScript',
    typescript: 'TypeScript',
    python: 'Python',
    java: 'Java',
    cpp: 'C++',
    c: 'C',
    csharp: 'C#',
    html: 'HTML',
    css: 'CSS',
    json: 'JSON',
    sql: 'SQL',
    shell: 'Shell / Bash',
    yaml: 'YAML',
    markdown: 'Markdown',
    xml: 'XML',
    php: 'PHP',
    go: 'Go',
    rust: 'Rust',
    ruby: 'Ruby',
    kotlin: 'Kotlin'
  }

  const languageName = languageLabels[activeLanguage] || 'Plain Text'


  return (
    <div className="flex h-screen h-[100dvh] flex-col overflow-hidden bg-[#09090b] text-zinc-100">

      {/* Header */}
      {!readingMode && (
        <header className="z-10 flex h-14 shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#0d0d10] px-4 sm:px-6">

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400">
              <Code2 size={19} />
            </div>

            <div className="text-lg font-bold tracking-tight">
              Sync<span className="text-violet-400">Pad</span>
            </div>
          </div>

          <div className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium ${
            connected
              ? 'border-emerald-500/20 bg-emerald-500/[0.07] text-emerald-400'
              : 'border-red-500/20 bg-red-500/[0.07] text-red-400'
          }`}>
            {connected ? <Wifi size={13} /> : <WifiOff size={13} />}
            <span>{connected ? 'Connected' : 'Disconnected'}</span>
            <span className={`h-1.5 w-1.5 rounded-full ${
              connected ? 'bg-emerald-400' : 'bg-red-400'
            }`} />
          </div>

        </header>
      )}


      {/* Compact language bar */}
      {!readingMode && (
        <section className="z-10 flex h-12 shrink-0 items-center gap-2 border-b border-white/[0.07] bg-[#0d0d10] px-4">
          <label htmlFor="language-select" className="text-xs text-zinc-500">
            Language
          </label>
          <select
            id="language-select"
            value={languageMode === 'auto' ? 'auto' : manualLanguage}
            onChange={(event) => {
              if (event.target.value === 'auto') {
                setLanguageMode('auto')
              } else {
                setManualLanguage(event.target.value)
                setLanguageMode('manual')
              }
            }}
            className="max-w-[180px] rounded-md border border-violet-500/20 bg-violet-500/10 px-2.5 py-1.5 text-xs font-medium text-violet-300 outline-none focus:border-violet-400"
            title="Choose a language for syntax highlighting"
          >
            <option value="auto" className="bg-[#18181b] text-white">
              Auto Detect ({languageName})
            </option>
            <option value="plaintext" className="bg-[#18181b] text-white">Plain Text</option>
            <option value="javascript" className="bg-[#18181b] text-white">JavaScript</option>
            <option value="typescript" className="bg-[#18181b] text-white">TypeScript</option>
            <option value="python" className="bg-[#18181b] text-white">Python</option>
            <option value="java" className="bg-[#18181b] text-white">Java</option>
            <option value="cpp" className="bg-[#18181b] text-white">C++</option>
            <option value="c" className="bg-[#18181b] text-white">C</option>
            <option value="csharp" className="bg-[#18181b] text-white">C#</option>
            <option value="html" className="bg-[#18181b] text-white">HTML</option>
            <option value="css" className="bg-[#18181b] text-white">CSS</option>
            <option value="json" className="bg-[#18181b] text-white">JSON</option>
            <option value="sql" className="bg-[#18181b] text-white">SQL</option>
            <option value="shell" className="bg-[#18181b] text-white">Shell / Bash</option>
            <option value="yaml" className="bg-[#18181b] text-white">YAML</option>
            <option value="markdown" className="bg-[#18181b] text-white">Markdown</option>
            <option value="xml" className="bg-[#18181b] text-white">XML</option>
            <option value="php" className="bg-[#18181b] text-white">PHP</option>
            <option value="go" className="bg-[#18181b] text-white">Go</option>
            <option value="rust" className="bg-[#18181b] text-white">Rust</option>
            <option value="ruby" className="bg-[#18181b] text-white">Ruby</option>
            <option value="kotlin" className="bg-[#18181b] text-white">Kotlin</option>
          </select>
          {languageMode === 'manual' && (
            <span className="text-[10px] text-amber-400">Manual</span>
          )}
          <select
            aria-label="Indentation size"
            value={indentSize}
            onChange={(event) => setIndentSize(Number(event.target.value))}
            className="ml-auto rounded-md border border-white/10 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-400 outline-none focus:border-violet-500/50"
            title="Indentation size used when formatting"
          >
            <option value={2} className="bg-[#18181b]">2 spaces</option>
            <option value={4} className="bg-[#18181b]">4 spaces</option>
          </select>
        </section>
      )}

      {/* Editor and right-side icon toolbar */}
      <main className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden bg-[#09090b]">
        <EditorPane
          loading={loading}
          activeLanguage={activeLanguage}
          content={content}
          setContent={setContent}
          handleEditorMount={handleEditorMount}
          editorReadOnly={editorReadOnly}
          editorFontSize={editorFontSize}
          editorLineHeight={editorLineHeight}
          editorWordWrap={editorWordWrap}
          isMobile={isMobile}
          showLineNumbers={showLineNumbers}
        />

        <Toolbar
          readingMode={readingMode}
          IS_TOUCH={IS_TOUCH}
          iconButton={iconButton}
          blurLockedAt={blurLockedAt}
          touchEditing={touchEditing}
          lockTouchEditing={lockTouchEditing}
          enableTouchEditing={enableTouchEditing}
          setShowLineNumbers={setShowLineNumbers}
          showLineNumbers={showLineNumbers}
          formatCode={formatCode}
          buttonStatus={buttonStatus}
          copyAll={copyAll}
          clearContent={clearContent}
          downloadText={downloadText}
          saveCurrentVersion={saveCurrentVersion}
          setShowQR={setShowQR}
          setSelectedVersion={setSelectedVersion}
          versions={versions}
          setShowVersionHistory={setShowVersionHistory}
          showButtonStatus={showButtonStatus}
          shareRoom={shareRoom}
          setTorchActive={setTorchActive}
          torchActive={torchActive}
          setShowTorchSettings={setShowTorchSettings}
          showTorchSettings={showTorchSettings}
          setReadingMode={setReadingMode}
          setShowAIChat={setShowAIChat}
        />
        <AIChat
          isOpen={showAIChat}
          onClose={() => setShowAIChat(false)}
          code={content}
          language={activeLanguage}
        />
      </main>


      {/* Footer */}
      {!readingMode && (
        <footer className="flex h-8 shrink-0 items-center justify-between border-t border-white/[0.07] bg-[#0d0d10] px-4 text-[10px] text-zinc-500 sm:px-6">

          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
            SyncPad
            <span className="text-zinc-700">|</span>
            Real-time sharing
          </div>

          <div>{content.length} characters</div>

        </footer>
      )}


      <Modals
        readingMode={readingMode}
        showReadingSettings={showReadingSettings}
        setShowReadingSettings={setShowReadingSettings}
        editorFontSize={editorFontSize}
        setEditorFontSize={setEditorFontSize}
        editorLineHeight={editorLineHeight}
        setEditorLineHeight={setEditorLineHeight}
        editorWordWrap={editorWordWrap}
        setEditorWordWrap={setEditorWordWrap}
        setReadingMode={setReadingMode}
        showTorchSettings={showTorchSettings}
        setShowTorchSettings={setShowTorchSettings}
        torchRadius={torchRadius}
        setTorchRadius={setTorchRadius}
        torchDarkness={torchDarkness}
        setTorchDarkness={setTorchDarkness}
        torchActive={torchActive}
        torchOverlayRef={torchOverlayRef}
        getTorchBackground={getTorchBackground}
        showVersionHistory={showVersionHistory}
        setShowVersionHistory={setShowVersionHistory}
        setSelectedVersion={setSelectedVersion}
        versions={versions}
        selectedVersion={selectedVersion}
        restoreSelectedVersion={restoreSelectedVersion}
        showQR={showQR}
        setShowQR={setShowQR}
        shareRoom={shareRoom}
        buttonStatus={buttonStatus}
        torchPosition={torchPosition}
      />

    </div>
  )
}


function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/:roomId" element={<Room />} />
      </Routes>
    </BrowserRouter>
  )
}


export default App