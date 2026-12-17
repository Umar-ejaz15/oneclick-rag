import { Fragment, type ReactNode } from "react";

/**
 * Small, safe markdown renderer. Builds React elements (never raw HTML),
 * and turns [1] style citations into clickable badges.
 */
export function Markdown({
  text,
  onCite,
  activeCite,
  maxCite = 99,
}: {
  text: string;
  onCite?: (n: number) => void;
  activeCite?: number | null;
  maxCite?: number;
}) {
  const blocks = parseBlocks(text);
  const inline = (s: string, key: string) => renderInline(s, key, { onCite, activeCite, maxCite });
  return (
    <>
      {blocks.map((b, i) => {
        const k = `b${i}`;
        switch (b.type) {
          case "code":
            return (
              <pre key={k}>
                <code>{b.text}</code>
              </pre>
            );
          case "heading": {
            const H = (`h${Math.min(4, b.level + 1)}` as "h2" | "h3" | "h4");
            return <H key={k}>{inline(b.text, k)}</H>;
          }
          case "ul":
            return (
              <ul key={k}>
                {b.items.map((it, j) => (
                  <li key={j}>{inline(it, `${k}-${j}`)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={k}>
                {b.items.map((it, j) => (
                  <li key={j}>{inline(it, `${k}-${j}`)}</li>
                ))}
              </ol>
            );
          case "quote":
            return <blockquote key={k}>{inline(b.text, k)}</blockquote>;
          case "table":
            return (
              <table key={k}>
                <thead>
                  <tr>
                    {b.head.map((c, j) => (
                      <th key={j}>{inline(c, `${k}h${j}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((r, j) => (
                    <tr key={j}>
                      {r.map((c, m) => (
                        <td key={m}>{inline(c, `${k}r${j}c${m}`)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          default:
            return <p key={k}>{inline(b.text, k)}</p>;
        }
      })}
    </>
  );
}

type Block =
  | { type: "p"; text: string }
  | { type: "code"; text: string }
  | { type: "heading"; level: number; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "quote"; text: string }
  | { type: "table"; head: string[]; rows: string[][] };

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ type: "p", text: para.join("\n") });
    para = [];
  };
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^\s*```/);
    if (fence) {
      flush();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push({ type: "code", text: buf.join("\n") });
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flush();
      out.push({ type: "heading", level: h[1].length, text: h[2] });
      i++;
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      flush();
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/, ""));
      out.push({ type: "ul", items });
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      flush();
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ""));
      out.push({ type: "ol", items });
      continue;
    }
    if (/^>\s?/.test(line)) {
      flush();
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
      out.push({ type: "quote", text: buf.join(" ") });
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      flush();
      const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push({ type: "table", head, rows });
      continue;
    }
    if (!line.trim()) {
      flush();
      i++;
      continue;
    }
    para.push(line);
    i++;
  }
  flush();
  return out;
}

const INLINE_SRC = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(_[^_\s][^_]*_)|(\[[^\]]+\]\((https?:\/\/[^)\s]+)\))|(\[\d{1,2}(?:\s*,\s*\d{1,2})*\])|(https?:\/\/[^\s<)]+)/g;

function renderInline(
  text: string,
  key: string,
  opts: { onCite?: (n: number) => void; activeCite?: number | null; maxCite: number },
): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  // A fresh regex per call: renderInline recurses for bold and italic text
  const INLINE = new RegExp(INLINE_SRC.source, "g");
  while ((m = INLINE.exec(text))) {
    if (m.index > last) parts.push(withBreaks(text.slice(last, m.index), `${key}t${n}`));
    const k = `${key}i${n++}`;
    const tok = m[0];
    if (m[1]) parts.push(<code key={k}>{tok.slice(1, -1)}</code>);
    else if (m[2]) parts.push(<strong key={k}>{renderInline(tok.slice(2, -2), k, opts)}</strong>);
    else if (m[3] || m[4]) parts.push(<em key={k}>{renderInline(tok.slice(1, -1), k, opts)}</em>);
    else if (m[5]) {
      const label = tok.slice(1, tok.indexOf("]("));
      parts.push(
        <a key={k} href={m[6]} target="_blank" rel="noopener noreferrer">
          {label}
        </a>,
      );
    } else if (m[7]) {
      const nums = tok
        .slice(1, -1)
        .split(",")
        .map((x) => parseInt(x.trim(), 10))
        .filter((x) => x >= 1 && x <= opts.maxCite);
      if (!nums.length) parts.push(tok);
      nums.forEach((num, j) =>
        parts.push(
          <button
            type="button"
            key={`${k}-${j}`}
            className="ocr-cite"
            data-active={opts.activeCite === num}
            onClick={() => opts.onCite?.(num)}
            aria-label={`Show source ${num}`}
          >
            {num}
          </button>,
        ),
      );
    } else if (m[8]) {
      parts.push(
        <a key={k} href={tok} target="_blank" rel="noopener noreferrer">
          {tok}
        </a>,
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) parts.push(withBreaks(text.slice(last), `${key}t${n}`));
  return parts;
}

function withBreaks(s: string, key: string): ReactNode {
  if (!s.includes("\n")) return s;
  const bits = s.split("\n");
  return (
    <Fragment key={key}>
      {bits.map((b, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {b}
        </Fragment>
      ))}
    </Fragment>
  );
}

/**
 * Find the sentence in a source passage that best matches the answer,
 * so it can be shown with a marker highlight.
 */
export function splitHighlight(snippet: string, answer: string): { text: string; mark: boolean }[] {
  const words = new Set(tokens(answer));
  if (!words.size) return [{ text: snippet, mark: false }];
  const sentences = snippet.match(/[^.!?\n]+[.!?]*\s*|\n+/g) ?? [snippet];
  let best = -1;
  let bestScore = 0;
  sentences.forEach((s, i) => {
    const t = tokens(s);
    if (t.length < 3) return;
    const hits = t.filter((w) => words.has(w)).length;
    const score = hits / Math.sqrt(t.length);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  if (best < 0 || bestScore < 0.9) return [{ text: snippet, mark: false }];
  return sentences.map((s, i) => ({ text: s, mark: i === best }));
}

const STOP = new Set(
  "the a an and or of to in on for is are was were be been it this that with as at by from your you we our their they can will not but if so do does did has have had which what when where who how why about into than then them there these those also more most such only any each other may might should would could its".split(
    " ",
  ),
);

function tokens(s: string) {
  return (s.toLowerCase().match(/[a-z0-9\u00c0-\uffff]{3,}/g) ?? []).filter((w) => !STOP.has(w));
}
