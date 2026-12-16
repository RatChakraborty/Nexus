/**
 * Sentences to synthesise one at a time. The first chunk stays short so speech starts quickly; later short
 * sentences are merged (up to ~160 characters) so each doesn't pay the per-call start-up cost.
 */
export function chunks(text: string): string[] {
  const sentences = text.replace(/\s+/g, " ").match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) ?? [text];
  const out: string[] = [];
  for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
    const prev = out.at(-1);
    const limit = out.length === 1 ? 40 : 160;
    if (prev && (out.length === 1 || prev.length < 40) && prev.length + s.length + 1 <= limit) out[out.length - 1] = `${prev} ${s}`;
    else out.push(s);
  }
  return out;
}
