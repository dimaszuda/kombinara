/**
 * Chatbot Panel — AI Q&A API (SSE streaming)
 *
 * POST /api/ai/chat
 * Body: {
 *   question: string,
 *   conversation_id: string (UUID),
 *   selectedText?: string,
 *   contextBefore?: string,
 *   contextAfter?: string,
 *   history?: Array<{ role: "user" | "assistant", content: string }>,
 *   activeSection?: string,
 *   completedSections?: string[],
 *   materiSlug?: string,
 *   pageText?: string,   // teks halaman yang sedang terlihat di layar siswa
 * }
 *
 * Response: text/event-stream
 *   Chunks: data: {"v":"<partial text>"}\n\n
 *   End:    data: [DONE]\n\n
 *
 * Features:
 * - Sliding window memory (maks HISTORY_LIMIT pesan dari client, divalidasi di sini)
 * - Exact-match cache (Redis) + Semantic cache (Upstash Vector + Redis), dikunci ke konteks lengkap
 * - Persist semua percakapan ke ai_messages (user + assistant)
 * - Rate limit 30 pesan / 10 menit per siswa; panjang semua teks dari client dibatasi
 */

import { NextResponse } from "next/server";
import { ChatPromptStream, type ChatPromptContext } from "@/lib/ai/client";
import {
  semanticCache,
  buildContextFingerprint,
} from "@/lib/ai/semantic-cache";
import { requireSiswa } from "@/lib/auth/siswa";
import { prisma } from "@/lib/prisma/client";
import { rateLimit } from "@/lib/redis/rate-limit";

interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

/** 10 pesan terakhir + 1 pesan soal yang di-pin oleh client (lihat Chatbot.tsx). */
const HISTORY_LIMIT = 11;
/** Batas panjang teks dari client supaya token (biaya OpenAI) tetap terkendali. */
const HISTORY_ITEM_MAX_CHARS = 3000;
const QUESTION_MAX_CHARS = 4000; // sama dengan maxLength textarea di Chatbot.tsx
const SELECTION_MAX_CHARS = 3000;
const SURROUNDING_MAX_CHARS = 1000;
const PAGE_TEXT_MAX_CHARS = 4000;

const FALLBACK_ANSWER = "Maaf, Kombi lagi ada kendala nih. Coba tanyakan lagi ya!";
/** Penolakan "di luar konteks" tidak di-cache: sering salah tolak, jangan sampai menyebar ke siswa lain. */
const REFUSAL_PATTERN = /(tidak|nggak|enggak|gak) tahu soal itu/i;

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

const optionalString = (v: unknown, maxChars: number) =>
  typeof v === "string" ? v.slice(0, maxChars) : undefined;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);

    if (!body || typeof body.question !== "string" || !body.question.trim()) {
      return NextResponse.json(
        { error: "Invalid request: question is required" },
        { status: 400 }
      );
    }

    const { question, conversation_id, history } = body;

    // conversation_id wajib untuk persist ke DB
    if (typeof conversation_id !== "string" || !conversation_id.trim()) {
      return NextResponse.json(
        { error: "Invalid request: conversation_id (UUID) is required" },
        { status: 400 }
      );
    }

    const trimmedQuestion = question.trim().slice(0, QUESTION_MAX_CHARS);
    const convId = conversation_id.trim();

    // ── 1. Autentikasi + batas pemakaian per siswa (biaya OpenAI) ──
    const auth = await requireSiswa();
    if ("error" in auth) return auth.error;
    const { studentId } = auth;

    const limited = await rateLimit(req, "chat", 30, 600, String(studentId));
    if (limited) return limited;

    // ── 2. Simpan pesan USER (ditunggu sebelum respons ditutup) ──
    const userSaved = persistMessage(studentId, convId, "user", trimmedQuestion);

    // ── 3. Validasi history: hanya role user/assistant (cegah "system" dari client) ──
    const parsedHistory: ChatHistoryItem[] = Array.isArray(history)
      ? history
          .filter((item: unknown): item is ChatHistoryItem => {
            const m = item as ChatHistoryItem;
            return (
              !!m &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string" &&
              !!m.content
            );
          })
          .slice(-HISTORY_LIMIT)
          .map((m) => ({ role: m.role, content: m.content.slice(0, HISTORY_ITEM_MAX_CHARS) }))
      : [];

    // Satu objek untuk prompt DAN kunci cache → apa pun yang masuk prompt otomatis ikut membedakan cache.
    const promptCtx: ChatPromptContext = {
      history: parsedHistory,
      selectedText: optionalString(body.selectedText, SELECTION_MAX_CHARS),
      contextBefore: optionalString(body.contextBefore, SURROUNDING_MAX_CHARS),
      contextAfter: optionalString(body.contextAfter, SURROUNDING_MAX_CHARS),
      activeSection: optionalString(body.activeSection, 100),
      completedSections: Array.isArray(body.completedSections)
        ? body.completedSections
            .filter((s: unknown): s is string => typeof s === "string")
            .slice(0, 100)
        : undefined,
      materiSlug: optionalString(body.materiSlug, 100),
      pageText: optionalString(body.pageText, PAGE_TEXT_MAX_CHARS),
    };

    // ── 4. Cache: hanya dipakai ulang kalau seluruh konteks prompt sama persis ──
    const lab = buildContextFingerprint(promptCtx);
    const cached =
      (await semanticCache.getExact(trimmedQuestion, lab)) ??
      (await semanticCache.get(trimmedQuestion, lab));

    if (cached) {
      await userSaved;
      await persistMessage(studentId, convId, "assistant", cached.answer);
      return streamCachedAnswer(cached.answer);
    }

    // ── 5. Cache MISS — stream jawaban AI ───────────────────────
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        // Klien bisa putus di tengah (tutup tab) — jangan sampai itu membatalkan penyimpanan jawaban.
        const send = (data: string) => {
          try {
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          } catch {
            // klien sudah putus
          }
        };

        let fullAnswer = "";
        let completed = false;

        try {
          for await (const chunk of ChatPromptStream(trimmedQuestion, promptCtx)) {
            fullAnswer += chunk;
            send(JSON.stringify({ v: chunk }));
          }
          completed = true;
        } catch (error) {
          console.error("[chat] Stream error:", error);
          if (!fullAnswer) send(JSON.stringify({ v: FALLBACK_ANSWER }));
        }

        send("[DONE]");

        // Simpan SEBELUM close: di serverless, kerja yang tersisa setelah respons selesai bisa terputus.
        await userSaved;
        await persistMessage(studentId, convId, "assistant", fullAnswer || FALLBACK_ANSWER);

        try {
          controller.close();
        } catch {
          // klien sudah putus
        }

        // Cache hanya jawaban utuh yang bukan penolakan. Kalau gagal tersimpan tidak apa-apa (cuma optimasi).
        if (completed && fullAnswer && !REFUSAL_PATTERN.test(fullAnswer)) {
          semanticCache.set(trimmedQuestion, lab, fullAnswer).catch((err) => {
            console.warn("[chat] Gagal menyimpan ke semantic cache:", err);
          });
        }
      },
    });

    return new Response(stream, { headers: SSE_HEADERS });
  } catch (error) {
    console.error("[chat] AI error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Stream jawaban CACHE sebagai SSE dengan format yang sama seperti
 * streaming AI biasa, supaya frontend tidak perlu berubah sama sekali.
 * Jawaban dipecah per 64 karakter biar efek ketik tetap terasa.
 */
function streamCachedAnswer(answer: string): Response {
  const encoder = new TextEncoder();
  const chunkSize = 64;

  const stream = new ReadableStream({
    start(controller) {
      for (let i = 0; i < answer.length; i += chunkSize) {
        const chunk = answer.slice(i, i + chunkSize);
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ v: chunk })}\n\n`)
        );
      }
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}

/**
 * Simpan satu pesan ke tabel ai_messages. Tidak pernah reject (error hanya dicatat),
 * tapi pemanggil harus menunggunya sebelum respons ditutup.
 */
function persistMessage(
  studentId: number,
  conversationId: string,
  role: "user" | "assistant",
  content: string
): Promise<void> {
  return prisma.aiMessage
    .create({
      data: {
        studentId,
        conversationId,
        role,
        content,
      },
    })
    .then(
      () => {},
      (err) => {
        console.warn("[chat] Gagal menyimpan pesan ke ai_messages:", err);
      }
    );
}
