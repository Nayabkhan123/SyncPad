
import { useEffect, useState } from 'react'
import hljs from 'highlight.js/lib/common'
import { init as initJavaFormatter } from '@scalar/java-fmt'

// Initialize Java formatter only once
let javaFormatterInitialization

export const initializeJavaFormatter = () => {
  if (!javaFormatterInitialization) {
    javaFormatterInitialization = initJavaFormatter({
      url: `${import.meta.env.BASE_URL}assets/java_fmt.wasm`,
      encoding: 'none'
    })
  }

  return javaFormatterInitialization
}

// Detect programming language automatically
export function detectCodeLanguage(source) {
  const code = source.trim()

  if (!code || code.length < 12) return 'plaintext'

  // Detect JSON
  if (
    (code.startsWith('{') || code.startsWith('[')) &&
    (code.endsWith('}') || code.endsWith(']'))
  ) {
    try {
      JSON.parse(code)
      return 'json'
    } catch {
      // Continue with other detection methods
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
    if (pattern.test(code)) {
      scores[language] = (scores[language] || 0) + points
    }
  }

  // Highlight.js provides an additional opinion
  try {
    const result = hljs.highlightAuto(code)

    const aliases = {
      js: 'javascript',
      ts: 'typescript',
      py: 'python',
      sh: 'shell',
      bash: 'shell',
      h: 'c',
      cc: 'cpp',
      cxx: 'cpp',
      cs: 'csharp',
      html: 'html',
      xml: 'xml'
    }

    const candidate = aliases[result.language] || result.language

    if (candidate) {
      scores[candidate] =
        (scores[candidate] || 0) +
        Math.min(4, Math.ceil((result.relevance || 0) / 5))
    }
  } catch {
    // Pattern-based detection still works
  }

  const ranked = Object.entries(scores).sort(
    (a, b) => b[1] - a[1]
  )

  if (!ranked.length) return 'plaintext'

  const [bestLanguage, bestScore] = ranked[0]
  const secondScore = ranked[1]?.[1] || 0

  if (
    bestScore < 5 ||
    (bestScore - secondScore < 2 && bestScore < 10)
  ) {
    return 'plaintext'
  }

  return bestLanguage
}

// Mobile helpers
export const MOBILE_QUERY = '(max-width: 639px)'

export const IS_TOUCH =
  typeof window !== 'undefined' &&
  window.matchMedia('(pointer: coarse)').matches

// Switch Monaco between view-only and editing modes
export function applyEditMode(editor, editing) {
  editor.updateOptions({
    readOnly: !editing,
    domReadOnly: !editing
  })

  const textarea = editor.getDomNode()?.querySelector('textarea')

  if (!textarea) return

  if (editing) {
    textarea.removeAttribute('inputmode')
  } else {
    textarea.setAttribute('inputmode', 'none')
  }
}

// Detect mobile screen size
export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia(MOBILE_QUERY).matches
  )

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY)

    const onChange = (event) => {
      setIsMobile(event.matches)
    }

    media.addEventListener('change', onChange)

    return () => {
      media.removeEventListener('change', onChange)
    }
  }, [])

  return isMobile
}
