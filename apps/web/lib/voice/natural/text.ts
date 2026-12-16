/** Sentences, merged up to ~200 characters so short ones don't each pay start-up cost. */
export function chunks(text: string): string[] {
  const sentences = text.replace(/\s+/g, " ").match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) ?? [text];
  const out: string[] = [];
  for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
    const prev = out.at(-1);
    if (prev && prev.length < 60 && prev.length + s.length < 200) out[out.length - 1] = `${prev} ${s}`;
    else out.push(s);
  }
  return out;
}
