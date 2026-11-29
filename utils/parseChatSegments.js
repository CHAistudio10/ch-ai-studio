export const OPEN_PROMPT_TAG = "<ch-prompt>";
export const CLOSE_PROMPT_TAG = "</ch-prompt>";

export const CH_PROMPT_CONTRACT = [
  "ATURAN KHUSUS OUTPUT PROMPT (WAJIB DIPATUHI):",
  "1. Jika pengguna meminta dibuatkan PROMPT siap pakai (Prompt Gemini, prompt gambar, prompt video AI, prompt karakter, storytelling, iklan/promosi, atau instruksi coding AI), bungkus HANYA teks prompt finalnya di dalam tag:",
  "<ch-prompt>",
  "[isi prompt siap pakai di sini]",
  "</ch-prompt>",
  "2. JANGAN membungkus jawaban biasa, penjelasan, saran, diskusi, analisis, tutorial, percakapan santai, maupun kode program (JS, HTML, CSS, Python, dll.) ke dalam tag <ch-prompt>.",
  "3. Jika jawaban panjang (ada penjelasan sebelum/sesudah prompt), taruh penjelasan di luar tag dan masukkan HANYA teks prompt ke dalam <ch-prompt>.",
  "4. Di dalam <ch-prompt>, jangan tulis judul seperti \"Berikut promptnya:\" atau tanda kutip pembuka/penutup—tulis murni teks prompt siap pakai."
].join("\n");

export function classifyResponseMetadata(rawText = "") {
  const ok = typeof rawText === "string" &&
    rawText.toLowerCase().includes(OPEN_PROMPT_TAG) &&
    rawText.toLowerCase().includes(CLOSE_PROMPT_TAG);
  return { responseType: ok ? "prompt" : "text" };
}

export function stripTrailingPartialTag(text) {
  const idx = text.lastIndexOf("<");
  if (idx === -1) return text;
  const tail = text.slice(idx).toLowerCase();
  return (OPEN_PROMPT_TAG.startsWith(tail) || CLOSE_PROMPT_TAG.startsWith(tail)) ? text.slice(0, idx) : text;
}

export function parseChatSegments(content = "", metadata = null, options = { isStreaming: false }) {
  if (!content || typeof content !== "string") return [{ type: "text", content: "" }];
  const isStreaming = Boolean(options && options.isStreaming);
  const lower = content.toLowerCase();
  const hasOpen = lower.includes(OPEN_PROMPT_TAG);
  if (!hasOpen && metadata && metadata.responseType === "prompt" && !isStreaming) {
    return [{ type: "prompt", content: content.trim(), isComplete: true }];
  }
  if (!hasOpen) return [{ type: "text", content: isStreaming ? stripTrailingPartialTag(content) : content }];

  const segments = [];
  let cursor = 0;
  while (cursor < content.length) {
    const startIdx = lower.indexOf(OPEN_PROMPT_TAG, cursor);
    if (startIdx === -1) {
      const rem = isStreaming ? stripTrailingPartialTag(content.slice(cursor)) : content.slice(cursor);
      if (rem.trim()) segments.push({ type: "text", content: rem });
      break;
    }
    if (startIdx > cursor) {
      const before = content.slice(cursor, startIdx);
      if (before.trim()) segments.push({ type: "text", content: before });
    }
    const pStart = startIdx + OPEN_PROMPT_TAG.length;
    const endIdx = lower.indexOf(CLOSE_PROMPT_TAG, pStart);
    if (endIdx === -1) {
      if (isStreaming) segments.push({ type: "prompt-pending", content: "" });
      else {
        const cut = stripTrailingPartialTag(content.slice(pStart)).trim();
        if (cut) segments.push({ type: "text", content: cut });
      }
      break;
    }
    const clean = content.slice(pStart, endIdx).trim();
    if (clean) segments.push({ type: "prompt", content: clean, isComplete: true });
    cursor = endIdx + CLOSE_PROMPT_TAG.length;
  }
  return segments.length ? segments : [{ type: "text", content: "" }];
}
