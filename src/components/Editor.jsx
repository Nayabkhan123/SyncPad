import Editor from '@monaco-editor/react'

export default function EditorPane({
  loading, activeLanguage, content, setContent, handleEditorMount,
  editorReadOnly, editorFontSize, editorLineHeight, editorWordWrap,
  isMobile, showLineNumbers
}) {
  return (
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
  )
}
