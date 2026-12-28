/** Lit un flux texte ligne par ligne, y compris quand un caractère accentué est coupé entre deux paquets. */
export async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = done ? "" : (lines.pop() ?? "");
      for (const line of lines) if (line) yield line;
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
