"use client";

import Image from "next/image";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { extractVisibleText, type SelectionContext } from "@/lib/ai/context";
import { RichText } from "@/components/shared/RichText";
import { markdownToHtml } from "@/lib/markdown";
import { useDialog } from "@/hooks/useDialog";

// ─── Portal Tooltip ───────────────────────────────────────────────────────────
function PortalTooltip({
  label,
  anchorRef,
}: {
  label: string;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (anchorRef.current) {
      const rect = anchorRef.current.getBoundingClientRect();
      setPos({
        top: rect.top + rect.height / 2,
        right: window.innerWidth - rect.left + 10,
      });
    }
  }, [anchorRef]);

  if (!mounted) return null;

  return createPortal(
    <div
      style={{
        position: "fixed",
        top: pos.top,
        right: pos.right,
        transform: "translateY(-50%)",
        backgroundColor: "rgba(30, 30, 30, 0.92)",
        color: "white",
        fontSize: 13,
        fontWeight: 500,
        padding: "5px 10px",
        borderRadius: 6,
        whiteSpace: "nowrap",
        pointerEvents: "none",
        zIndex: 9999,
        boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
      }}
    >
      {label}
    </div>,
    document.body
  );
}

// ─── Message type ─────────────────────────────────────────────────────────────
interface Message {
  id: string;
  type: "user" | "ai";
  text: string;
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface ChatbotProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  otherPanelOpen: boolean;
  selectionContext?: SelectionContext | null;
  onClearContext?: () => void;
  /** Area konten halaman — teks yang terlihat di layar ikut dikirim sebagai konteks */
  pageRootRef?: React.RefObject<HTMLElement | null>;
  /** Section yang sedang aktif (dari sequential unlocking) */
  activeSection?: string | null;
  /** Daftar section key yang sudah completed */
  completedSections?: string[];
  /** Slug materi/konsep yang sedang dipelajari */
  materiSlug?: string;
}

// ─── Message bubble ───────────────────────────────────────────────────────────
function MessageBubble({ msg }: { msg: Message }) {
  const renderedHtml = useMemo(() => {
    if (msg.type === "user") return null; // user messages render as plain text
    return markdownToHtml(msg.text);
  }, [msg.text, msg.type]);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 8,
        flexDirection: msg.type === "user" ? "row-reverse" : "row",
      }}
    >
      {msg.type === "ai" && (
        <Image
          src="/icons/AI icon.png"
          alt="AI"
          width={24}
          height={24}
          style={{ objectFit: "contain", flexShrink: 0, marginTop: 2 }}
        />
      )}
      <div
        style={{
          background: "#F3FFF1",
          borderRadius: 10,
          padding: "8px 12px",
          fontSize: 13,
          lineHeight: 1.55,
          color: "#2c2c2a",
          maxWidth: "80%",
          wordBreak: "break-word",
          overflowWrap: "break-word",
        }}
        className={msg.type === "ai" ? "chat-md" : undefined}
      >
        {msg.type === "ai" && renderedHtml ? (
          <RichText>{renderedHtml}</RichText>
        ) : (
          msg.text
        )}
      </div>
    </div>
  );
}

// ─── Quick prompt button config ───────────────────────────────────────────────
const QUICK_PROMPTS = [
  { label: "Rangkum poin penting materi ini" },
  { label: "Kasih contoh soal" },
];

// ─── Shared chat panel content (used by both mobile & desktop) ────────────────
function ChatMessages({
  messages,
  isLoading,
  onQuickPrompt,
}: {
  messages: Message[];
  isLoading: boolean;
  onQuickPrompt?: (text: string) => void;
}) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <div
      style={{
        flex: 1,
        overflowY: "auto",
        padding: "8px 12px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      {messages.length === 0 && (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "32px 28px",
            textAlign: "center",
            gap: 16,
          }}
        >
          {/* Icon circle */}
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4c0-1.1.9-2 2-2h8a2 2 0 0 1 2 2v5Z" />
              <path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" />
            </svg>
          </div>

          <div>
            <p
              style={{
                margin: "0 0 4px",
                fontSize: 15,
                fontWeight: 500,
                color: "#ffffff",
              }}
            >
              Tanyakan apapun tentang materi ini
            </p>
            <p
              style={{
                margin: 0,
                fontSize: 13,
                color: "rgba(255,255,255,0.75)",
                lineHeight: 1.5,
              }}
            >
              Aku bisa bantu jelaskan konsep, kasih contoh, atau rangkum poin penting.
            </p>
          </div>

          {/* Quick prompts */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              width: "100%",
              marginTop: 8,
            }}
          >
            {QUICK_PROMPTS.map(({ label }) => (
              <button
                key={label}
                type="button"
                onClick={() => onQuickPrompt?.(label)}
                style={{
                  background: "rgba(255,255,255,0.14)",
                  border: "0.5px solid rgba(255,255,255,0.3)",
                  borderRadius: 10,
                  padding: "10px 14px",
                  color: "#ffffff",
                  fontSize: 13,
                  textAlign: "left",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ flexShrink: 0 }}
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                  <path d="M12 17h.01" />
                </svg>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {messages.map((msg) => (
        <MessageBubble key={msg.id} msg={msg} />
      ))}

      {/* Typing indicator: hanya muncul sebelum chunk pertama stream tiba */}
      {isLoading && (messages.length === 0 || messages[messages.length - 1].type !== "ai") && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <Image
            src="/icons/AI icon.png"
            alt="AI"
            width={24}
            height={24}
            style={{ objectFit: "contain", flexShrink: 0, marginTop: 2 }}
          />
          <div
            style={{
              background: "#F3FFF1",
              borderRadius: 10,
              padding: "8px 16px",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span style={{ fontSize: 13, color: "#666" }}>Kombi sedang mengetik</span>
            <span style={{ display: "inline-flex", gap: 3 }}>
              <span className="animate-bounce" style={{ animationDelay: "0ms", width: 5, height: 5, borderRadius: "50%", background: "#346739", display: "inline-block" }} />
              <span className="animate-bounce" style={{ animationDelay: "150ms", width: 5, height: 5, borderRadius: "50%", background: "#346739", display: "inline-block" }} />
              <span className="animate-bounce" style={{ animationDelay: "300ms", width: 5, height: 5, borderRadius: "50%", background: "#346739", display: "inline-block" }} />
            </span>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}

/** Harus sama dengan QUESTION_MAX_CHARS di src/app/api/ai/chat/route.ts. */
const INPUT_MAX_CHARS = 1000;

function ChatInput({
  value,
  onChange,
  onSend,
  isLoading,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  isLoading: boolean;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      if (!isLoading) onSend();
    }
  };

  return (
    <div style={{ padding: "12px 14px 16px", flexShrink: 0 }}>
      {value.length >= INPUT_MAX_CHARS * 0.8 && (
        <div
          role="status"
          style={{
            fontSize: 12,
            textAlign: "right",
            margin: "0 8px 4px",
            color: "#ffffff",
            fontWeight: value.length >= INPUT_MAX_CHARS ? 700 : 400,
          }}
        >
          {value.length}/{INPUT_MAX_CHARS} karakter
          {value.length >= INPUT_MAX_CHARS && " — batas maksimal tercapai, persingkat pertanyaanmu"}
        </div>
      )}
      <div
        className="focus-within:ring-2 focus-within:ring-[#1A3D1C]"
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: 8,
          background: "rgba(0,0,0,0.15)",
          border: "0.5px solid rgba(255,255,255,0.3)",
          borderRadius: 24,
          padding: "6px 6px 6px 16px",
        }}
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ketik pertanyaan kamu..."
          className="placeholder:text-white/75"
          rows={1}
          maxLength={INPUT_MAX_CHARS}
          disabled={isLoading}
          style={{
            flex: 1,
            border: "none",
            background: "transparent",
            outline: "none",
            fontSize: 14,
            color: "#ffffff",
            resize: "none",
            overflowY: "hidden",
            lineHeight: 1.5,
            maxHeight: 120,
            overflowX: "hidden",
            wordBreak: "break-word",
            fontFamily: "inherit",
            padding: "6px 0",
            opacity: isLoading ? 0.5 : 1,
          }}
        />
        <button
          type="button"
          onClick={onSend}
          className="relative after:absolute after:-inset-1.5 after:content-['']"
          disabled={isLoading || !value.trim()}
          style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            background: isLoading || !value.trim() ? "rgba(255,255,255,0.5)" : "#ffffff",
            border: "none",
            cursor: isLoading || !value.trim() ? "default" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            transition: "background 0.2s",
          }}
          aria-label="Kirim pesan"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M7 12V2M7 2L3 6M7 2L11 6"
              stroke="#346739"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

// ─── Context indicator bar (muncul ketika chatbot dibuka dari seleksi) ────────
function ContextBar({
  ctx,
  onClear,
}: {
  ctx: SelectionContext;
  onClear: () => void;
}) {
  return (
    <div
      style={{
        margin: "0 12px 4px",
        padding: "8px 12px",
        background: "rgba(0,0,0,0.15)",
        borderRadius: 10,
        display: "flex",
        alignItems: "flex-start",
        gap: 8,
      }}
    >
      <span style={{ fontSize: 12, flex: 1, color: "rgba(255,255,255,0.9)", lineHeight: 1.4 }}>
        <strong>Konteks:</strong> &ldquo;{ctx.selectedText.length > 60 ? ctx.selectedText.slice(0, 60) + "…" : ctx.selectedText}&rdquo;
      </span>
      <button
        type="button"
        onClick={onClear}
        style={{
          background: "rgba(255,255,255,0.12)",
          border: "none",
          cursor: "pointer",
          padding: "3px 8px",
          borderRadius: 6,
          fontSize: 11,
          color: "white",
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        Hapus
      </button>
    </div>
  );
}

// ─── Panel header ─────────────────────────────────────────────────────────────
function PanelHeader({
  onClose,
  onNewChat,
}: {
  onClose: () => void;
  onNewChat?: () => void;
}) {
  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "16px 18px",
          flexShrink: 0,
        }}
      >
        {/* Avatar */}
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.18)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Image
            src="/icons/AI icon.png"
            alt="AI"
            width={20}
            height={20}
            style={{ objectFit: "contain" }}
          />
        </div>

        <div style={{ flex: 1 }}>
          <p
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 500,
              color: "#ffffff",
            }}
          >
            Tanyakan Kombi
          </p>
          <p
            style={{
              margin: 0,
              fontSize: 12,
              color: "rgba(255,255,255,0.75)",
            }}
          >
            Kombi siap bantu kamu
          </p>
        </div>

        {/* New Chat button — icon only */}
        {onNewChat && (
          <button
            type="button"
            onClick={onNewChat}
            aria-label="Percakapan baru"
            style={{
              background: "none",
              border: "none",
              padding: 0,
              width: 44,
              height: 44,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              lineHeight: 1,
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel"
          style={{
            background: "none",
            border: "none",
            padding: 0,
            width: 44,
            height: 44,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            lineHeight: 1,
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="rgba(255,255,255,0.8)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Divider */}
      <div
        style={{
          height: 1,
          background: "rgba(255,255,255,0.25)",
          flexShrink: 0,
        }}
      />
    </>
  );
}

// ─── Announcement Banner (info update AI) ─────────────────────────────────────
const ANNOUNCEMENT_STORAGE_KEY = "kombi-announcement-v1";

function AnnouncementBanner() {
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(ANNOUNCEMENT_STORAGE_KEY);
    if (stored !== "dismissed") setDismissed(false);
  }, []);

  const handleDismiss = () => {
    localStorage.setItem(ANNOUNCEMENT_STORAGE_KEY, "dismissed");
    setDismissed(true);
  };

  if (dismissed) return null;

  return (
    <div
      style={{
        margin: "0 12px 4px",
        background: "rgba(0,0,0,0.15)",
        border: "0.5px solid rgba(255,255,255,0.28)",
        borderRadius: 10,
        overflow: "hidden",
      }}
    >
      {/* Collapsed row */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px" }}>
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flex: 1,
            minWidth: 0,
            minHeight: 44,
            padding: 0,
            background: "none",
            border: "none",
            cursor: "pointer",
            textAlign: "left",
            font: "inherit",
          }}
        >
        {/* Info icon */}
        <span
          style={{
            width: 24,
            height: 24,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.22)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        </span>

        <span
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 12.5,
            fontWeight: 500,
            color: "#ffffff",
            lineHeight: 1.4,
          }}
        >
          Update kemampuan AI: sekarang lebih kontekstual
        </span>

        {/* Expand/collapse chevron */}
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            flexShrink: 0,
            transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.25s ease",
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
        </button>

        {/* Dismiss button */}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup pemberitahuan"
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: 0,
            width: 44,
            height: 44,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 14,
            color: "rgba(255,255,255,0.85)",
            flexShrink: 0,
            lineHeight: 1,
          }}
        >
          ✕
        </button>
      </div>

      {/* Expanded detail */}
      <div
        style={{
          maxHeight: expanded ? 400 : 0,
          overflow: expanded ? "auto" : "hidden",
          transition: "max-height 0.35s ease",
        }}
      >
        <div
          style={{
            padding: "0 12px 12px 46px",
            fontSize: 12,
            color: "rgba(255,255,255,0.85)",
            lineHeight: 1.6,
          }}
        >
          <p style={{ margin: "0 0 8px" }}>
            Kami melakukan optimalisasi percakapan AI berdasarkan masukan dari para siswa. Berikut rinciannya:
          </p>
          <ul style={{ margin: 0, paddingLeft: 16, display: "flex", flexDirection: "column", gap: 4 }}>
            <li>AI sekarang memahami <strong>posisi belajar kamu</strong> dan tahu persis di section mana kamu berada.</li>
            <li>Kalau kamu minta <strong>rangkuman</strong>, AI dapat merangkum materi yang telah kamu pelajari.</li>
            <li>Percakapan jadi lebih <strong>relevan dan personal</strong> karena AI tahu persis sejauh mana progress belajar kamu.</li>
          </ul>
          <p style={{ margin: "8px 0 0", color: "rgba(255,255,255,0.75)", fontSize: 11 }}>
            Cukup tanya seperti biasa. Kombi akan otomatis menyesuaikan jawabannya dengan materi yang sedang kamu pelajari
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Chatbot({
  isOpen,
  onOpen,
  onClose,
  otherPanelOpen,
  selectionContext,
  onClearContext,
  pageRootRef,
  activeSection,
  completedSections,
  materiSlug,
}: ChatbotProps) {
  const [hovered, setHovered] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const sidePanelRef = useRef<HTMLDivElement>(null);
  useDialog(isOpen, () => { setHovered(false); onClose(); }, sheetRef, sidePanelRef);

  // Ref untuk selalu akses messages terbaru di dalam sendToAI (hindari stale closure)
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  // Conversation ID — UUID untuk mengelompokkan sesi percakapan di DB.
  // Digenerate ulang saat New Chat, atau saat dibuka dari highlight dan belum ada riwayat.
  const conversationIdRef = useRef(crypto.randomUUID());

  // ── Ketika selectionContext tersedia (dibuka dari highlight) ─────────────
  useEffect(() => {
    if (!isOpen || !selectionContext) return;
    // Sudah ada riwayat: lanjutkan percakapan yang sama, cukup teks highlight-nya yang berganti.
    // Baca lewat ref: kalau messages jadi dependency, effect ini ikut jalan di setiap pesan baru.
    if (messagesRef.current.some((m) => !m.id.endsWith("-ai-init"))) return;
    // Belum ada riwayat: percakapan baru + pesan AI awal yang mengajak siswa bertanya
    conversationIdRef.current = crypto.randomUUID();
    setMessages([
      {
        id: `${Date.now()}-ai-init`,
        type: "ai",
        text: "Apa yang mau kamu tanyakan tentang ini?",
      },
    ]);
    setInput("");
  }, [isOpen, selectionContext]);

  // ── Reset percakapan (New Chat) ────────────────────────────────────────
  const handleNewChat = useCallback(() => {
    conversationIdRef.current = crypto.randomUUID();
    setMessages([]);
    setInput("");
    // Clear selection context if any
    if (onClearContext) onClearContext();
  }, [onClearContext]);

  // ── Ref guard: cegah sendToAI dipanggil dua kali ─────────────────────
  const sendingRef = useRef(false);

  // ── Kirim pesan ke API (streaming SSE) ──────────────────────────────────
  const sendToAI = useCallback(
    async (question: string) => {
      // Guard: cegah double invocation dari Enter key + button click
      if (sendingRef.current) return;
      sendingRef.current = true;

      setIsLoading(true);

      // Streaming message ID dibuat saat chunk pertama tiba
      let streamingMsgId: string | null = null;
      let rateLimited = false;

      try {
        const body: Record<string, unknown> = {
          question,
          conversation_id: conversationIdRef.current,
        };

        if (selectionContext) {
          body.selectedText = selectionContext.selectedText;
          body.contextBefore = selectionContext.contextBefore;
          body.contextAfter = selectionContext.contextAfter;
        }

        if (activeSection) {
          body.activeSection = activeSection;
        }
        if (completedSections && completedSections.length > 0) {
          body.completedSections = completedSections;
        }
        if (materiSlug) {
          body.materiSlug = materiSlug;
        }
        const pageText = pageRootRef?.current ? extractVisibleText(pageRootRef.current) : "";
        if (pageText) {
          body.pageText = pageText;
        }

        // Sliding window: 10 pesan terakhir + pesan user terpanjang sebelumnya. Yang terpanjang
        // biasanya soal yang ditempel siswa; tanpa ini Kombi lupa soalnya di percakapan panjang.
        const allMessages = messagesRef.current;
        const conversationMsgs = allMessages.filter((m) => !m.id.endsWith("-ai-init"));
        const recent = conversationMsgs.slice(-10);
        const olderUserMsgs = conversationMsgs.slice(0, -10).filter((m) => m.type === "user");
        if (olderUserMsgs.length > 0) {
          recent.unshift(olderUserMsgs.reduce((a, b) => (b.text.length > a.text.length ? b : a)));
        }
        if (recent.length > 0) {
          body.history = recent.map((m) => ({
            role: m.type === "user" ? "user" : "assistant",
            content: m.text,
          }));
        }

        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        if (!res.ok || !res.body) {
          rateLimited = res.status === 429;
          throw new Error(`API error: ${res.status}`);
        }

        // ── Baca SSE stream ────────────────────────────────────
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = "";
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Parse SSE lines — cari "data: {...}" lalu "\n\n"
          const lines = buffer.split("\n");
          // Simpan sisa buffer yang belum lengkap
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith("data: ")) continue;

            const payload = trimmed.slice(6); // setelah "data: "

            if (payload === "[DONE]") {
              // Stream selesai — tidak ada aksi khusus di sini,
              // loop akan selesai saat reader done.
              continue;
            }

            try {
              const parsed = JSON.parse(payload);
              if (typeof parsed?.v === "string") {
                accumulated += parsed.v;

                if (!streamingMsgId) {
                  // Chunk pertama: tambahkan pesan AI ke array
                  const msgId = `${Date.now()}-ai`;
                  streamingMsgId = msgId;
                  setMessages((prev) => [
                    ...prev,
                    { id: msgId, type: "ai", text: accumulated },
                  ]);
                } else {
                  // Chunk berikutnya: update teks secara inkremental
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === streamingMsgId ? { ...m, text: accumulated } : m
                    )
                  );
                }
              }
            } catch {
              // Skip malformed chunks
            }
          }
        }

        // ── Finalisasi: jika stream kosong, tampilkan fallback ──
        if (!accumulated) {
          setMessages((prev) => [
            ...prev,
            {
              id: `${Date.now()}-ai`,
              type: "ai",
              text: "Maaf, Kombi lagi ada kendala nih. Coba tanyakan lagi ya!",
            },
          ]);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-ai`,
            type: "ai",
            text: rateLimited
              ? "Kamu sudah banyak bertanya barusan. Tunggu beberapa menit, lalu tanya Kombi lagi ya!"
              : "Maaf, Kombi lagi ada kendala nih. Coba tanyakan lagi ya!",
          },
        ]);
      } finally {
        sendingRef.current = false;
        setIsLoading(false);
      }
    },
    [selectionContext, pageRootRef, activeSection, completedSections, materiSlug]
  );

  const handleSend = useCallback(() => {
    const text = input.trim();
    if (!text || isLoading) return;

    const userMsg: Message = {
      id: `${Date.now()}-user`,
      type: "user",
      text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    sendToAI(text);
  }, [input, isLoading, sendToAI]);

  const handleQuickPrompt = useCallback(
    (text: string) => {
      if (isLoading) return;

      const userMsg: Message = {
        id: `${Date.now()}-user`,
        type: "user",
        text,
      };
      setMessages((prev) => [...prev, userMsg]);
      sendToAI(text);
    },
    [isLoading, sendToAI]
  );

  // ── Shared sub-components ────────────────────────────────────────────────────
  const messagesSection = (
    <ChatMessages messages={messages} isLoading={isLoading} onQuickPrompt={handleQuickPrompt} />
  );

  const inputSection = (
    <ChatInput
      value={input}
      onChange={setInput}
      onSend={handleSend}
      isLoading={isLoading}
    />
  );

  const contextBar = selectionContext && onClearContext ? (
    <ContextBar ctx={selectionContext} onClear={onClearContext} />
  ) : null;

  const desktopHeader = (
    <PanelHeader
      onClose={() => { setHovered(false); onClose(); }}
      onNewChat={handleNewChat}
    />
  );

  return (
    <>
      {/* ══════════════════════════════════════════════════════════════
          DESKTOP — toggle button (right edge, vertically centred)
      ══════════════════════════════════════════════════════════════ */}
      {!isOpen && !otherPanelOpen && (
        <button
          ref={toggleRef}
          type="button"
          onClick={() => { setHovered(false); onOpen(); }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className="hidden md:flex"
          style={{
            position: "fixed",
            right: 14,
            top: "50%",
            transform: "translateY(-50%)",
            background: "#346739",
            border: "none",
            cursor: "pointer",
            padding: 0,
            width: 32,
            height: 32,
            borderRadius: "10px 0 0 10px",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            boxShadow: "-2px 2px 10px rgba(0,0,0,0.15)",
          }}
          aria-label="Buka chatbot AI"
        >
          <Image
            src="/icons/AI icon.png"
            alt="AI"
            width={20}
            height={20}
            style={{ objectFit: "contain", display: "block", width: 20, height: 20 }}
          />
        </button>
      )}

      {/* Portal tooltip */}
      {hovered && !isOpen && !otherPanelOpen && (
        <PortalTooltip label="Tanya AI" anchorRef={toggleRef} />
      )}

      {/* ══════════════════════════════════════════════════════════════
          MOBILE — toggle button (bottom-center, with label)
      ══════════════════════════════════════════════════════════════ */}
      {!isOpen && !otherPanelOpen && (
        <button
          type="button"
          onClick={() => { setHovered(false); onOpen(); }}
          className="flex md:hidden"
          style={{
            position: "fixed",
            bottom: 8,
            left: "50%",
            transform: "translateX(10%)",
            background: "#346739",
            border: "none",
            cursor: "pointer",
            padding: "12px 20px",
            height: 48,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            zIndex: 1000,
            boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
          }}
          aria-label="Buka chatbot AI"
        >
          <Image
            src="/icons/AI icon.png"
            alt="AI"
            width={22}
            height={22}
            style={{ objectFit: "contain", display: "block" }}
          />
          <span
            style={{
              color: "white",
              fontWeight: 700,
              fontSize: 14,
              letterSpacing: "0.01em",
              whiteSpace: "nowrap",
            }}
          >
            Tanya AI
          </span>
        </button>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MOBILE — backdrop + bottom-sheet panel
      ══════════════════════════════════════════════════════════════ */}
      {/* Backdrop */}
      <div
        className="block md:hidden"
        onClick={() => { setHovered(false); onClose(); }}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.45)",
          zIndex: 1001,
          opacity: isOpen ? 1 : 0,
          pointerEvents: isOpen ? "auto" : "none",
          transition: "opacity 0.3s ease",
        }}
        aria-hidden="true"
      />

      {/* Bottom-sheet panel */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label="Tanya AI"
        className="flex md:hidden"
        style={{
          position: "fixed",
          bottom: isOpen ? 0 : "-82vh",
          left: 0,
          right: 0,
          height: "82vh",
          background: "#346739",
          flexDirection: "column",
          zIndex: 1002,
          transition: "bottom 0.38s cubic-bezier(0.22, 1, 0.36, 1)",
          borderRadius: "20px 20px 0 0",
          overflow: "hidden",
          boxShadow: "0 -4px 32px rgba(0,0,0,0.22)",
        }}
        aria-hidden={!isOpen}
      >
        {/* ── Mobile header ── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "16px 18px",
            flexShrink: 0,
          }}
        >
          {/* Avatar */}
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Image
              src="/icons/AI icon.png"
              alt="AI"
              width={20}
              height={20}
              style={{ objectFit: "contain" }}
            />
          </div>

          <div style={{ flex: 1 }}>
            <p
              style={{
                margin: 0,
                fontSize: 15,
                fontWeight: 500,
                color: "#ffffff",
              }}
            >
              Tanyakan AI
            </p>
            <p
              style={{
                margin: 0,
                fontSize: 12,
                color: "rgba(255,255,255,0.75)",
              }}
            >
              Siap membantu materi kamu
            </p>
          </div>

          {/* New Chat button — icon only */}
          <button
            type="button"
            onClick={handleNewChat}
            aria-label="Percakapan baru"
            style={{
              background: "none",
              border: "none",
              padding: 0,
              width: 44,
              height: 44,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              lineHeight: 1,
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => { setHovered(false); onClose(); }}
            aria-label="Tutup panel"
            style={{
              background: "none",
              border: "none",
              padding: 0,
              width: 44,
              height: 44,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              lineHeight: 1,
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Divider */}
        <div
          style={{
            height: 1,
            background: "rgba(255,255,255,0.25)",
            flexShrink: 0,
          }}
        />

        {contextBar}
        <AnnouncementBanner />
        {messagesSection}
        {inputSection}
      </div>

      {/* ══════════════════════════════════════════════════════════════
          DESKTOP — right-side slide-in panel
      ══════════════════════════════════════════════════════════════ */}
      <div
        ref={sidePanelRef}
        role="complementary"
        aria-label="Tanya AI"
        className="hidden md:flex"
        style={{
          position: "fixed",
          top: 64,
          right: isOpen ? 0 : -340,
          width: 320,
          height: "calc(100vh - 64px)",
          background: "#346739",
          flexDirection: "column",
          zIndex: 1000,
          transition: "right 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
          boxShadow: isOpen ? "-4px 0 24px rgba(0,0,0,0.18)" : "none",
          borderRadius: "16px 0 0 16px",
          overflow: "hidden",
        }}
        aria-hidden={!isOpen}
      >
        {desktopHeader}
        {contextBar}
        <AnnouncementBanner />
        {messagesSection}
        {inputSection}
      </div>
    </>
  );
}