import { useEffect, useRef, useState } from "react";
import { SITE } from "../data.js";
import chatbotAvatar from "../assets/chatbot-avatar.jpg";

const QUICK_PROMPTS = [
  "Menu favorit di Pempek Adip apa?",
  "Berapa harga Paket Keluarga?",
  "Jam buka & alamat di mana?",
  "Cara pesan di website?",
];

const INITIAL_MESSAGE = {
  id: "welcome",
  role: "model",
  text: `Halo! Saya Adip dari ${SITE.name}. Mau tanya soal menu pempek, harga paket, ongkir, atau cara pesan? Langsung tulis di sini ya.`,
};

function stripAsterisks(text) {
  return String(text || "").replace(/\*/g, "");
}

async function streamFromSecureChatProxy({ history, message, onChunk }) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ history, message }),
  });

  const contentType = res.headers.get("content-type") || "";
  if (!res.ok || contentType.includes("application/json")) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `Server error (HTTP ${res.status})`);
    }
    if (data?.reply) {
      const clean = stripAsterisks(data.reply);
      onChunk(clean);
      return clean;
    }
    throw new Error("Belum ada balasan. Silakan coba lagi.");
  }

  if (!res.body) {
    throw new Error("Browser tidak mendukung streaming.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() || "";

    for (const evt of events) {
      const line = evt.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;

      try {
        const parsed = JSON.parse(payload);
        if (parsed.text) {
          fullText += stripAsterisks(parsed.text);
          onChunk(fullText);
        }
      } catch {
        // ignore malformed chunk
      }
    }
  }

  if (!fullText.trim()) {
    throw new Error("Asisten tidak memberikan jawaban. Coba lagi ya.");
  }

  return fullText;
}

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [isOpen]);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    setError("");
    setInput("");
    const userMsg = { id: `u-${Date.now()}`, role: "user", text };
    const botId = `m-${Date.now() + 1}`;
    const historySnapshot = messages
      .filter((m) => m.id !== "welcome")
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    let botAdded = false;

    try {
      await streamFromSecureChatProxy({
        history: historySnapshot,
        message: text,
        onChunk: (accumulatedText) => {
          if (!botAdded) {
            botAdded = true;
            setMessages((prev) => [
              ...prev,
              { id: botId, role: "model", text: accumulatedText },
            ]);
          } else {
            setMessages((prev) =>
              prev.map((m) => (m.id === botId ? { ...m, text: accumulatedText } : m))
            );
          }
        },
      });
    } catch (err) {
      setError(err?.message || "Gagal menghubungi layanan chat. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([INITIAL_MESSAGE]);
    setError("");
  };

  const lastMessage = messages[messages.length - 1];
  const showTypingDots = loading && lastMessage?.role === "user";

  return (
    <div className="fixed bottom-24 right-4 z-[60] flex flex-col items-end sm:right-5 lg:bottom-6 lg:right-6">
      {/* Jendela Chat */}
      <div
        aria-hidden={!isOpen}
        className={`mb-3.5 w-[calc(100vw-2.5rem)] max-w-[380px] origin-bottom-right overflow-hidden rounded-3xl border border-cuko/15 bg-cream/95 shadow-[0_24px_60px_-12px_rgba(43,20,8,0.45),0_0_0_1px_rgba(255,247,234,0.6)_inset] backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-4 scale-90 opacity-0"
        }`}
      >
        {/* Header Chat */}
        <div className="flex items-center justify-between bg-cuko px-4 py-3.5 text-cream">
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 shrink-0 rounded-full bg-white p-0.5 shadow-md ring-2 ring-amber/70">
              <img
                src={chatbotAvatar}
                alt="Asisten Pempek Adip"
                className="h-full w-full rounded-full object-cover"
              />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-cuko bg-emerald-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold leading-tight text-cream">
                Asisten Pempek Adip
              </h2>
              <p className="text-[11px] font-medium text-cream/70">
                Siap membantu
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleReset}
              title="Mulai ulang obrolan"
              className="flex h-8 w-8 items-center justify-center rounded-full text-cream/75 transition-colors hover:bg-cream/10 hover:text-cream"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup chat"
              className="flex h-8 w-8 items-center justify-center rounded-full text-cream/75 transition-colors hover:bg-cream/10 hover:text-cream"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Area Pesan */}
        <div
          ref={listRef}
          className="no-scrollbar flex h-[320px] flex-col gap-3 overflow-y-auto px-4 py-4"
        >
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isUser ? "justify-end" : "justify-start"}`}
              >
                {!isUser && (
                  <img
                    src={chatbotAvatar}
                    alt="Adip"
                    className="h-7 w-7 shrink-0 rounded-full border border-cuko/15 bg-white object-cover shadow-sm"
                  />
                )}
                <div
                  className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-sm ${
                    isUser
                      ? "rounded-br-sm bg-gofood text-white"
                      : "rounded-bl-sm border border-cuko/10 bg-white text-cuko"
                  }`}
                >
                  {stripAsterisks(msg.text)}
                </div>
              </div>
            );
          })}

          {/* Quick Prompts saat baru mulai */}
          {messages.length === 1 && !loading && (
            <div className="mt-1 flex flex-wrap gap-1.5 pl-9">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="rounded-full border border-cuko/15 bg-sand/70 px-3 py-1 text-xs font-semibold text-cuko transition-colors hover:border-gofood hover:bg-gofood hover:text-white"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Indikator Loading sebelum chunk pertama tiba */}
          {showTypingDots && (
            <div className="flex items-end gap-2">
              <img
                src={chatbotAvatar}
                alt="Adip"
                className="h-7 w-7 shrink-0 rounded-full border border-cuko/15 bg-white object-cover shadow-sm"
              />
              <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-cuko/10 bg-white px-4 py-3 shadow-sm">
                <span className="h-2 w-2 animate-bounce rounded-full bg-gofood [animation-delay:-0.3s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-amber [animation-delay:-0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-cuko" />
              </div>
            </div>
          )}

          {/* Pesan Error */}
          {error && (
            <div className="rounded-xl border border-gofood/30 bg-gofood/10 px-3 py-2 text-xs font-medium text-gofood-dark">
              {error}
            </div>
          )}
        </div>

        {/* Input Chat */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-2 border-t border-cuko/10 bg-white/80 p-3"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tanya menu, harga, atau cara pesan..."
            disabled={loading}
            className="flex-1 rounded-full border border-cuko/15 bg-cream/60 px-4 py-2.5 text-sm text-cuko placeholder:text-cuko/45 outline-none transition-colors focus:border-gofood focus:bg-white"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Kirim pesan"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gofood text-white shadow-md shadow-gofood/30 transition-all hover:scale-105 hover:bg-gofood-dark disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:scale-100"
          >
            <svg className="h-4 w-4 translate-x-0.5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z" />
            </svg>
          </button>
        </form>
      </div>

      {/* Tombol Floating Avatar Chatbot di Kanan Bawah */}
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-label={isOpen ? "Tutup asisten Pempek Adip" : "Buka asisten Pempek Adip"}
        className="group relative flex h-16 w-16 items-center justify-center rounded-full bg-white p-1 shadow-[0_12px_32px_rgba(43,20,8,0.35),0_4px_14px_rgba(238,39,55,0.28)] ring-2 ring-white transition-all duration-300 hover:-translate-y-1 hover:scale-105 hover:shadow-[0_18px_38px_rgba(43,20,8,0.42),0_6px_18px_rgba(238,39,55,0.35)] active:scale-95"
      >
        <img
          src={chatbotAvatar}
          alt="Chatbot Pempek Adip"
          className="h-full w-full rounded-full object-cover"
        />

        {/* Titik status online */}
        <span className="absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500" />
        </span>

        {/* Tooltip melayang saat hover */}
        {!isOpen && (
          <span className="pointer-events-none absolute right-[4.6rem] whitespace-nowrap rounded-full bg-cuko/90 px-3.5 py-1.5 text-xs font-semibold text-cream opacity-0 shadow-lg backdrop-blur-md transition-all duration-300 group-hover:-translate-x-1 group-hover:opacity-100">
            Tanya Adip
          </span>
        )}
      </button>
    </div>
  );
}
