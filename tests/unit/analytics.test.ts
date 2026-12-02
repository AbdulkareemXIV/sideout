import { describe, expect, it } from "vitest";

import {
  MIN_ATTEMPTS,
  perSet,
  playerMetrics,
  type StatCounts,
} from "@/features/analytics/metrics";

const counts = (stats: StatCounts): StatCounts => stats;

describe("player match metrics", () => {
  it("counts kills, attack errors and every attack attempt", () => {
    const metrics = playerMetrics(
      counts({
        "attack.kill": 6,
        "attack.error": 2,
        "attack.blocked": 1,
        "attack.inPlay": 3,
      }),
    );

    expect(metrics.kills).toBe(6);
    expect(metrics.attackErrors).toBe(3);
    expect(metrics.attackAttempts).toBe(12);
  });

  it("counts a blocked attack as an attack error", () => {
    const metrics = playerMetrics(
      counts({ "attack.kill": 4, "attack.blocked": 4, "attack.error": 2 }),
    );

    expect(metrics.attackErrors).toBe(6);
  });

  it("computes hitting efficiency as (kills - errors) / attempts", () => {
    const metrics = playerMetrics(
      counts({
        "attack.kill": 10,
        "attack.error": 2,
        "attack.inPlay": 8,
      }),
    );

    expect(metrics.hittingEfficiency).toBeCloseTo(0.4);
  });

  it("reports a negative hitting efficiency", () => {
    const metrics = playerMetrics(
      counts({ "attack.kill": 2, "attack.error": 7, "attack.inPlay": 1 }),
    );

    expect(metrics.hittingEfficiency).toBeCloseTo(-0.5);
  });

  it("counts points with a block assist worth half", () => {
    const metrics = playerMetrics(
      counts({
        "attack.kill": 4,
        "serve.ace": 3,
        "block.solo": 2,
        "block.assist": 3,
      }),
    );

    expect(metrics.points).toBe(10.5);
  });

  it("averages reception ratings including zero", () => {
    const metrics = playerMetrics(
      counts({
        "reception.rated3": 6,
        "reception.rated2": 2,
        "reception.rated1": 2,
        "reception.rated0": 2,
      }),
    );

    expect(metrics.receptionAttempts).toBe(12);
    expect(metrics.receptionAverage).toBeCloseTo(2);
  });

  it("computes kill, ace, serve error and perfect pass percentages", () => {
    const metrics = playerMetrics(
      counts({
        "attack.kill": 5,
        "attack.inPlay": 5,
        "serve.ace": 2,
        "serve.in": 6,
        "serve.error": 2,
        "reception.rated3": 5,
        "reception.rated2": 5,
      }),
    );

    expect(metrics.killPercentage).toBeCloseTo(0.5);
    expect(metrics.acePercentage).toBeCloseTo(0.2);
    expect(metrics.serveErrorPercentage).toBeCloseTo(0.2);
    expect(metrics.perfectPassPercentage).toBeCloseTo(0.5);
  });

  it("greys out a metric below the attempt threshold", () => {
    const metrics = playerMetrics(
      counts({ "attack.kill": 5, "attack.error": 4, "serve.ace": 9 }),
    );

    expect(metrics.attackAttempts).toBe(9);
    expect(metrics.hittingEfficiency).toBeNull();
    expect(metrics.killPercentage).toBeNull();
    expect(metrics.acePercentage).toBeNull();
  });

  it("shows a metric at exactly the attempt threshold", () => {
    const metrics = playerMetrics(
      counts({ "attack.kill": 5, "attack.error": 5 }),
    );

    expect(MIN_ATTEMPTS).toBe(10);
    expect(metrics.attackAttempts).toBe(10);
    expect(metrics.hittingEfficiency).toBe(0);
    expect(metrics.killPercentage).toBe(0.5);
  });

  it("has no metrics for a player with no stats", () => {
    const metrics = playerMetrics({});

    expect(metrics.attackAttempts).toBe(0);
    expect(metrics.receptionAttempts).toBe(0);
    expect(metrics.points).toBe(0);
    expect(metrics.hittingEfficiency).toBeNull();
    expect(metrics.receptionAverage).toBeNull();
    expect(metrics.killPercentage).toBeNull();
    expect(metrics.acePercentage).toBeNull();
    expect(metrics.serveErrorPercentage).toBeNull();
    expect(metrics.perfectPassPercentage).toBeNull();
  });
});

describe("per-set averages", () => {
  it("divides a total by the sets played", () => {
    expect(perSet(15, 3)).toBe(5);
  });

  it("has no average without sets", () => {
    expect(perSet(0, 0)).toBeNull();
  });
});
