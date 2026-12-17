/**
 * Some GPUs run the half-precision model but produce garbled text. The worker asks for this short, known
 * rewrite after loading on WebGPU; if the answer is garbled it uses the same model on the CPU instead.
 */
import type { ChatMessage } from "./protocol";

export const SELF_TEST_PROMPT: ChatMessage[] = [
  { role: "system", content: "Rewrite the given answer as one friendly, plain sentence. Use only information that is in the given answer." },
  { role: "user", content: "Visitor's question: What is at the harbour?\n\nAnswer to rewrite:\nThe harbour has an old lighthouse with a bright lamp." },
];

export function selfTestPasses(text: string): boolean {
  const t = text.toLowerCase().trim();
  if (t.length < 10) return false;
  const letters = (t.match(/[a-z]/g) ?? []).length;
  const words = t.split(/\s+/).filter(Boolean);
  const looping = words.length > 4 && new Set(words).size <= words.length / 3;
  return letters / t.length > 0.6 && /\b(lighthouse|harbou?r|lamp)\b/.test(t) && !looping;
}
