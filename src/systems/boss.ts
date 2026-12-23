import { BOAR, type BoarAttack } from '../config/balance';

export type BossPhase = 'roam' | 'windup' | 'act' | 'recover';

export interface BossBrainConfig<A extends string> {
  roamMs: number;
  windupMs: Record<A, number>;
  actCapMs: Record<A, number>;
  recoverMs: Record<A, number>;
  /** The attack that calls in minions; it has its own cooldown. */
  summonAttack: A;
  summonCooldownMs: number;
  enrageWindupMul: number;
  enrageRecoverMul: number;
}

export interface AttackContext {
  distance: number;
  canSummon: boolean; // cooldown ready and not too many minions out
}

export type AttackChooser<A extends string> = (ctx: AttackContext, last: A | null, rng: () => number) => A;

/** Weighted random pick; the last attack is made less likely so bosses vary. */
export function weightedPick<A extends string>(weights: Record<A, number>, last: A | null, rng: () => number, fallback: A): A {
  const w = { ...weights };
  if (last && w[last] !== undefined) w[last] *= 0.3;
  const entries = Object.entries(w) as [A, number][];
  const total = entries.reduce((s, [, v]) => s + v, 0);
  let r = rng() * total;
  for (const [attack, v] of entries) {
    if (v <= 0) continue;
    if (r < v) return attack;
    r -= v;
  }
  return fallback;
}

/** The Wild Boar: stomp only up close, charge prefers range, summon when allowed. */
export function chooseAttack(
  ctx: AttackContext,
  last: BoarAttack | null,
  cfg: { chargeMinRange: number; stompMaxRange: number },
  rng: () => number,
): BoarAttack {
  return weightedPick<BoarAttack>(
    {
      stomp: ctx.distance <= cfg.stompMaxRange ? 3 : 0,
      charge: ctx.distance >= cfg.chargeMinRange ? 3 : 1,
      summon: ctx.canSummon ? 2 : 0,
    },
    last,
    rng,
    'charge',
  );
}

export const boarChooser: AttackChooser<BoarAttack> = (ctx, last, rng) => chooseAttack(ctx, last, BOAR, rng);

/** Time-driven attack cycle: roam → wind-up → act → recover → roam. Phaser-free, so it can be tested. */
export class BossBrain<A extends string> {
  phase: BossPhase = 'roam';
  attack: A | null = null;
  enraged = false;
  private until = 0;
  private lastAttack: A | null = null;
  private summonReadyAt = 0;

  constructor(
    private cfg: BossBrainConfig<A>,
    private choose: AttackChooser<A>,
  ) {}

  reset(now: number): void {
    this.phase = 'roam';
    this.attack = null;
    this.lastAttack = null;
    this.enraged = false;
    this.until = now + this.cfg.roamMs;
    this.summonReadyAt = now + this.cfg.summonCooldownMs / 2; // no summon right at the start
  }

  /** How much shorter its warnings are once enraged. */
  get windupMul(): number {
    return this.cfg.enrageWindupMul;
  }

  enrage(): void {
    this.enraged = true;
  }

  summonReady(now: number): boolean {
    return now >= this.summonReadyAt;
  }

  /** Advances the cycle. Returns the new phase when it changes, otherwise null. */
  update(now: number, ctx: AttackContext, rng: () => number): BossPhase | null {
    if (now < this.until) return null;
    switch (this.phase) {
      case 'roam': {
        this.attack = this.choose(ctx, this.lastAttack, rng);
        const mul = this.enraged ? this.cfg.enrageWindupMul : 1;
        return this.enter('windup', now + this.cfg.windupMs[this.attack] * mul);
      }
      case 'windup':
        if (this.attack === this.cfg.summonAttack) this.summonReadyAt = now + this.cfg.summonCooldownMs;
        return this.enter('act', now + this.cfg.actCapMs[this.attack!]);
      case 'act':
        return this.endAct(now);
      case 'recover':
        this.lastAttack = this.attack;
        return this.enter('roam', now + this.cfg.roamMs * (this.enraged ? 0.6 : 1));
    }
  }

  /** Ends the current attack early (e.g. a charge that covered its distance). */
  endAct(now: number): BossPhase {
    const mul = this.enraged ? this.cfg.enrageRecoverMul : 1;
    return this.enter('recover', now + (this.attack ? this.cfg.recoverMs[this.attack] : 0) * mul);
  }

  /** Cancels a wind-up or attack and recovers for `ms` (stunned, dazed). */
  interrupt(now: number, ms: number): void {
    this.lastAttack = this.attack;
    this.enter('recover', now + ms);
  }

  private enter(phase: BossPhase, until: number): BossPhase {
    this.phase = phase;
    this.until = until;
    return phase;
  }
}
