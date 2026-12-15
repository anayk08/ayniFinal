/**
 * Fair-spot scoring (HANDOFF §6.3). Lower score is better.
 *
 *   weighted_max_j = max_i ( w_i · t_ij )
 *   spread_j       = max_i t_ij − min_i t_ij
 *   score_j        = weighted_max_j + λ · spread_j
 *
 * Tie-breakers: lower total minutes, then higher `tiebreak` (e.g. place rating), then candidate id
 * (so results are fully deterministic).
 */

export type ParticipantId = string;
export type CandidateId = string;

/** Travel minutes from each participant to each candidate. `null`/missing = no route found. */
export type TravelMatrix = Record<ParticipantId, Record<CandidateId, number | null | undefined>>;

export interface ScoreInput {
  participants: { id: ParticipantId; weight?: number }[];
  candidates: { id: CandidateId; tiebreak?: number }[];
  matrix: TravelMatrix;
}

export interface ScoreOptions {
  /** Weight on the spread term. Default 0.5. */
  lambda?: number;
  /** Optional max travel minutes for everyone. */
  maxTravelMin?: number | null;
  /** How many results to return. Default 3. */
  topN?: number;
}

export interface ScoredCandidate {
  candidateId: CandidateId;
  rank: number;
  score: number;
  weightedMax: number;
  spread: number;
  totalMin: number;
  minutes: Record<ParticipantId, number>;
  longest: { participantId: ParticipantId; minutes: number };
  shortest: { participantId: ParticipantId; minutes: number };
  /** Participants over `maxTravelMin` (only non-empty when constraints were relaxed). */
  overLimit: { participantId: ParticipantId; overByMin: number }[];
}

export interface ScoreResult {
  ranked: ScoredCandidate[];
  /** True when no candidate met maxTravel for everyone, so least-bad options are shown. */
  relaxed: boolean;
  /** Candidates dropped because at least one participant has no route there. */
  unreachable: { candidateId: CandidateId; participantIds: ParticipantId[] }[];
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function scoreCandidates(input: ScoreInput, opts: ScoreOptions = {}): ScoreResult {
  const lambda = opts.lambda ?? 0.5;
  const topN = opts.topN ?? 3;
  const maxTravel = opts.maxTravelMin ?? null;
  const { participants, candidates, matrix } = input;

  if (participants.length < 2) {
    throw new Error("Need at least 2 participants to find a fair spot.");
  }

  const unreachable: ScoreResult["unreachable"] = [];
  const scored: (ScoredCandidate & { tiebreak: number })[] = [];

  for (const c of candidates) {
    const minutes: Record<ParticipantId, number> = {};
    const missing: ParticipantId[] = [];
    for (const p of participants) {
      const t = matrix[p.id]?.[c.id];
      if (t == null || !Number.isFinite(t) || t < 0) missing.push(p.id);
      else minutes[p.id] = t;
    }
    if (missing.length > 0) {
      unreachable.push({ candidateId: c.id, participantIds: missing });
      continue;
    }

    let weightedMax = -Infinity;
    let longest = { participantId: "", minutes: -Infinity };
    let shortest = { participantId: "", minutes: Infinity };
    let total = 0;
    for (const p of participants) {
      const t = minutes[p.id]!;
      const w = Math.max(1, p.weight ?? 1);
      weightedMax = Math.max(weightedMax, w * t);
      if (t > longest.minutes) longest = { participantId: p.id, minutes: t };
      if (t < shortest.minutes) shortest = { participantId: p.id, minutes: t };
      total += t;
    }
    const spread = longest.minutes - shortest.minutes;
    const overLimit =
      maxTravel == null
        ? []
        : participants
            .filter((p) => minutes[p.id]! > maxTravel)
            .map((p) => ({ participantId: p.id, overByMin: round1(minutes[p.id]! - maxTravel) }));

    scored.push({
      candidateId: c.id,
      rank: 0,
      score: round1(weightedMax + lambda * spread),
      weightedMax: round1(weightedMax),
      spread: round1(spread),
      totalMin: round1(total),
      minutes,
      longest,
      shortest,
      overLimit,
      tiebreak: c.tiebreak ?? 0,
    });
  }

  const within = scored.filter((s) => s.overLimit.length === 0);
  const relaxed = maxTravel != null && within.length === 0 && scored.length > 0;
  const pool = maxTravel == null || relaxed ? scored : within;

  pool.sort(
    (a, b) =>
      a.score - b.score ||
      a.totalMin - b.totalMin ||
      b.tiebreak - a.tiebreak ||
      (a.candidateId < b.candidateId ? -1 : a.candidateId > b.candidateId ? 1 : 0),
  );

  const ranked = pool.slice(0, topN).map(({ tiebreak: _t, ...s }, i) => ({ ...s, rank: i + 1 }));
  return { ranked, relaxed, unreachable };
}
