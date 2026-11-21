import OpenAI from 'npm:openai';
import { uploadPublicAsset } from './r2Storage.ts';

// One page of speech for the Read-Along reader, from whichever service can
// actually voice the language. Shared by the reader's on-demand narration
// (generateReadAlongNarration) and the per-book narration backfill
// (backfillBookNarration), so a page recorded by either path lands in exactly
// the same place: an mp3 on R2, stored on the BookPage itself.

// The languages the app's own speech service can voice. It has no Telugu voice
// (it answers `Unsupported language 'te'`), and Telugu is exactly the language
// the library needs, so any language outside this list is voiced by the speech
// model behind the AI gateway instead.
export const CORE_SPEECH_LANGUAGES = new Set([
  'ar', 'bg', 'cs', 'da', 'de', 'el', 'en', 'es', 'fi', 'fil', 'fr', 'hi', 'hr',
  'id', 'it', 'ja', 'ko', 'ms', 'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sv', 'ta',
  'tr', 'uk', 'zh',
]);

// The five narration voices the reader offers, each carried by a different voice
// of the speech model, so choosing River or Storm really changes how a page
// sounds in a language the app's own speech service cannot voice (Telugu).
export const GATEWAY_VOICES = {
  river: 'sage',
  honey: 'nova',
  sunny: 'shimmer',
  storm: 'onyx',
  spark: 'coral',
};
// The voice every page is recorded in when it is stored on the book itself.
export const DEFAULT_VOICE = 'honey';
const GATEWAY_VOICE = 'nova';
const GATEWAY_STYLE = {
  te: 'Read warmly and unhurried in clear Telugu, the way a parent reads a chapter aloud to a child.',
  hi: 'Read warmly and unhurried in clear Hindi, the way a parent reads a chapter aloud to a child.',
  ta: 'Read warmly and unhurried in clear Tamil, the way a parent reads a chapter aloud to a child.',
};

// 128 kbit/s mp3: 16 bytes per millisecond, used only when the service returns
// no duration of its own.
const durationFromBytes = (bytes) => Math.round((bytes || 0) / 16);

// Derive plain narration text from a BookPage's rich (HTML) pageText.
export function stripHtml(html) {
  if (!html) return '';
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

// Split text into sentences (mirrors the client-side splitSentences).
export function splitSentences(text) {
  if (!text) return [];
  const parts = text.match(/[^.!?…]+[.!?…]+(?:["'”’)\s]+|$)|[^.!?…]+$/g) || [];
  return parts.map((s) => s.trim()).filter(Boolean);
}

// Estimate sentence + word timings from text length, distributed by
// character count. GenerateSpeech does not return real timestamps.
export function estimateTimings(text, durationMs) {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return { sentenceTimings: [], wordTimings: [] };
  const durationSec = Math.max(0.1, durationMs / 1000);
  const totalChars = sentences.reduce((a, s) => a + Math.max(1, s.length), 0) || 1;
  const sentenceTimings = [];
  const wordTimings = [];
  let acc = 0;
  for (const sentence of sentences) {
    const start = (acc / totalChars) * durationSec;
    acc += Math.max(1, sentence.length);
    const end = (acc / totalChars) * durationSec;
    sentenceTimings.push({ text: sentence, start, end });
    const words = sentence.split(/\s+/).filter(Boolean);
    const sentChars = words.reduce((a, w) => a + Math.max(1, w.length), 0) || 1;
    let wAcc = 0;
    for (const word of words) {
      const wStart = start + (wAcc / sentChars) * (end - start);
      wAcc += Math.max(1, word.length);
      const wEnd = start + (wAcc / sentChars) * (end - start);
      wordTimings.push({ word, start: wStart, end: wEnd });
    }
  }
  return { sentenceTimings, wordTimings };
}

// Convert second-based word timings to the ms-based {word, startMs, endMs}
// shape stored in the ReadAlongTiming entity.
export function toMsTimings(wordTimings) {
  return (wordTimings || []).map((w) => ({
    word: String(w.word || ''),
    startMs: Math.round((Number(w.start) || 0) * 1000),
    endMs: Math.round((Number(w.end) || 0) * 1000),
  }));
}

export async function synthesize(base44, { text, voiceName, language, bookId, pageNumber }) {
  if (CORE_SPEECH_LANGUAGES.has(language)) {
    const tts = await base44.asServiceRole.integrations.Core.GenerateSpeech({
      text,
      voice: voiceName,
      language_code: language,
    });
    return {
      url: tts.url,
      durationMs: Math.round((text.length / 15) * 1000),
      provider: 'generate_speech',
    };
  }
  const { baseURL, token, headers } = base44.asServiceRole.aiGateway.connection();
  const client = new OpenAI({ baseURL, apiKey: token, defaultHeaders: headers, maxRetries: 0 });
  const speech = await client.audio.speech.create({
    model: 'gpt_4o_mini_tts',
    input: text.slice(0, 4000),
    voice: GATEWAY_VOICES[voiceName] || GATEWAY_VOICE,
    language,
    instructions:
      GATEWAY_STYLE[language] || `Read warmly and unhurried in clear ${language}, the way a parent reads aloud to a child.`,
    response_format: 'mp3',
  });
  const bytes = new Uint8Array(await speech.arrayBuffer());
  if (!bytes.length) throw new Error(`no audio returned for language '${language}'`);
  // The same key the page backfill writes, so one page is never stored twice.
  const key = `narration/${bookId}/p${String(pageNumber ?? 0).padStart(4, '0')}-${language}-${voiceName}.mp3`;
  const url = await uploadPublicAsset(key, bytes, 'audio/mpeg');
  return { url, durationMs: durationFromBytes(bytes.length), provider: 'ai_gateway_tts' };
}