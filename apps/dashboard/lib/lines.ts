/**
 * The transit-map identity: every retrieval strategy is a "line" with its own
 * colour, letter and stroke pattern (so it never depends on colour alone).
 */
export type LineId = "smart" | "qa" | "full-context" | "tree" | "hybrid" | "vector" | "keyword" | "none";

export type Line = { id: LineId; name: string; letter: string; color: string; ink: string; dash: string; blurb: string };

export const LINES: Record<LineId, Line> = {
  smart: { id: "smart", name: "Smart router", letter: "S", color: "#FFC72C", ink: "#1D1D1B", dash: "", blurb: "Picks a line for every question" },
  qa: { id: "qa", name: "Saved answer", letter: "A", color: "#1D1D1B", ink: "#FFC72C", dash: "", blurb: "Your own written answer, used as is" },
  "full-context": { id: "full-context", name: "Full context", letter: "F", color: "#B84A0C", ink: "#FFFFFF", dash: "", blurb: "Reads every document whole" },
  tree: { id: "tree", name: "Tree reasoning", letter: "T", color: "#00843D", ink: "#FFFFFF", dash: "", blurb: "Navigates each document's contents page" },
  hybrid: { id: "hybrid", name: "Hybrid search", letter: "H", color: "#A3238E", ink: "#FFFFFF", dash: "14 7", blurb: "Vectors and keywords, fused" },
  vector: { id: "vector", name: "Vector search", letter: "V", color: "#8A5A2B", ink: "#FFFFFF", dash: "3 6", blurb: "Classic embedding similarity" },
  keyword: { id: "keyword", name: "Keyword search", letter: "K", color: "#6E7072", ink: "#FFFFFF", dash: "14 5 3 5", blurb: "Exact words only" },
  none: { id: "none", name: "No content", letter: "–", color: "#B7B8B3", ink: "#1D1D1B", dash: "2 5", blurb: "Nothing indexed yet" },
};

export const lineOf = (id?: string | null): Line => LINES[(id as LineId) ?? "none"] ?? LINES.none;
