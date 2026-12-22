import type { ViewEvent } from './types';

type Listener = (e: ViewEvent) => void;

/** Tiny event bus for visual effects. Phaser-free. */
export class ViewBus {
  private listeners = new Set<Listener>();

  on(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(e: ViewEvent): void {
    for (const fn of this.listeners) fn(e);
  }

  clear(): void {
    this.listeners.clear();
  }

  get size(): number {
    return this.listeners.size;
  }
}
