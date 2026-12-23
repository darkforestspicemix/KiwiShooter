import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = (init: Record<string, string> = {}) => ({ data: { ...init }, getItem(k: string) { return this.data[k] ?? null; }, setItem(k: string, v: string) { this.data[k] = v; } });

describe('modelSet', () => {
  beforeEach(() => vi.resetModules());
  const load = () => import('../src/view/modelSet');

  it('starts with the current models', async () => {
    expect((await load()).modelSet(store(), '')).toBe('old');
  });
  it('remembers a choice', async () => {
    const st = store();
    (await load()).setModelSet('new', st);
    vi.resetModules();
    expect((await load()).modelSet(st, '')).toBe('new');
  });
  it('takes one from the address, and keeps it', async () => {
    const st = store();
    expect((await load()).modelSet(st, '?play&models=new')).toBe('new');
    vi.resetModules();
    expect((await load()).modelSet(st, '')).toBe('new');
  });
  it('works without storage, and ignores nonsense', async () => {
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    const m = await load();
    expect(m.modelSet(broken, '?models=what')).toBe('old');
    m.setModelSet('new', broken);
    expect(m.modelSet(broken, '')).toBe('new');
  });
});
