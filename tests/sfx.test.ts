import { describe, expect, it } from 'vitest';
import { RateLimiter, Sfx, loadMuted, saveMuted } from '../src/audio/sfx';

const memStorage = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('mute setting', () => {
  it('defaults to sound on and persists toggles', () => {
    const st = memStorage();
    expect(loadMuted(st)).toBe(false);
    saveMuted(st, true);
    expect(loadMuted(st)).toBe(true);
    const s = new Sfx(st);
    expect(s.muted).toBe(true);
    expect(s.toggleMute()).toBe(false);
    expect(loadMuted(st)).toBe(false);
  });
  it('survives blocked storage', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(loadMuted(broken)).toBe(false);
    expect(() => saveMuted(broken, true)).not.toThrow();
  });
});

describe('Sfx without audio (tests, or before the first click)', () => {
  it('never throws', () => {
    const s = new Sfx(memStorage());
    expect(() => s.unlock()).not.toThrow();
    expect(() => s.play('boom')).not.toThrow();
    expect(() => s.play('kiwiCall')).not.toThrow();
  });
});

describe('RateLimiter', () => {
  it('allows one event per gap per key', () => {
    const r = new RateLimiter();
    expect(r.allow('hit', 0, 35)).toBe(true);
    expect(r.allow('hit', 20, 35)).toBe(false);
    expect(r.allow('die', 20, 35)).toBe(true);
    expect(r.allow('hit', 35, 35)).toBe(true);
  });
  it('a zero gap always allows', () => {
    const r = new RateLimiter();
    expect(r.allow('boom', 0, 0)).toBe(true);
    expect(r.allow('boom', 0, 0)).toBe(true);
  });
});
