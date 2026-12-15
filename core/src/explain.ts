/**
 * Guardrails for the one-sentence AI explanation (HANDOFF §5.5).
 * The LLM only receives numbers we computed; any number it writes must be one of ours,
 * otherwise we fall back to a deterministic template.
 */

export interface ExplainFacts {
  placeName: string;
  /** name -> minutes */
  minutes: Record<string, number>;
  longestMin: number;
  gapMin: number;
  /** Worst trip at the naive geographic midpoint, if computed. */
  midpointWorstMin?: number | null;
  midpointWorstName?: string | null;
}

/** Every number the model is allowed to mention. */
export function allowedNumbers(f: ExplainFacts): Set<number> {
  const s = new Set<number>();
  const add = (x: number | null | undefined) => {
    if (x == null) return;
    s.add(Math.round(x));
  };
  Object.values(f.minutes).forEach(add);
  add(f.longestMin);
  add(f.gapMin);
  add(f.midpointWorstMin);
  if (f.midpointWorstMin != null) add(f.midpointWorstMin - f.longestMin);
  return s;
}

export function numbersIn(text: string): number[] {
  return (text.match(/\d+(?:\.\d+)?/g) ?? []).map((n) => Math.round(Number(n)));
}

/** True if the text is a single short sentence whose numbers all come from our facts. */
export function isValidExplanation(text: string, f: ExplainFacts): boolean {
  const t = text.trim();
  if (t.length === 0 || t.length > 240) return false;
  const allowed = allowedNumbers(f);
  return numbersIn(t).every((n) => allowed.has(n));
}

export function templateExplanation(f: ExplainFacts): string {
  const base = `At ${f.placeName}, nobody travels more than ${Math.round(f.longestMin)} min and the gap between the longest and shortest trip is ${Math.round(f.gapMin)} min`;
  if (f.midpointWorstMin != null && f.midpointWorstName && f.midpointWorstMin > f.longestMin) {
    return `${base}, versus ${Math.round(f.midpointWorstMin)} min for ${f.midpointWorstName} at the geographic midpoint.`;
  }
  return `${base}.`;
}

/** Use the model's sentence if it passes validation, else the template. */
export function chooseExplanation(modelText: string | null | undefined, f: ExplainFacts): { text: string; source: "ai" | "template" } {
  if (modelText && isValidExplanation(modelText, f)) return { text: modelText.trim(), source: "ai" };
  return { text: templateExplanation(f), source: "template" };
}
