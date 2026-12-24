export interface BatchedDrainResult {
  itemsProcessed: number;
  claimPasses: number;
  saturated: boolean;
}

// Drain bounded batches until one is partial. A full final pass is marked
// saturated because more work may remain for the next scheduled invocation.
export async function drainInBatches(
  drainBatch: () => Promise<number>,
  batchSize: number,
  maxPasses: number,
): Promise<BatchedDrainResult> {
  let itemsProcessed = 0;
  for (let pass = 0; pass < maxPasses; pass += 1) {
    const processed = await drainBatch();
    itemsProcessed += processed;
    if (processed < batchSize) {
      return { itemsProcessed, claimPasses: pass + 1, saturated: false };
    }
  }
  return { itemsProcessed, claimPasses: maxPasses, saturated: true };
}

// Whether an hourly cron tick must wake a sleeping container. Outside these
// hours a tick drains only a container traffic already woke: the queues are
// almost always empty, and waking the container (and its database) to find
// that out is most of the idle bill.
export function cronMustWake(scheduledTime: number): boolean {
  const t = new Date(scheduledTime);
  const day = t.getUTCDay();
  const hour = t.getUTCHours();
  // Streak nudges fire Thu-Sat 17:00-20:59 player-local (ListStreakNudgeCandidates);
  // across UTC-12..UTC+14 that is Thu 03:00 to Sun 08:59 UTC.
  if (day >= 4 && day <= 6) return true;
  if (day === 0 && hour < 9) return true;
  // Once a day regardless, so the rest of the housekeeping never waits longer.
  return hour === 9;
}
