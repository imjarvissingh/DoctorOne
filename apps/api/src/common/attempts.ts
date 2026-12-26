/**
 * Counts sign-in attempts per account, in this process only. It backs up the per-address limit,
 * which someone using many addresses can get around.
 */
export class Attempts {
  private readonly seen = new Map<string, { count: number; until: number }>();

  constructor(
    private readonly max = 10,
    private readonly windowMs = 15 * 60_000,
    private readonly size = 10_000,
  ) {}

  /** Records one attempt. False once the account has used up its attempts for the window. */
  take(key: string, now = Date.now()): boolean {
    let entry = this.seen.get(key);
    if (!entry || entry.until <= now) {
      this.seen.delete(key);
      if (this.seen.size >= this.size) this.seen.delete(this.seen.keys().next().value!);
      entry = { count: 0, until: now + this.windowMs };
      this.seen.set(key, entry);
    }
    entry.count += 1;
    return entry.count <= this.max;
  }

  clear(key: string): void {
    this.seen.delete(key);
  }
}
