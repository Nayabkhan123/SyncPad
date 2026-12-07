
import { useState } from 'react'
import {
  Bot,
  X,
  Send,
  User,
  Sparkles,
  LoaderCircle,
  Code2,
} from 'lucide-react'

export default function AIAssistant({
  content,
  language,
  onClose,
}) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const sendMessage = async (text = input) => {
    const question = text.trim()

    if (!question || loading) return

    setMessages((previous) => [
      ...previous,
      { role: 'user', content: question },
    ])

    setInput('')
    setLoading(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: question,
          code: content,
          language,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'AI request failed.')
      }

      setMessages((previous) => [
        ...previous,
        { role: 'assistant', content: data.answer },
      ])
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          content: `Sorry, something went wrong: ${error.message}`,
          error: true,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const suggestions = [
    'Explain this code',
    'Find bugs in my code',
    'Improve this code',
  ]

  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-l border-white/10 bg-[#101014] sm:w-[380px]">

      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400">
            <Sparkles size={17} />
          </div>

          <div>
            <h2 className="text-sm font-semibold text-white">
              SyncPad AI
            </h2>
            <p className="text-[10px] text-zinc-500">
              Your coding assistant
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="rounded-lg p-2 text-zinc-500 transition hover:bg-white/5 hover:text-white"
          title="Close AI assistant"
        >
          <X size={17} />
        </button>
      </div>

      {/* Context notice */}
      <div className="border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex items-center gap-2 text-[11px] text-zinc-400">
          <Code2 size={13} className="text-violet-400" />
          <span>
            Editor context: {language} · {content.length} characters
          </span>
        </div>
        <p className="mt-1 text-[10px] text-zinc-600">
          Your current editor content is sent with each message.
        </p>
      </div>

      {/* Messages */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">

        {messages.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-400">
              <Bot size={28} />
            </div>

            <h3 className="text-base font-semibold text-white">
              How can I help?
            </h3>

            <p className="mt-2 max-w-[260px] text-xs leading-5 text-zinc-500">
              Ask questions, understand code, debug errors, or improve your implementation.
            </p>

            <div className="mt-6 flex w-full flex-col gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => sendMessage(suggestion)}
                  disabled={loading}
                  className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5 text-left text-xs text-zinc-300 transition hover:border-violet-500/30 hover:bg-violet-500/[0.06]"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={index}
              className={`flex gap-2.5 ${
                message.role === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                message.role === 'user'
                  ? 'bg-violet-500/15 text-violet-300'
                  : 'bg-white/10 text-zinc-300'
              }`}>
                {message.role === 'user'
                  ? <User size={14} />
                  : <Bot size={15} />}
              </div>

              <div className={`max-w-[85%] rounded-xl px-3 py-2.5 text-xs leading-5 ${
                message.role === 'user'
                  ? 'bg-violet-600/20 text-violet-100'
                  : message.error
                    ? 'border border-red-500/20 bg-red-500/[0.06] text-red-300'
                    : 'bg-white/[0.05] text-zinc-300'
              }`}>
                <div className="whitespace-pre-wrap break-words">
                  {message.content}
                </div>
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <LoaderCircle size={15} className="animate-spin text-violet-400" />
            SyncPad AI is thinking...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(event) => {
          event.preventDefault()
          sendMessage()
        }}
        className="shrink-0 border-t border-white/10 p-3"
      >
        <div className="flex items-end gap-2 rounded-xl border border-white/10 bg-[#18181b] p-2 focus-within:border-violet-500/50">
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                sendMessage()
              }
            }}
            placeholder="Ask SyncPad AI..."
            rows={2}
            className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-xs text-white outline-none placeholder:text-zinc-600"
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
            title="Send message"
          >
            <Send size={15} />
          </button>
        </div>

        <p className="mt-2 text-center text-[10px] text-zinc-600">
          Enter to send · Shift + Enter for a new line
        </p>
      </form>
    </aside>
  )
}
