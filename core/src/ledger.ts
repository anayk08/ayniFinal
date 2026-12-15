/**
 * Fairness ledger (HANDOFF §6.4). Stores minutes only, never locations.
 *
 * After each confirmed hangout with members P:
 *   avg       = mean_{i∈P} t_i
 *   burden_i += t_i − avg            (positive = traveled more than average)
 * Weight for the next hangout:
 *   w_i = min(cap, 1 + α · max(0, burden_i) / B)     α = 0.5, B = 30 min, cap = 2.0
 * Optional decay: before adding each new hangout, every burden *= decay.
 */

export type MemberId = string;

export interface LedgerEntry {
  memberId: MemberId;
  hangoutId: string;
  minutes: number;
  groupAvgMinutes: number;
  deltaMinutes: number;
  /** ISO timestamp; used to order hangouts. */
  createdAt: string;
}

export interface WeightOptions {
  alpha?: number;
  baseMinutes?: number;
  cap?: number;
}

export interface BurdenOptions {
  /** Multiplier applied to all burdens before each hangout is added. 1 = no decay (default). */
  decay?: number;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** Build ledger rows for one confirmed hangout from each member's final travel minutes. */
export function ledgerEntriesForHangout(
  hangoutId: string,
  finalMinutes: Record<MemberId, number>,
  createdAt: string = new Date().toISOString(),
): LedgerEntry[] {
  const ids = Object.keys(finalMinutes);
  if (ids.length === 0) return [];
  const avg = ids.reduce((s, id) => s + finalMinutes[id]!, 0) / ids.length;
  return ids.map((memberId) => ({
    memberId,
    hangoutId,
    minutes: finalMinutes[memberId]!,
    groupAvgMinutes: round1(avg),
    deltaMinutes: round1(finalMinutes[memberId]! - avg),
    createdAt,
  }));
}

/** Current burden per member, replaying hangouts in chronological order. */
export function burdens(entries: LedgerEntry[], opts: BurdenOptions = {}): Record<MemberId, number> {
  const decay = opts.decay ?? 1;
  const byHangout = new Map<string, { at: string; rows: LedgerEntry[] }>();
  for (const e of entries) {
    const h = byHangout.get(e.hangoutId) ?? { at: e.createdAt, rows: [] };
    if (e.createdAt < h.at) h.at = e.createdAt;
    h.rows.push(e);
    byHangout.set(e.hangoutId, h);
  }
  const ordered = [...byHangout.entries()].sort(
    ([idA, a], [idB, b]) => (a.at < b.at ? -1 : a.at > b.at ? 1 : idA < idB ? -1 : 1),
  );

  const b: Record<MemberId, number> = {};
  for (const [, h] of ordered) {
    if (decay !== 1) for (const id of Object.keys(b)) b[id] = b[id]! * decay;
    for (const e of h.rows) b[e.memberId] = (b[e.memberId] ?? 0) + e.deltaMinutes;
  }
  for (const id of Object.keys(b)) b[id] = round1(b[id]!);
  return b;
}

export function weightFromBurden(burden: number, opts: WeightOptions = {}): number {
  const alpha = opts.alpha ?? 0.5;
  const base = opts.baseMinutes ?? 30;
  const cap = opts.cap ?? 2.0;
  const w = 1 + (alpha * Math.max(0, burden)) / base;
  return Math.round(Math.min(cap, w) * 1000) / 1000;
}

export function weights(
  entries: LedgerEntry[],
  memberIds: MemberId[],
  opts: WeightOptions & BurdenOptions = {},
): Record<MemberId, number> {
  const b = burdens(entries, opts);
  return Object.fromEntries(memberIds.map((id) => [id, weightFromBurden(b[id] ?? 0, opts)]));
}

/**
 * Plain-English note on who the next pick favors, e.g.
 * "Maya has traveled 34 min more than average over the last 4 hangouts, so this pick favors her."
 * Returns null when nobody carries a positive burden.
 */
export function favorNote(
  entries: LedgerEntry[],
  names: Record<MemberId, string>,
  opts: BurdenOptions = {},
): string | null {
  const b = burdens(entries, opts);
  const top = Object.entries(b)
    .filter(([id, v]) => v > 0 && id in names)
    .sort((x, y) => y[1] - x[1])[0];
  if (!top) return null;
  const [id, minutes] = top;
  const count = new Set(entries.filter((e) => e.memberId === id).map((e) => e.hangoutId)).size;
  const hangouts = count === 1 ? "the last hangout" : `the last ${count} hangouts`;
  return `${names[id]} has traveled ${Math.round(minutes)} min more than average over ${hangouts}, so this pick favors them.`;
}
