import { describe, expect, it } from "vitest";
import { burdens, favorNote, ledgerEntriesForHangout, weightFromBurden, weights } from "../src/ledger";
import { scoreCandidates } from "../src/score";

describe("ledger", () => {
  it("records deltas from the group average, minutes only", () => {
    const rows = ledgerEntriesForHangout("h1", { anay: 10, maya: 45, priya: 20 }, "2026-12-20T20:00:00Z");
    expect(rows.find((r) => r.memberId === "maya")).toMatchObject({ minutes: 45, groupAvgMinutes: 25, deltaMinutes: 20 });
    expect(rows.reduce((s, r) => s + r.deltaMinutes, 0)).toBeCloseTo(0, 5);
    expect(Object.keys(rows[0]!).sort()).toEqual(
      ["createdAt", "deltaMinutes", "groupAvgMinutes", "hangoutId", "memberId", "minutes"],
    );
  });

  it("weights: +0.5 per 30 extra minutes, capped at 2.0, never below 1", () => {
    expect(weightFromBurden(0)).toBe(1);
    expect(weightFromBurden(-40)).toBe(1);
    expect(weightFromBurden(30)).toBe(1.5);
    expect(weightFromBurden(34)).toBeCloseTo(1.567, 3);
    expect(weightFromBurden(500)).toBe(2);
  });

  it("decay shrinks older burdens before each new hangout", () => {
    const rows = [
      ...ledgerEntriesForHangout("h1", { a: 40, b: 0 }, "2026-12-01T00:00:00Z"), // a +20
      ...ledgerEntriesForHangout("h2", { a: 10, b: 10 }, "2026-12-08T00:00:00Z"), // +0
    ];
    expect(burdens(rows).a).toBe(20);
    expect(burdens(rows, { decay: 0.8 }).a).toBe(16);
  });

  it("money shot: the second hangout shifts toward whoever traveled most the first time", () => {
    const members = ["anay", "maya", "priya"];
    // Hangout 1 (confirmed): Maya took VTA for 45 min, the drivers 10 and 20.
    const h1 = ledgerEntriesForHangout("h1", { anay: 10, maya: 45, priya: 20 }, "2026-12-20T20:00:00Z");

    // Hangout 2 options. "drivers" wins on raw fairness; "vta" is kinder to Maya.
    //   drivers: 18 / 25 / 20 -> 25 + 0.5*7  = 28.5
    //   vta:     27 / 16 / 24 -> 27 + 0.5*11 = 32.5
    const matrix = {
      anay: { drivers: 18, vta: 27 },
      maya: { drivers: 25, vta: 16 },
      priya: { drivers: 20, vta: 24 },
    };
    const candidates = [{ id: "drivers" }, { id: "vta" }];

    const fresh = scoreCandidates({ participants: members.map((id) => ({ id })), candidates, matrix });
    expect(fresh.ranked[0]!.candidateId).toBe("drivers");

    const w = weights(h1, members);
    expect(w).toEqual({ anay: 1, maya: 1.333, priya: 1 }); // Maya carried +20 min
    const withLedger = scoreCandidates({ participants: members.map((id) => ({ id, weight: w[id] })), candidates, matrix });
    expect(withLedger.ranked[0]!.candidateId).toBe("vta");
    expect(withLedger.ranked[0]!.minutes.maya).toBe(16);

    expect(favorNote(h1, { anay: "Anay", maya: "Maya", priya: "Priya" })).toBe(
      "Maya has traveled 20 min more than average over the last hangout, so this pick favors them.",
    );
  });
});
