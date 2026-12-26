// Word-wraps for canvas text. Thai has no spaces between words, so split with
// Intl.Segmenter; a word wider than the line is split by character.
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  const add = (piece: string) => {
    if (measure(line + piece) <= maxWidth) line += piece;
    else {
      if (line.trim()) lines.push(line.trim());
      line = piece;
    }
  };
  for (const { segment } of new Intl.Segmenter("th", { granularity: "word" }).segment(text)) {
    if (measure(segment) <= maxWidth) add(segment);
    else for (const { segment: char } of new Intl.Segmenter("th").segment(segment)) add(char);
  }
  if (line.trim()) lines.push(line.trim());
  if (lines.length <= maxLines) return lines;
  let last = lines[maxLines - 1];
  while (last && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
  return [...lines.slice(0, maxLines - 1), `${last}…`];
}
