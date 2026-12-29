/** Read a JSON body, giving up once it passes `maxBytes`. The content-length header is optional, so the bytes are counted. */
export async function readJson(request: Request, maxBytes: number): Promise<{ ok: true; value: unknown } | { ok: false; error: "too_large" | "invalid_json" }> {
  if (Number(request.headers.get("content-length") || 0) > maxBytes) return { ok: false, error: "too_large" };
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, error: "invalid_json" };
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return { ok: false, error: "too_large" };
      }
      text += decoder.decode(value, { stream: true });
    }
    return { ok: true, value: JSON.parse(text + decoder.decode()) };
  } catch {
    return { ok: false, error: "invalid_json" };
  }
}
