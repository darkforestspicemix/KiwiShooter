/** Hit points with clamping. Kept free of Phaser so it is easy to test. */
export class Health {
  current: number;

  constructor(public max: number) {
    this.current = max;
  }

  /** Raises (or lowers) the maximum; a raise also heals by the same amount. */
  setMax(max: number): void {
    const gain = max - this.max;
    this.max = max;
    this.current = Math.min(max, Math.max(this.current + Math.max(0, gain), this.isDead ? 0 : 1));
  }

  get isDead(): boolean {
    return this.current <= 0;
  }

  get fraction(): number {
    return this.max > 0 ? this.current / this.max : 0;
  }

  /** Applies damage. Returns true if this hit killed it (only once). */
  damage(amount: number): boolean {
    if (this.isDead || amount <= 0) return false;
    this.current = Math.max(0, this.current - amount);
    return this.isDead;
  }

  heal(amount: number): void {
    if (this.isDead || amount <= 0) return;
    this.current = Math.min(this.max, this.current + amount);
  }

  reset(): void {
    this.current = this.max;
  }
}
