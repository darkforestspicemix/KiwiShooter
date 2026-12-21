/** Hit points with clamping. Kept free of Phaser so it is easy to test. */
export class Health {
  current: number;

  constructor(readonly max: number) {
    this.current = max;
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
