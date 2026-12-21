/** Fixed-interval gate, e.g. for a weapon's fire rate. Time is passed in, so it is easy to test. */
export class Cooldown {
  private readyAt = 0;

  constructor(public intervalMs: number) {}

  isReady(now: number): boolean {
    return now >= this.readyAt;
  }

  /** Returns true and starts the cooldown if ready; otherwise returns false. */
  tryUse(now: number): boolean {
    if (!this.isReady(now)) return false;
    this.readyAt = now + this.intervalMs;
    return true;
  }

  /** 0 = just used, 1 = ready. */
  progress(now: number): number {
    if (this.intervalMs <= 0) return 1;
    const remaining = Math.max(0, this.readyAt - now);
    return 1 - remaining / this.intervalMs;
  }
}
