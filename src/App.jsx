import {
  BrowserRouter,
  Routes,
  Route,
  useParams,
  useNavigate
} from 'react-router-dom'

import { useEffect, useRef, useState } from 'react'
import Editor from '@monaco-editor/react'

import {
  Code2,
  Copy,
  CopyCheck,
  Check,
  Trash2,
  Download,
  Share2,
  QrCode,
  X,
  Wifi,
  WifiOff,
  Lightbulb,
  SlidersHorizontal,
  BookOpen,
  Maximize2,
  Settings2,
  History,
  RotateCcw,
  Save,
  Pencil,
  Lock,
  Hash
} from 'lucide-react'

import { QRCodeSVG } from 'qrcode.react'
import hljs from 'highlight.js/lib/common'

import * as prettier from 'prettier/standalone'
import * as babelPlugin from 'prettier/plugins/babel'
import * as estreePlugin from 'prettier/plugins/estree'
import * as typescriptPlugin from 'prettier/plugins/typescript'
import * as htmlPlugin from 'prettier/plugins/html'
import * as postcssPlugin from 'prettier/plugins/postcss'
import * as markdownPlugin from 'prettier/plugins/markdown'
import * as yamlPlugin from 'prettier/plugins/yaml'
import { format as formatSql } from 'sql-formatter'
import { format as formatJava, init as initJavaFormatter } from '@scalar/java-fmt'

import { ref, onValue, set, push, query, orderByChild, limitToLast, get, remove } from 'firebase/database'
import { database } from './firebase'


// Initialize the Java formatter once, using the uncompressed WASM asset.
let javaFormatterInitialization

const initializeJavaFormatter = () => {
  if (!javaFormatterInitialization) {
    javaFormatterInitialization = initJavaFormatter({
      url: `${import.meta.env.BASE_URL}assets/java_fmt.wasm`,
      encoding: 'none'
    })
  }

  return javaFormatterInitialization
}


// Multi-signal language detection. This is heuristic: ambiguous snippets can
// still be impossible to distinguish, so uncertain results fall back to Plain Text.
function detectCodeLanguage(source) {
  const code = source.trim()
  if (!code || code.length < 12) return 'plaintext'

  // Valid JSON is a strong, deterministic signal.
  if ((code.startsWith('{') || code.startsWith('[')) &&
      (code.endsWith('}') || code.endsWith(']'))) {
    try {
      JSON.parse(code)
      return 'json'
    } catch {
      // Continue with the other detectors.
    }
  }

  const rules = [
    ['java', /\bpublic\s+static\s+void\s+main\s*\(/, 12],
    ['java', /\bSystem\.out\.(print|println)\s*\(/, 7],
    ['java', /\b(public|private|protected)\s+(class|interface|enum)\s+\w+/, 5],
    ['java', /\bimport\s+java\.[\w.]+;/, 8],
    ['python', /^\s*def\s+\w+\s*\([^)]*\)\s*:/m, 9],
    ['python', /^\s*(from\s+\w+(\.\w+)*\s+import|import\s+\w+)/m, 5],
    ['python', /^\s*(if|elif|else|for|while|try|except|with)\b.*:\s*$/m, 3],
    ['python', /\b(print|self|None|True|False|lambda|yield)\b/, 2],
    ['cpp', /^\s*#\s*include\s*[<"]/m, 10],
    ['cpp', /\bstd::(cout|cin|string|vector|endl)\b/, 8],
    ['cpp', /\busing\s+namespace\s+std\s*;/, 7],
    ['cpp', /\b(cout|cin)\s*<<|>>\s*\w+/, 5],
    ['c', /^\s*#\s*include\s*[<"](stdio|stdlib|string|math)\.h[>"]/m, 9],
    ['c', /\bprintf\s*\(|\bscanf\s*\(/, 6],
    ['c', /\bint\s+main\s*\([^)]*\)\s*\{/, 5],
    ['csharp', /^\s*using\s+System\s*;/m, 10],
    ['csharp', /\bConsole\.Write(Line)?\s*\(/, 8],
    ['csharp', /\bnamespace\s+[\w.]+\s*\{/, 5],
    ['typescript', /\b(interface|type)\s+\w+\s*(<[^>]+>)?\s*=?\s*\{/, 8],
    ['typescript', /:\s*(string|number|boolean|unknown|any|void)\b/, 5],
    ['typescript', /\bas\s+(string|number|boolean|\w+\[\])\b/, 3],
    ['javascript', /\b(const|let|var)\s+\w+\s*=/, 4],
    ['javascript', /\bconsole\.(log|error|warn)\s*\(/, 5],
    ['javascript', /\b(function\s+\w+|\w+\s*=>)\s*\(/, 4],
    ['javascript', /\b(require\s*\(|module\.exports|export\s+default)\b/, 5],
    ['go', /^\s*package\s+\w+/m, 9],
    ['go', /\bfunc\s+(main|\w+)\s*\(/, 6],
    ['go', /\bfmt\.(Print|Println|Printf)\s*\(/, 7],
    ['rust', /\bfn\s+main\s*\(/, 9],
    ['rust', /\blet\s+mut\s+\w+/, 7],
    ['rust', /\b(use\s+std::|println!\s*\(|impl\s+\w+)/, 6],
    ['kotlin', /\bfun\s+main\s*\(/, 9],
    ['kotlin', /\b(val|var)\s+\w+\s*:/, 5],
    ['kotlin', /\bprintln\s*\(/, 3],
    ['ruby', /^\s*def\s+\w+/m, 6],
    ['ruby', /\b(puts|require|elsif|unless|end)\b/, 4],
    ['php', /<\?php|<\?=/i, 12],
    ['php', /\$[a-z_][\w]*\s*=/i, 3],
    ['php', /\b(echo|print_r|var_dump)\s*\(?/i, 3],
    ['sql', /^\s*(SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|CREATE\s+TABLE|DELETE\s+FROM)\b/im, 10],
    ['sql', /\b(FROM|WHERE|JOIN|GROUP\s+BY|ORDER\s+BY|HAVING)\b/i, 3],
    ['html', /<!doctype\s+html|<html[\s>]/i, 12],
    ['html', /<(head|body|div|span|script|style|section|main)(\s|>|\/)/i, 6],
    ['xml', /^\s*<\?xml\b/i, 12],
    ['xml', /xmlns(:\w+)?\s*=/i, 5],
    ['css', /(^|})\s*[^@{}][^{]+\{\s*[^}]*:[^}]+;/m, 6],
    ['css', /@(media|import|keyframes|font-face)\b/i, 6],
    ['yaml', /^\s*[\w.-]+\s*:\s+[^:{\[].*$/m, 3],
    ['yaml', /^\s*-\s+\w+/m, 3],
    ['markdown', /^\s{0,3}#{1,6}\s+.+$/m, 6],
    ['markdown', /^\s*```[\w+-]*\s*$/m, 6],
    ['markdown', /^\s*[-*+]\s+.+$/m, 2],
    ['shell', /^\s*#!.*\b(bash|sh|zsh)\b/m, 10],
    ['shell', /^\s*(sudo|npm|npx|yarn|git|docker|cd|mkdir|grep|curl)\s+/m, 5],
    ['shell', /\$\s+[\w./-]+|\becho\s+['"]?/m, 2]
  ]

  const scores = {}
  for (const [language, pattern, points] of rules) {
    if (pattern.test(code)) scores[language] = (scores[language] || 0) + points
  }

  // Highlight.js provides a second opinion, not the only decision-maker.
  try {
    const result = hljs.highlightAuto(code)
    const aliases = { js: 'javascript', ts: 'typescript', py: 'python', sh: 'shell', bash: 'shell', h: 'c', cc: 'cpp', cxx: 'cpp', cs: 'csharp', html: 'html', xml: 'xml' }
    const candidate = aliases[result.language] || result.language
    if (candidate) scores[candidate] = (scores[candidate] || 0) + Math.min(4, Math.ceil((result.relevance || 0) / 5))
  } catch {
    // Pattern-based detection still works if Highlight.js cannot classify it.
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1])
  if (!ranked.length) return 'plaintext'

  const [bestLanguage, bestScore] = ranked[0]
  const secondScore = ranked[1]?.[1] || 0

  // Require enough evidence and a clear lead to avoid misleading guesses.
  if (bestScore < 5 || (bestScore - secondScore < 2 && bestScore < 10)) {
    return 'plaintext'
  }

  return bestLanguage
}


// Mobile helpers
const MOBILE_QUERY = '(max-width: 639px)'

// True on phones/tablets where the on-screen keyboard exists.
const IS_TOUCH =
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

// Switch Monaco between "view only" (no keyboard) and "editing" (keyboard allowed).
// inputmode="none" is a second safeguard so focus alone never raises the keyboard.
function applyEditMode(editor, editing) {
  editor.updateOptions({ readOnly: !editing, domReadOnly: !editing })

  const textarea = editor.getDomNode()?.querySelector('textarea')
  if (!textarea) return

  if (editing) {
    textarea.removeAttribute('inputmode')
  } else {
    textarea.setAttribute('inputmode', 'none')
  }
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia(MOBILE_QUERY).matches
  )

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY)
    const onChange = (event) => setIsMobile(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  return isMobile
}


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
        <div className="min-h-0 min-w-0 flex-1">
          {loading ? (
            <div className="flex h-full items-center justify-center gap-3 text-sm text-zinc-500">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-violet-500/30 border-t-violet-400" />
              Connecting to room...
            </div>
          ) : (
            <Editor
              height="100%"
              theme="vs-dark"
              language={activeLanguage}
              value={content}
              onChange={(value) => setContent(value ?? '')}
              onMount={handleEditorMount}
              options={{
                readOnly: editorReadOnly,
                domReadOnly: editorReadOnly,
                readOnlyMessage: { value: 'Tap the code to start editing' },
                minimap: { enabled: false },
                fontSize: editorFontSize,
                lineHeight: editorLineHeight,
                wordWrap: editorWordWrap,
                automaticLayout: true,
                scrollBeyondLastLine: false,
                padding: { top: 18 },
                smoothScrolling: true,
                scrollbar: {
                  verticalScrollbarSize: isMobile ? 4 : 8,
                  horizontalScrollbarSize: isMobile ? 4 : 8
                },
                overviewRulerLanes: 0,

                // Gutter: reclaim the space
                lineNumbers: showLineNumbers ? 'on' : 'off',
                lineNumbersMinChars: isMobile ? 2 : 3,
                lineDecorationsWidth: isMobile ? 6 : 10,
                glyphMargin: false,
                folding: !isMobile,

                renderLineHighlight: 'gutter',
                cursorBlinking: 'smooth',
                fontFamily: "'JetBrains Mono', Consolas, monospace"
              }}
            />
          )}
        </div>

        {!readingMode && (
          <aside
            aria-label="Editor actions"
            className="z-20 flex w-10 shrink-0 flex-col items-center gap-1.5 overflow-y-auto border-l border-white/[0.07] bg-[#0d0d10] py-2 sm:w-12 sm:gap-2 sm:py-3"
          >
            {IS_TOUCH && (
              <>
                <button
                  onClick={() => {
                    // A blur caused by this very tap already locked the editor.
                    const justLocked = Date.now() - blurLockedAt.current < 500
                    if (touchEditing || justLocked) {
                      lockTouchEditing()
                    } else {
                      enableTouchEditing()
                    }
                  }}
                  className={`${iconButton} ${
                    touchEditing ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300' : ''
                  }`}
                  title={touchEditing ? 'Editing on (tap to lock)' : 'Tap the code to edit'}
                  aria-label="Toggle editing"
                >
                  {touchEditing ? <Pencil size={16} /> : <Lock size={16} />}
                </button>

                <div className="my-0.5 h-px w-5 shrink-0 bg-white/10" />
              </>
            )}

            <button
              onClick={() => setShowLineNumbers((previous) => !previous)}
              className={`${iconButton} ${
                showLineNumbers ? 'border-violet-400/40 bg-violet-500/15 text-violet-300' : ''
              }`}
              title={showLineNumbers ? 'Hide line numbers' : 'Show line numbers'}
              aria-label="Toggle line numbers"
            >
              <Hash size={17} />
            </button>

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

            <button
              onClick={copyAll}
              className={iconButton}
              title={buttonStatus === 'copy' ? 'Copied!' : buttonStatus === 'copy-error' ? 'Copy failed' : 'Copy all'}
              aria-label="Copy all"
            >
              {buttonStatus === 'copy'
                ? <CopyCheck size={17} className="text-emerald-400" />
                : <Copy size={17} />}
            </button>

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

            <button onClick={downloadText} className={iconButton} title="Download as text file" aria-label="Download">
              <Download size={17} />
            </button>

            <button
              onClick={saveCurrentVersion}
              className={iconButton}
              title={
                buttonStatus === 'version' ? 'Saved!' :
                buttonStatus === 'version-unchanged' ? 'Already saved' :
                buttonStatus === 'version-empty' ? 'No code to save' :
                'Save version'
              }
              aria-label="Save version"
            >
              <Save
                size={17}
                className={buttonStatus === 'version' ? 'text-emerald-400' : ''}
              />
            </button>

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

            <button
              onClick={shareRoom}
              className={iconButton}
              title={buttonStatus === 'share' ? 'Link copied!' : buttonStatus === 'share-error' ? 'Copy link failed' : 'Copy room link'}
              aria-label="Copy room link"
            >
              <Share2
                size={17}
                className={buttonStatus === 'share' ? 'text-emerald-400' : ''}
              />
            </button>

            <button
              onClick={() => setShowQR(true)}
              className={`${iconButton} text-violet-300 hover:text-violet-200`}
              title="Show QR code"
              aria-label="Show QR code"
            >
              <QrCode size={17} />
            </button>

            <div className="my-1 h-px w-6 shrink-0 bg-white/10" />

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

            <div data-torch-settings className="shrink-0">
              <button
                onClick={() => setShowTorchSettings((previous) => !previous)}
                title="Torch settings"
                aria-label="Torch settings"
                className={`${iconButton} ${
                  showTorchSettings ? 'border-violet-400 bg-violet-500/20 text-violet-300' : ''
                }`}
              >
                <SlidersHorizontal size={17} />
              </button>
            </div>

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


      {/* Separate fixed Torch Settings popup */}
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
                  <p className="mt-1 text-[11px] text-zinc-500">Latest {versions.length} saved versions</p>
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
                    <p className="mt-1 text-xs leading-5 text-zinc-500">Save a version manually, or wait 1 minute after your last edit for an automatic snapshot.</p>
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
                        {version.createdAt ? new Date(version.createdAt).toLocaleString() : 'Date unavailable'}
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
                        {selectedVersion.createdAt ? new Date(selectedVersion.createdAt).toLocaleString() : 'Date unavailable'}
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