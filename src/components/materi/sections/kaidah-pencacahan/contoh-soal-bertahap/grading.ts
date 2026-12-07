export type GradeResult = {
  results: Record<string, "correct" | "incorrect">;
  allCorrect: boolean;
};

/** Samakan penulisan yang setara: kapital, spasi, pemisah ribuan (6.760.000), awalan "kaidah"/"aturan". */
export function normalizeBlank(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/(\d)[.,\s](?=\d{3}\b)/g, "$1")
    .replace(/^(kaidah|aturan)\s+/, "")
    .replace(/\s+/g, " ");
}

export function gradeBlanks(
  expected: Record<string, string>,
  values: Record<string, string>
): GradeResult {
  const results: Record<string, "correct" | "incorrect"> = {};
  let allCorrect = true;

  for (const id of Object.keys(expected)) {
    const isCorrect = normalizeBlank(values[id] ?? "") === normalizeBlank(expected[id]);
    results[id] = isCorrect ? "correct" : "incorrect";
    if (!isCorrect) allCorrect = false;
  }

  return { results, allCorrect };
}
