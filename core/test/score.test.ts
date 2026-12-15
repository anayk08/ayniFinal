import { describe, expect, it } from "vitest";
import { scoreCandidates } from "../src/score";

const people = [{ id: "anay" }, { id: "maya" }, { id: "priya" }];

describe("scoreCandidates", () => {
  it("prefers the spot with the shorter worst trip over the geographic middle", () => {
    // "mid" is the geographic midpoint: great for drivers, 48 min for Maya on VTA.
    const matrix = {
      anay: { mid: 10, fair: 22, far: 40 },
      maya: { mid: 48, fair: 25, far: 20 },
      priya: { mid: 12, fair: 20, far: 35 },
    };
    const r = scoreCandidates({
      participants: people,
      candidates: [{ id: "mid" }, { id: "fair" }, { id: "far" }],
      matrix,
    });
    expect(r.ranked.map((c) => c.candidateId)).toEqual(["fair", "far", "mid"]);
    const top = r.ranked[0]!;
    expect(top.weightedMax).toBe(25);
    expect(top.spread).toBe(5);
    expect(top.score).toBe(27.5); // 25 + 0.5*5
    expect(top.longest).toEqual({ participantId: "maya", minutes: 25 });
    expect(top.rank).toBe(1);
  });

  it("applies ledger weights so a burdened member's trip counts more", () => {
    const matrix = {
      anay: { a: 30, b: 20 },
      maya: { a: 20, b: 28 },
    };
    const input = { candidates: [{ id: "a" }, { id: "b" }], matrix };
    const neutral = scoreCandidates({ ...input, participants: [{ id: "anay" }, { id: "maya" }] });
    expect(neutral.ranked[0]!.candidateId).toBe("b"); // b: 28+4=32 vs a: 30+5=35
    const weighted = scoreCandidates({ ...input, participants: [{ id: "anay" }, { id: "maya", weight: 1.5 }] });
    expect(weighted.ranked[0]!.candidateId).toBe("a"); // a: max(30,30)=30+5 vs b: 42+4
  });

  it("breaks score ties by total minutes, then tiebreak, then id", () => {
    const matrix = { x: { a: 20, b: 20, c: 20 }, y: { a: 20, b: 20, c: 20 } };
    const r = scoreCandidates({
      participants: [{ id: "x" }, { id: "y" }],
      candidates: [{ id: "c" }, { id: "b", tiebreak: 4.8 }, { id: "a", tiebreak: 4.8 }],
      matrix,
    });
    expect(r.ranked.map((c) => c.candidateId)).toEqual(["a", "b", "c"]);
  });

  it("filters by maxTravel, and relaxes with who-exceeds-by-how-much when nothing fits", () => {
    const matrix = { x: { a: 25, b: 50 }, y: { a: 40, b: 10 } };
    const base = { participants: [{ id: "x" }, { id: "y" }], candidates: [{ id: "a" }, { id: "b" }], matrix };
    const fits = scoreCandidates(base, { maxTravelMin: 45 });
    expect(fits.relaxed).toBe(false);
    expect(fits.ranked.map((c) => c.candidateId)).toEqual(["a"]);
    const none = scoreCandidates(base, { maxTravelMin: 30 });
    expect(none.relaxed).toBe(true);
    expect(none.ranked[0]!.candidateId).toBe("a");
    expect(none.ranked[0]!.overLimit).toEqual([{ participantId: "y", overByMin: 10 }]);
  });

  it("reports candidates someone can't reach instead of silently dropping the person", () => {
    const matrix = { x: { a: 10, b: 15 }, y: { a: null, b: 20 } };
    const r = scoreCandidates({ participants: [{ id: "x" }, { id: "y" }], candidates: [{ id: "a" }, { id: "b" }], matrix });
    expect(r.ranked.map((c) => c.candidateId)).toEqual(["b"]);
    expect(r.unreachable).toEqual([{ candidateId: "a", participantIds: ["y"] }]);
  });

  it("refuses to score with fewer than 2 participants", () => {
    expect(() => scoreCandidates({ participants: [{ id: "x" }], candidates: [], matrix: {} })).toThrow(/at least 2/);
  });
});
