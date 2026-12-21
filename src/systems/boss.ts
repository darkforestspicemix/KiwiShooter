import type { BossAttack } from '../config/balance';

export type BossPhase = 'roam' | 'windup' | 'act' | 'recover';

export interface BossBrainConfig {
  roamMs: number;
  windupMs: Record<BossAttack, number>;
  actCapMs: Record<BossAttack, number>;
  recoverMs: Record<BossAttack, number>;
  chargeMinRange: number;
  stompMaxRange: number;
  summonCooldownMs: number;
  enrageWindupMul: number;
  enrageRecoverMul: number;
}

export interface AttackContext {
  distance: number;
  canSummon: boolean; // cooldown ready and not too many rats out
}

/**
 * Weighted pick of the next attack. Stomp only up close, charge prefers range,
 * summon when allowed; repeating the last attack is less likely.
 */
export function chooseAttack(
  ctx: AttackContext,
  last: BossAttack | null,
  cfg: Pick<BossBrainConfig, 'chargeMinRange' | 'stompMaxRange'>,
  rng: () => number,
): BossAttack {
  const weights: Record<BossAttack, number> = {
    stomp: ctx.distance <= cfg.stompMaxRange ? 3 : 0,
    charge: ctx.distance >= cfg.chargeMinRange ? 3 : 1,
    summon: ctx.canSummon ? 2 : 0,
  };
  if (last) weights[last] *= 0.3;
  const entries = Object.entries(weights) as [BossAttack, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [attack, w] of entries) {
    if (w <= 0) continue;
    if (r < w) return attack;
    r -= w;
  }
  return 'charge'; // always possible
}

/** Time-driven attack cycle: roam → wind-up → act → recover → roam. Phaser-free, so it can be tested. */
export class BossBrain {
  phase: BossPhase = 'roam';
  attack: BossAttack | null = null;
  enraged = false;
  private until = 0;
  private lastAttack: BossAttack | null = null;
  private summonReadyAt = 0;

  constructor(private cfg: BossBrainConfig) {}

  reset(now: number): void {
    this.phase = 'roam';
    this.attack = null;
    this.lastAttack = null;
    this.enraged = false;
    this.until = now + this.cfg.roamMs;
    this.summonReadyAt = now + this.cfg.summonCooldownMs / 2; // no summon right at the start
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
        this.attack = chooseAttack(ctx, this.lastAttack, this.cfg, rng);
        const mul = this.enraged ? this.cfg.enrageWindupMul : 1;
        return this.enter('windup', now + this.cfg.windupMs[this.attack] * mul);
      }
      case 'windup':
        if (this.attack === 'summon') this.summonReadyAt = now + this.cfg.summonCooldownMs;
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
