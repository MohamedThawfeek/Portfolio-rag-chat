import { useEffect, useRef, useState } from "react";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

const STORAGE_KEY = "thawfeek-portfolio-chat";

const WELCOME_MESSAGE = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I’m Thawfeek’s portfolio assistant. Ask me about his experience, skills, projects, or availability.",
};

const SUGGESTED_PROMPTS = [
  "Tell me about yourself",
  "What are your technical skills",
  "How many years of experience do you have",
  "How can I contact you",
];

function createMessage(role, content, extra = {}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    role,
    content,
    ...extra,
  };
}

function loadMessages() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) && saved.length ? saved : [WELCOME_MESSAGE];
  } catch {
    return [WELCOME_MESSAGE];
  }
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m3.6 3.3 17.1 8a.8.8 0 0 1 0 1.4l-17.1 8a.8.8 0 0 1-1.1-.9l1.4-6.2 9.4-1.6-9.4-1.6-1.4-6.2a.8.8 0 0 1 1.1-.9Z" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.8c.5 4.7 2.5 7 7.2 7.5-4.7.5-6.7 2.8-7.2 7.5-.5-4.7-2.5-7-7.2-7.5C9.5 9.8 11.5 7.5 12 2.8Z" />
      <path d="M19 16.5c.2 1.8 1 2.7 2.8 2.9-1.8.2-2.6 1.1-2.8 2.9-.2-1.8-1-2.7-2.8-2.9 1.8-.2 2.6-1.1 2.8-2.9Z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" />
    </svg>
  );
}

function App() {
  const [messages, setMessages] = useState(loadMessages);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [connection, setConnection] = useState("checking");
  const messagesRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));

    const frame = window.requestAnimationFrame(() => {
      const messageList = messagesRef.current;
      if (!messageList) return;

      messageList.scrollTo({
        top: messageList.scrollHeight,
        behavior: "smooth",
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [messages, isLoading]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);

    fetch(`${API_URL}/`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Backend unavailable");
        setConnection("online");
      })
      .catch(() => setConnection("offline"))
      .finally(() => window.clearTimeout(timeout));

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, []);

  async function sendMessage(messageText = input) {
    const text = messageText.trim();
    if (!text || isLoading) return;

    setMessages((current) => [...current, createMessage("user", text)]);
    setInput("");
    setIsLoading(true);

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 90000);

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`The server returned ${response.status}`);
      }

      const data = await response.json();
      if (typeof data.answer !== "string") {
        throw new Error("The server returned an invalid response");
      }

      setMessages((current) => [
        ...current,
        createMessage("assistant", data.answer),
      ]);
      setConnection("online");
    } catch (error) {
      const isTimeout = error.name === "AbortError";
      setMessages((current) => [
        ...current,
        createMessage(
          "assistant",
          isTimeout
            ? "The assistant took too long to respond. Please try again—the first request can be slower while the model starts."
            : "I couldn’t reach the portfolio assistant. Please check your connection and try again.",
          { isError: true },
        ),
      ]);
      setConnection("offline");
    } finally {
      window.clearTimeout(timeout);
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage();
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  function clearConversation() {
    setMessages([WELCOME_MESSAGE]);
    setInput("");
    inputRef.current?.focus();
  }

  const hasConversation = messages.some((message) => message.role === "user");

  return (
    <main className="app-shell">
      <section className="chat-card" aria-label="Portfolio chatbot">
        <aside className="profile-panel">
          <div className="brand-mark" aria-hidden="true">
            MT
          </div>

          <div className="profile-copy">
            <p className="eyebrow">Portfolio assistant</p>
            <h1>Meet Thawfeek.</h1>
            <p className="intro">
              Explore my work, experience, and technical journey through a
              custom-trained assistant.
            </p>
          </div>

          <div className="profile-footer">
            <div className={`status status--${connection}`}>
              <span className="status-dot" />
              {connection === "checking"
                ? "Connecting"
                : connection === "online"
                  ? "Assistant online"
                  : "Trying to reconnect"}
            </div>
            <p>Full-stack developer · AI learner</p>
          </div>
        </aside>

        <section className="conversation-panel">
          <header className="conversation-header">
            <div>
              <p className="mobile-eyebrow">Portfolio assistant</p>
              <h2>Ask about my work</h2>
              <p>Responses are generated by my custom portfolio model.</p>
            </div>

            <button
              className="clear-button"
              type="button"
              onClick={clearConversation}
              disabled={!hasConversation || isLoading}
              aria-label="Clear conversation"
              title="Clear conversation"
            >
              <TrashIcon />
              <span>Clear</span>
            </button>
          </header>


          <div className="messages" ref={messagesRef} aria-live="polite">
            {messages.map((message) => (
              <article
                className={`message message--${message.role}${message.isError ? " message--error" : ""}`}
                key={message.id}
              >
                {message.role === "assistant" && (
                  <div className="assistant-avatar" aria-hidden="true">
                    <SparkIcon />
                  </div>
                )}
                <div className="message-bubble">
                  <p>{message.content}</p>
                </div>
              </article>
            ))}

            {isLoading && (
              <article className="message message--assistant">
                <div className="assistant-avatar" aria-hidden="true">
                  <SparkIcon />
                </div>
                <div className="message-bubble typing-bubble">
                  <span />
                  <span />
                  <span />
                  <em>The model is thinking</em>
                </div>
              </article>
            )}
          </div>


          <div className="composer-area">
            {!hasConversation && (
              <div className="suggestions" aria-label="Suggested questions">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    type="button"
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    disabled={isLoading}
                  >
                    {prompt}
                    <span aria-hidden="true">↗</span>
                  </button>
                ))}
              </div>
            )}

            <form className="composer" onSubmit={handleSubmit}>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value.slice(0, 500))}
                onKeyDown={handleKeyDown}
                placeholder="Ask about skills, experience, or projects…"
                aria-label="Your message"
                rows="1"
                disabled={isLoading}
              />
              <button
                className="send-button"
                type="submit"
                disabled={!input.trim() || isLoading}
                aria-label="Send message"
              >
                <SendIcon />
              </button>
            </form>
            <p className="composer-hint">
              Press Enter to send · Shift + Enter for a new line
            </p>
          </div>
        </section>
      </section>
    </main>
  );
}

export default App;
