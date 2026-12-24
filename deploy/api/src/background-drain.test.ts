import { describe, expect, it, vi } from "vitest";

import { cronMustWake, drainInBatches } from "./background-drain";

describe("drainInBatches", () => {
  it("reports the empty claim pass without processed items", async () => {
    const drain = vi.fn().mockResolvedValue(0);
    await expect(drainInBatches(drain, 100, 20)).resolves.toEqual({
      itemsProcessed: 0,
      claimPasses: 1,
      saturated: false,
    });
    expect(drain).toHaveBeenCalledTimes(1);
  });

  it("stops after the first partial batch", async () => {
    const drain = vi.fn().mockResolvedValueOnce(100).mockResolvedValueOnce(25);
    await expect(drainInBatches(drain, 100, 20)).resolves.toEqual({
      itemsProcessed: 125,
      claimPasses: 2,
      saturated: false,
    });
  });

  it("marks a fully consumed pass budget as saturated", async () => {
    const drain = vi.fn().mockResolvedValue(100);
    await expect(drainInBatches(drain, 100, 2)).resolves.toEqual({
      itemsProcessed: 200,
      claimPasses: 2,
      saturated: true,
    });
  });
});

describe("cronMustWake", () => {
  const at = (iso: string) => Date.parse(iso);

  it("wakes through the streak-nudge window in every timezone", () => {
    expect(cronMustWake(at("2026-12-24T03:00:00Z"))).toBe(true); // Thu, UTC+14 evening
    expect(cronMustWake(at("2026-12-26T23:00:00Z"))).toBe(true); // Sat
    expect(cronMustWake(at("2026-12-27T08:00:00Z"))).toBe(true); // Sun, UTC-12 Sat evening
  });

  it("wakes once a day outside the window", () => {
    expect(cronMustWake(at("2026-12-22T09:00:00Z"))).toBe(true); // Tue
    expect(cronMustWake(at("2026-12-27T09:00:00Z"))).toBe(true); // Sun
  });

  it("lets other ticks skip a sleeping container", () => {
    expect(cronMustWake(at("2026-12-22T10:00:00Z"))).toBe(false); // Tue
    expect(cronMustWake(at("2026-12-23T23:00:00Z"))).toBe(false); // Wed
    expect(cronMustWake(at("2026-12-27T10:00:00Z"))).toBe(false); // Sun
  });
});
