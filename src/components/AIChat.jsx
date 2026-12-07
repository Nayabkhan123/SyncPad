
import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  X,
  Send,
  Square,
  Sparkles,
  User,
  Bot,
  LoaderCircle,
  ChevronDown,
  Check,
  Cpu,
  Code2,
  Copy,
  CopyCheck,
  Grip,
  Maximize2,
  Minimize2,
  Pencil,
  RotateCcw,
  Plus
} from 'lucide-react'

const MODEL_GROUPS = [
  {
    provider: 'Google Gemini',
    providerId: 'gemini',
    models: [
      {
        id: 'gemini:gemini-3.8-flash',
        name: 'Gemini 3.8 Flash',
        description: 'Fast general-purpose coding assistant',
        tag: 'Current'
      }
    ]
  },
  {
    provider: 'OpenRouter · Free',
    providerId: 'openrouter',
    models: [
      {
        id: 'openrouter:recursive/flint-v1.1:free',
        name: 'Flint 1.1',
        description: 'Specialized for coding and debugging',
        tag: 'Coding'
      },
      {
        id: 'openrouter:particle-ai/particle-1:free',
        name: 'Particle-1',
        description: 'Software engineering and code tasks',
        tag: 'Coding'
      },
      {
        id: 'openrouter:nvidia/nemotron-3-ultra-550b-a55b:free',
        name: 'Nemotron 3 Ultra',
        description: 'Complex reasoning and problem solving',
        tag: 'Reasoning'
      },
      {
        id: 'openrouter:google/gemma-4-26b-a4b-it:free',
        name: 'Gemma 4 26B',
        description: 'General chat and programming',
        tag: 'General'
      }
    ]
  }
]

const ALL_MODELS = MODEL_GROUPS.flatMap((group) =>
  group.models.map((model) => ({
    ...model,
    provider: group.provider,
    providerId: group.providerId
  }))
)

function markdownToPlainText(markdown) {
  return markdown
    .replace(/```[^\n]*\n([\s\S]*?)```/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/^>\s?/gm, '')
    .trim()
}

const SUGGESTIONS = [
  'Explain my code',
  'Find and fix bugs',
  'Optimize performance',
  'Write unit tests',
  'Explain a programming concept'
]

const MARKDOWN_COMPONENTS = {
  p: ({ children }) => (
    <p className="mb-3 last:mb-0">{children}</p>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-white">{children}</strong>
  ),
  em: ({ children }) => (
    <em className="italic text-zinc-200">{children}</em>
  ),
  h1: ({ children }) => (
    <h1 className="mb-2 mt-4 text-base font-bold text-white">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 mt-4 text-sm font-bold text-white">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-2 mt-3 text-sm font-semibold text-zinc-100">{children}</h3>
  ),
  ul: ({ children }) => (
    <ul className="mb-3 ml-4 list-disc space-y-1">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-3 ml-4 list-decimal space-y-1">{children}</ol>
  ),
  li: ({ children }) => (
    <li className="pl-1">{children}</li>
  ),
  code: ({ children, className }) => {
    const isBlock = Boolean(className)

    return isBlock ? (
      <code className={`${className || ''} block whitespace-pre text-[11px] leading-5`}>
        {children}
      </code>
    ) : (
      <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-violet-300">
        {children}
      </code>
    )
  },
  pre: ({ children }) => (
    <pre className="my-3 max-w-full overflow-x-auto rounded-lg border border-white/10 bg-[#09090b] p-3">
      {children}
    </pre>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-2 border-violet-400/50 pl-3 text-zinc-400">
      {children}
    </blockquote>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-violet-300 underline hover:text-violet-200"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-white/10 bg-white/5 px-2 py-2 font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-white/10 px-2 py-2">{children}</td>
  ),
  hr: () => <hr className="my-3 border-white/10" />
}

export default function AIChat({ isOpen, onClose, code, language }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const [includeEditorContent, setIncludeEditorContent] = useState(false)

  const [selectedModelId, setSelectedModelId] = useState(
    'gemini:gemini-3.8-flash'
  )

  const [modelMenuOpen, setModelMenuOpen] = useState(false)
  const [copiedMessageId, setCopiedMessageId] = useState(null)
  const [editingMessageId, setEditingMessageId] = useState(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const [panelSize, setPanelSize] = useState({
    width: 420,
    height: 680
  })

  const messagesEndRef = useRef(null)
  const modelMenuRef = useRef(null)
  const panelRef = useRef(null)
  const resizeStartRef = useRef(null)
  const abortControllerRef = useRef(null)
  const copyTimerRef = useRef(null)

  const selectedModel =
    ALL_MODELS.find((model) => model.id === selectedModelId) ||
    ALL_MODELS[0]

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        modelMenuRef.current &&
        !modelMenuRef.current.contains(event.target)
      ) {
        setModelMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()

      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  if (!isOpen) return null

  const handleClose = () => {
    abortControllerRef.current?.abort()
    onClose()
  }

  // Start a fresh conversation.
  const handleNewChat = () => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null

    setMessages([])
    setInput('')
    setEditingMessageId(null)
    setLoading(false)
    setModelMenuOpen(false)
  }

  const handleResizeStart = (event) => {
    event.preventDefault()
    event.stopPropagation()

    const panel = panelRef.current
    if (!panel) return

    resizeStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      width: panel.offsetWidth,
      height: panel.offsetHeight
    }

    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handleResizeMove = (event) => {
    if (!resizeStartRef.current) return

    const start = resizeStartRef.current

    const newWidth = start.width - (event.clientX - start.x)
    const newHeight = start.height - (event.clientY - start.y)

    setPanelSize({
      width: Math.max(320, Math.min(newWidth, window.innerWidth)),
      height: Math.max(400, Math.min(newHeight, window.innerHeight))
    })
  }

  const handleResizeEnd = () => {
    resizeStartRef.current = null
  }

  const copyResponse = async (message) => {
    try {
      const renderedHTML = renderToStaticMarkup(
        <ReactMarkdown remarkPlugins={[remarkGfm]}>
          {message.content}
        </ReactMarkdown>
      )

      const html = `
        <div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #222;">
          ${renderedHTML}
        </div>
      `

      const plainText = markdownToPlainText(message.content)

      if (
        navigator.clipboard?.write &&
        typeof ClipboardItem !== 'undefined'
      ) {
        const clipboardItem = new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' })
        })

        await navigator.clipboard.write([clipboardItem])
      } else {
        await navigator.clipboard.writeText(plainText)
      }

      setCopiedMessageId(message.id)

      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }

      copyTimerRef.current = setTimeout(() => {
        setCopiedMessageId(null)
      }, 1800)
    } catch (error) {
      console.error('Could not copy response:', error)
    }
  }

  const stopGeneration = () => {
    abortControllerRef.current?.abort()
  }

  const runRequest = async (message, previousMessages) => {
    const userMessage = {
      id: Date.now() + Math.random(),
      role: 'user',
      content: message
    }

    setMessages([...previousMessages, userMessage])
    setLoading(true)

    const controller = new AbortController()
    abortControllerRef.current = controller

    let assistantId = null

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        signal: controller.signal,
        body: JSON.stringify({
          message,
          code: includeEditorContent ? code : '',
          language: includeEditorContent ? language : 'text',
          modelId: selectedModelId
        })
      })

      if (!response.ok) {
        let errorMessage = 'AI request failed.'

        try {
          const data = await response.json()
          errorMessage = data.error || errorMessage
        } catch {
          // Keep the default error message.
        }

        throw new Error(errorMessage)
      }

      if (selectedModel.providerId === 'gemini') {
        const data = await response.json()

        setMessages((previous) => [
          ...previous,
          {
            id: Date.now() + Math.random(),
            role: 'assistant',
            content: data.answer
          }
        ])

        return
      }

      if (!response.body) {
        throw new Error('Response stream is unavailable.')
      }

      assistantId = Date.now() + Math.random()

      setMessages((previous) => [
        ...previous,
        {
          id: assistantId,
          role: 'assistant',
          content: ''
        }
      ])

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      let buffer = ''
      let finished = false

      const updateAssistant = (text) => {
        setMessages((previous) =>
          previous.map((item) =>
            item.id === assistantId
              ? { ...item, content: item.content + text }
              : item
          )
        )
      }

      const processEvent = (eventText) => {
        const lines = eventText.split(/\r?\n/)

        const dataLine = lines.find((line) =>
          line.startsWith('data:')
        )

        if (!dataLine) return

        const payload = dataLine.slice(5).trim()

        if (payload === '[DONE]') {
          finished = true
          return
        }

        const errorEvent = lines.some((line) =>
          line.trim() === 'event: error'
        )

        let data

        try {
          data = JSON.parse(payload)
        } catch {
          return
        }

        if (errorEvent || data.error) {
          throw new Error(data.error || 'AI streaming failed.')
        }

        if (typeof data.text === 'string') {
          updateAssistant(data.text)
        }
      }

      try {
        while (!finished) {
          const { value, done } = await reader.read()

          if (done) break

          buffer += decoder.decode(value, { stream: true })

          const events = buffer.split(/\r?\n\r?\n/)
          buffer = events.pop() || ''

          for (const eventText of events) {
            processEvent(eventText)

            if (finished) break
          }
        }

        buffer += decoder.decode()

        if (!finished && buffer.trim()) {
          processEvent(buffer)
        }
      } finally {
        reader.releaseLock()
      }

      if (!finished) {
        setMessages((previous) =>
          previous.map((item) =>
            item.id === assistantId && !item.content
              ? {
                  ...item,
                  role: 'error',
                  content: 'The AI returned an empty response.'
                }
              : item
          )
        )
      }

    } catch (error) {
      if (error.name === 'AbortError') {
        if (assistantId !== null) {
          setMessages((previous) =>
            previous.map((item) =>
              item.id === assistantId
                ? { ...item, stopped: true }
                : item
            )
          )
        }
      } else if (assistantId !== null) {
        setMessages((previous) =>
          previous.map((item) =>
            item.id === assistantId
              ? {
                  ...item,
                  role: 'error',
                  content: error.message || 'Something went wrong.'
                }
              : item
          )
        )
      } else {
        setMessages((previous) => [
          ...previous,
          {
            id: Date.now() + Math.random(),
            role: 'error',
            content: error.message || 'Something went wrong.'
          }
        ])
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
        setLoading(false)
      }
    }
  }

  const sendMessage = async (event) => {
    event?.preventDefault()

    if (loading) {
      stopGeneration()
      return
    }

    const message = input.trim()
    if (!message) return

    let previousMessages = messages

    if (editingMessageId !== null) {
      const editIndex = messages.findIndex(
        (item) => item.id === editingMessageId
      )

      if (editIndex !== -1) {
        previousMessages = messages.slice(0, editIndex)
      }
    }

    setInput('')
    setEditingMessageId(null)

    await runRequest(message, previousMessages)
  }

  const editPrompt = (message) => {
    if (loading) return

    setInput(message.content)
    setEditingMessageId(message.id)
  }

  const cancelEdit = () => {
    setInput('')
    setEditingMessageId(null)
  }

  const regenerateResponse = async (assistantIndex) => {
    if (loading) return

    let userIndex = -1

    for (let i = assistantIndex - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        userIndex = i
        break
      }
    }

    if (userIndex === -1) return

    const originalPrompt = messages[userIndex].content
    const previousMessages = messages.slice(0, userIndex)

    setInput('')
    setEditingMessageId(null)

    await runRequest(originalPrompt, previousMessages)
  }

  const editingMessage = messages.find(
    (item) => item.id === editingMessageId
  )

  return (
    <section
      ref={panelRef}
      style={
        isFullscreen
          ? { width: '100vw', height: '100dvh' }
          : {
              width: `min(${panelSize.width}px, 100vw)`,
              height: `min(${panelSize.height}px, 100dvh)`
            }
      }
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-[100] rounded-none border-0 bg-[#0b0b10]'
          : 'absolute bottom-0 right-0 z-30 rounded-tl-xl bg-[#111114]'
      } flex max-h-full max-w-full flex-col overflow-hidden border border-white/10 shadow-2xl`}
    >
      {!isFullscreen && (
        <div
          onPointerDown={handleResizeStart}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeEnd}
          onPointerCancel={handleResizeEnd}
          className="absolute left-0 top-0 z-50 flex h-5 w-5 cursor-nwse-resize touch-none items-start justify-start text-zinc-600 hover:text-violet-300"
          title="Drag to resize chat"
        >
          <Grip size={14} />
        </div>
      )}

      {/* Header */}
      <header
        className={`flex h-16 shrink-0 items-center justify-between border-b border-white/10 ${
          isFullscreen ? 'px-5 md:px-10' : 'px-4 pl-6'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
            <Sparkles size={19} />
          </div>

          <div>
            <h2 className="text-sm font-semibold text-white">
              SyncPad AI
            </h2>
            <p className="text-[10px] text-zinc-500">
              Your AI coding workspace
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isFullscreen && (
            <button
              type="button"
              onClick={handleNewChat}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
            >
              <Plus size={14} />
              New Chat
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((previous) => !previous)}
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
            title={isFullscreen ? 'Exit workspace' : 'Open workspace'}
            aria-label={isFullscreen ? 'Exit workspace' : 'Open workspace'}
          >
            {isFullscreen
              ? <Minimize2 size={17} />
              : <Maximize2 size={17} />}
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
            title="Close AI Assistant"
            aria-label="Close AI Assistant"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      {/* Conversation */}
      <div
        className={`min-h-0 flex-1 overflow-y-auto ${
          isFullscreen ? 'w-full px-5 py-8 md:px-10' : 'p-4'
        }`}
      >
        <div
          className={`flex flex-col gap-5 ${
            isFullscreen ? 'mx-auto w-full max-w-4xl' : ''
          }`}
        >
          {messages.length === 0 && (
            <div
              className={`m-auto flex flex-col items-center text-center ${
                isFullscreen ? 'max-w-xl py-16' : 'max-w-xs'
              }`}
            >
              <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-300">
                <Sparkles size={30} />
              </div>

              <h3
                className={`font-semibold text-zinc-100 ${
                  isFullscreen ? 'text-2xl' : 'text-base'
                }`}
              >
                What are we building today?
              </h3>

              <p className="mt-3 max-w-md text-sm leading-6 text-zinc-500">
                Ask questions, understand your code, find bugs, optimize
                performance, or explore new ideas with AI.
              </p>

              <div className="mt-7 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setInput(suggestion)}
                    className="rounded-full border border-white/10 bg-white/[0.02] px-4 py-2.5 text-xs text-zinc-400 transition hover:border-violet-400/40 hover:bg-violet-500/10 hover:text-violet-300"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message, index) => (
            <div
              key={message.id || index}
              className={`flex gap-3 ${
                message.role === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  message.role === 'user'
                    ? 'bg-violet-500/20 text-violet-300'
                    : message.role === 'error'
                      ? 'bg-red-500/15 text-red-400'
                      : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {message.role === 'user'
                  ? <User size={15} />
                  : <Bot size={15} />}
              </div>

              <div
                className={`min-w-0 ${
                  isFullscreen ? 'max-w-[90%] md:max-w-[82%]' : 'max-w-[85%]'
                }`}
              >
                <div
                  className={`rounded-xl px-4 py-3 text-sm leading-6 ${
                    message.role === 'user'
                      ? 'bg-violet-600/20 text-violet-100'
                      : message.role === 'error'
                        ? 'bg-red-500/10 text-red-300'
                        : 'bg-zinc-800/70 text-zinc-200'
                  }`}
                >
                  <div className="break-words text-sm leading-7">
                    {message.role === 'user' || message.role === 'error' ? (
                      <div className="whitespace-pre-wrap">
                        {message.content}
                      </div>
                    ) : (
                      message.content ? (
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={MARKDOWN_COMPONENTS}
                        >
                          {message.content}
                        </ReactMarkdown>
                      ) : (
                        <span className="text-zinc-500">
                          {message.stopped ? 'Generation stopped.' : ' '}
                        </span>
                      )
                    )}
                  </div>
                </div>

                {message.role === 'user' && (
                  <div className="mt-1 flex justify-end px-1">
                    <button
                      type="button"
                      onClick={() => editPrompt(message)}
                      disabled={loading}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] text-zinc-500 transition hover:bg-white/5 hover:text-violet-300 disabled:opacity-40"
                      title="Edit and resend prompt"
                    >
                      <Pencil size={11} />
                      Edit
                    </button>
                  </div>
                )}

                {message.role === 'assistant' && message.content && (
                  <div className="mt-1 flex items-center gap-2 px-1">
                    <button
                      type="button"
                      onClick={() => copyResponse(message)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] text-zinc-500 transition hover:bg-white/5 hover:text-violet-300"
                      title="Copy formatted response"
                    >
                      {copiedMessageId === message.id ? (
                        <>
                          <CopyCheck size={12} />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          Copy
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => regenerateResponse(index)}
                      disabled={loading}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] text-zinc-500 transition hover:bg-white/5 hover:text-violet-300 disabled:opacity-40"
                      title="Regenerate response"
                    >
                      <RotateCcw size={11} />
                      Regenerate
                    </button>

                    {message.stopped && (
                      <span className="text-[10px] text-zinc-600">
                        Generation stopped
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <LoaderCircle size={15} className="animate-spin" />
              {selectedModel.name} is responding...
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Composer */}
      <form
        onSubmit={sendMessage}
        className={`shrink-0 border-t border-white/10 ${
          isFullscreen ? 'w-full px-5 py-5 md:px-10' : 'p-3'
        }`}
      >
        <div
          className={`${
            isFullscreen ? 'mx-auto w-full max-w-4xl' : ''
          }`}
        >
          {editingMessage && (
            <div className="mb-2 flex items-center justify-between rounded-lg border border-violet-500/20 bg-violet-500/10 px-3 py-2">
              <div className="flex items-center gap-2 text-[11px] text-violet-300">
                <Pencil size={12} />
                Editing previous message
              </div>

              <button
                type="button"
                onClick={cancelEdit}
                className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                title="Cancel editing"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div
            className={`rounded-xl border border-white/10 bg-[#09090b] p-3 focus-within:border-violet-500/50 ${
              isFullscreen ? 'shadow-xl shadow-black/20' : ''
            }`}
          >
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !loading) {
                  event.preventDefault()
                  sendMessage()
                }
              }}
              placeholder="Ask anything about your code or ideas..."
              rows={1}
                className={`w-full resize-y bg-transparent px-1 py-1 text-sm leading-6 text-zinc-200 outline-none placeholder:text-zinc-600 ${
                isFullscreen ? 'min-h-12 max-h-24' : 'min-h-12 max-h-32'
                }`}            
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
              <span className="text-[10px] text-zinc-600">
                Enter to send · Shift + Enter for new line
              </span>

              <div className="flex shrink-0 items-center gap-1.5">
                {/* Editor context toggle */}
                <button
                  type="button"
                  onClick={() =>
                    setIncludeEditorContent((previous) => !previous)
                  }
                  disabled={loading}
                  className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[10px] transition ${
                    includeEditorContent
                      ? 'border-violet-500/40 bg-violet-500/15 text-violet-300'
                      : 'border-white/10 bg-white/[0.03] text-zinc-500 hover:bg-white/[0.07] hover:text-zinc-300'
                  } disabled:cursor-not-allowed disabled:opacity-40`}
                  title={
                    includeEditorContent
                      ? 'Editor content will be included'
                      : 'Editor content will not be included'
                  }
                  aria-pressed={includeEditorContent}
                >
                  <Code2 size={13} />
                  Code
                  {includeEditorContent && <Check size={12} />}
                </button>

                {/* Model selector */}
                <div ref={modelMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setModelMenuOpen((previous) => !previous)
                    }
                    className="flex h-8 max-w-[150px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 text-[10px] text-zinc-300 transition hover:border-violet-500/40 hover:bg-violet-500/10"
                    title={`Selected model: ${selectedModel.name}`}
                  >
                    <Cpu size={13} className="shrink-0 text-violet-300" />
                    <span className="truncate">{selectedModel.name}</span>
                    <ChevronDown
                      size={12}
                      className={`shrink-0 transition-transform ${
                        modelMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {modelMenuOpen && (
                    <div className="absolute bottom-full right-0 z-50 mb-2 max-h-[55vh] w-64 overflow-y-auto rounded-xl border border-white/10 bg-[#1a1a20] p-2 shadow-2xl">
                      <div className="px-2 py-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Choose AI model
                      </div>

                      {MODEL_GROUPS.map((group) => (
                        <div key={group.providerId} className="mb-2">
                          <div className="px-2 py-1.5 text-[10px] font-semibold text-violet-300">
                            {group.provider}
                          </div>

                          {group.models.map((model) => {
                            const isSelected = selectedModelId === model.id

                            return (
                              <button
                                type="button"
                                key={model.id}
                                onClick={() => {
                                  setSelectedModelId(model.id)
                                  setModelMenuOpen(false)
                                }}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2.5 text-left transition ${
                                  isSelected
                                    ? 'bg-violet-500/15 ring-1 ring-violet-400/30'
                                    : 'hover:bg-white/[0.05]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`text-xs font-medium ${
                                        isSelected
                                          ? 'text-violet-200'
                                          : 'text-zinc-200'
                                      }`}
                                    >
                                      {model.name}
                                    </span>

                                    {model.tag && (
                                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] text-zinc-400">
                                        {model.tag}
                                      </span>
                                    )}
                                  </div>

                                  <p className="mt-1 text-[10px] text-zinc-500">
                                    {model.description}
                                  </p>
                                </div>

                                {isSelected && (
                                  <Check
                                    size={15}
                                    className="shrink-0 text-violet-300"
                                  />
                                )}
                              </button>
                            )
                          })}
                        </div>
                      ))}

                      <div className="border-t border-white/10 px-2 pt-2">
                        <p className="text-[9px] leading-4 text-zinc-500">
                          Free models have usage limits and may occasionally be unavailable.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Send / Stop */}
                <button
                  type={loading ? 'button' : 'submit'}
                  onClick={loading ? stopGeneration : undefined}
                  disabled={!loading && !input.trim()}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg text-white transition ${
                    loading
                      ? 'bg-red-600 hover:bg-red-500'
                      : 'bg-violet-600 hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40'
                  }`}
                  aria-label={loading ? 'Stop generation' : 'Send message'}
                  title={loading ? 'Stop generation' : 'Send message'}
                >
                  {loading
                    ? <Square size={13} fill="currentColor" />
                    : <Send size={15} />}
                </button>
              </div>
            </div>
          </div>

          <p className="mt-2 text-center text-[10px] leading-4 text-zinc-600">
            {includeEditorContent
              ? 'Editor content will be sent with your message. Avoid passwords or confidential information.'
              : 'Editor content is not included. Turn on Code to share it with the AI.'}
          </p>
        </div>
      </form>
    </section>
  )
}
