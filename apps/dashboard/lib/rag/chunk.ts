/** Split text into overlapping chunks, preferring paragraph, then sentence, then word boundaries */
export function chunkText(text: string, size = 900, overlap = 140): string[] {
  const t = text.trim();
  if (!t) return [];
  if (t.length <= size) return [t];
  const pieces = splitRecursive(t, size, ["\n\n", "\n", ". ", "? ", "! ", "; ", ", ", " "]);
  const chunks: string[] = [];
  let cur = "";
  for (const p of pieces) {
    if (cur && cur.length + p.length > size) {
      chunks.push(cur.trim());
      const tail = cur.slice(Math.max(0, cur.length - overlap));
      const cut = tail.search(/\s/);
      cur = (cut >= 0 ? tail.slice(cut + 1) : tail) + p;
    } else cur += p;
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

function splitRecursive(text: string, size: number, seps: string[]): string[] {
  if (text.length <= size) return [text];
  const [sep, ...rest] = seps;
  if (sep === undefined) {
    const out: string[] = [];
    for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
    return out;
  }
  const parts = text.split(sep);
  if (parts.length === 1) return splitRecursive(text, size, rest);
  const out: string[] = [];
  parts.forEach((p, i) => {
    const piece = i < parts.length - 1 ? p + sep : p;
    if (piece.length > size) out.push(...splitRecursive(piece, size, rest));
    else out.push(piece);
  });
  return out;
}
