/** Mono 16-bit PCM WAV (what Piper returns) to float samples and their rate. */
export function decodeWav(buf: ArrayBuffer): { samples: Float32Array; rate: number } {
  const v = new DataView(buf);
  let pos = 12;
  let rate = 22050;
  let channels = 1;
  while (pos + 8 <= v.byteLength) {
    const id = String.fromCharCode(v.getUint8(pos), v.getUint8(pos + 1), v.getUint8(pos + 2), v.getUint8(pos + 3));
    const size = v.getUint32(pos + 4, true);
    if (id === "fmt ") {
      channels = v.getUint16(pos + 10, true);
      rate = v.getUint32(pos + 12, true);
    } else if (id === "data") {
      const n = Math.floor(Math.min(size, v.byteLength - pos - 8) / 2 / channels);
      const samples = new Float32Array(n);
      for (let i = 0; i < n; i++) samples[i] = v.getInt16(pos + 8 + i * 2 * channels, true) / 32768;
      return { samples, rate };
    }
    pos += 8 + size + (size % 2);
  }
  return { samples: new Float32Array(0), rate };
}
