
const MODELS = {
  "gemini:gemini-3.8-flash": {
    provider: "gemini",
    model: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
  },

  "openrouter:recursive/flint-v1.1:free": {
    provider: "openrouter",
    model: "recursive/flint-v1.1:free",
    name: "Flint 1.1",
  },

  "openrouter:particle-ai/particle-1:free": {
    provider: "openrouter",
    model: "particle-ai/particle-1:free",
    name: "Particle-1",
  },

  "openrouter:nvidia/nemotron-3-ultra-550b-a55b:free": {
    provider: "openrouter",
    model: "nvidia/nemotron-3-ultra-550b-a55b:free",
    name: "Nemotron 3 Ultra",
  },

  "openrouter:google/gemma-4-26b-a4b-it:free": {
    provider: "openrouter",
    model: "google/gemma-4-26b-a4b-it:free",
    name: "Gemma 4 26B",
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  try {
    let body = req.body;

    if (typeof body === "string") {
      body = JSON.parse(body);
    }

    const {
      message,
      code = "",
      language = "text",
      modelId = "gemini:gemini-3.8-flash",
    } = body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Please enter a message.",
      });
    }

    if (
      typeof code !== "string" ||
      typeof language !== "string" ||
      message.length > 10000 ||
      code.length > 30000
    ) {
      return res.status(413).json({
        error: "Message or code is too large or invalid.",
      });
    }

    const selectedModel = MODELS[modelId];

    if (!selectedModel) {
      return res.status(400).json({
        error: "Invalid or unsupported AI model.",
      });
    }

    const prompt = `
You are SyncPad AI, an expert programming assistant.

Help with programming, debugging, code explanations,
code generation, refactoring and software engineering.

Be accurate and practical. Never claim to have executed
or tested code unless you actually have.

Programming language: ${language}

User's current editor content:
\`\`\`${language}
${code || "No code was provided."}
\`\`\`

User's question:
${message}
`;

    // Google Gemini — existing non-streaming implementation
    if (selectedModel.provider === "gemini") {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({
          error: "Gemini API key is not configured.",
        });
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel.model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: prompt }],
              },
            ],
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 4096,
            },
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error("Gemini API error:", data);

        return res.status(response.status).json({
          error:
            data.error?.message ||
            "Gemini could not process your request.",
        });
      }

      const answer = data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("");

      if (!answer) {
        return res.status(502).json({
          error: "Gemini returned an empty response.",
        });
      }

      return res.status(200).json({
        answer,
        model: selectedModel.name,
        provider: "Google Gemini",
      });
    }

    // OpenRouter — streaming implementation
    if (selectedModel.provider === "openrouter") {
      const apiKey = process.env.OPENROUTER_API_KEY;

      if (!apiKey) {
        return res.status(500).json({
          error: "OpenRouter API key is not configured.",
        });
      }

      const response = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            "X-Title": "SyncPad",
          },
          body: JSON.stringify({
            model: selectedModel.model,
            messages: [
              {
                role: "system",
                content:
                  "You are SyncPad AI, an expert programming assistant. Be accurate and practical. Never claim to have executed or tested code unless you actually have.",
              },
              {
                role: "user",
                content: prompt,
              },
            ],
            temperature: 0.3,
            max_tokens: 2048,
            stream: true,
          }),
        }
      );

      // Handle errors before starting the stream
      if (!response.ok) {
        const data = await response.json();

        console.error("OpenRouter API error:", data);

        return res.status(response.status).json({
          error:
            data.error?.message ||
            "OpenRouter could not process your request.",
        });
      }

      if (!response.body) {
        return res.status(502).json({
          error: "OpenRouter did not return a response stream.",
        });
      }

      // Send a normalized text stream to the frontend
      res.status(200);
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let buffer = "";
      let streamEnded = false;

      const sendText = (text) => {
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      };

      try {
        while (true) {
          const { value, done } = await reader.read();

          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data:")) continue;

            const payload = line.slice(5).trim();

            if (payload === "[DONE]") {
              streamEnded = true;
              break;
            }

            try {
              const chunk = JSON.parse(payload);
              const content = chunk.choices?.[0]?.delta?.content;

              if (typeof content === "string") {
                sendText(content);
              } else if (Array.isArray(content)) {
                for (const part of content) {
                  if (part.type === "text" && part.text) {
                    sendText(part.text);
                  }
                }
              }

              if (chunk.error) {
                throw new Error(
                  chunk.error.message || "Streaming failed."
                );
              }
            } catch (error) {
              if (error.message === "Streaming failed.") {
                throw error;
              }
              // Ignore incomplete or unrecognized SSE chunks.
            }
          }

          if (streamEnded) break;
        }

        if (!res.writableEnded) {
          res.write("data: [DONE]\n\n");
          res.end();
        }
      } catch (error) {
        console.error("OpenRouter streaming error:", error);

        if (!res.writableEnded) {
          res.write(
            `event: error\ndata: ${JSON.stringify({
              error: error.message || "Streaming failed.",
            })}\n\n`
          );
          res.end();
        }
      } finally {
        reader.releaseLock();
      }

      return;
    }

    return res.status(400).json({
      error: "Unsupported AI provider.",
    });
  } catch (error) {
    console.error("AI backend error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        error: error.message || "Something went wrong.",
      });
    }

    if (!res.writableEnded) {
      res.end();
    }
  }
}
