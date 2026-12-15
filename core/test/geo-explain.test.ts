import { describe, expect, it } from "vitest";
import { approximate, bestProbe, centroid, haversineKm, nearestToCentroid, probeGrid } from "../src/geo";
import { chooseExplanation, isValidExplanation, templateExplanation } from "../src/explain";

const SJSU = { lat: 37.3352, lng: -121.8811 };
const SANTA_CLARA = { lat: 37.3541, lng: -121.9552 };

describe("geo", () => {
  it("haversine distance SJSU -> Santa Clara is about 6.8 km", () => {
    expect(haversineKm(SJSU, SANTA_CLARA)).toBeGreaterThan(6.5);
    expect(haversineKm(SJSU, SANTA_CLARA)).toBeLessThan(7.2);
  });
  it("approximate rounds to ~1 km so exact starts never leak", () => {
    expect(approximate({ lat: 37.33519, lng: -121.88107 })).toEqual({ lat: 37.34, lng: -121.88 });
  });
  it("probe grid has 9 points, center first, spaced as asked", () => {
    const g = probeGrid(SJSU, 2);
    expect(g).toHaveLength(9);
    expect(g[0]).toEqual(SJSU);
    expect(Math.min(...g.slice(1).map((p) => haversineKm(SJSU, p)))).toBeCloseTo(2, 1);
  });
  it("bestProbe picks the lowest worst-case time and skips unreachable probes", () => {
    const g = probeGrid(SJSU, 1);
    expect(bestProbe(g, [30, null, 22, 40, 25, 25, 25, 25, 25])).toEqual(g[2]);
  });
  it("midpoint baseline is the candidate nearest the centroid", () => {
    const c = centroid([SJSU, SANTA_CLARA]);
    expect(nearestToCentroid([SJSU, SANTA_CLARA], [SJSU, c, SANTA_CLARA])).toBe(1);
  });
});

describe("explanation guardrails", () => {
  const facts = { placeName: "Boba Bar", minutes: { Anay: 18, Maya: 22, Priya: 20 }, longestMin: 22, gapMin: 4, midpointWorstMin: 48, midpointWorstName: "Maya" };
  it("accepts a sentence that only uses our numbers", () => {
    expect(isValidExplanation("Maya's trip drops from 48 to 22 min, and everyone is within 4 min of each other.", facts)).toBe(true);
  });
  it("rejects invented numbers and falls back to the template", () => {
    const r = chooseExplanation("Everyone arrives in about 15 minutes.", facts);
    expect(r.source).toBe("template");
    expect(r.text).toBe(templateExplanation(facts));
    expect(r.text).toContain("48 min for Maya");
  });
});
