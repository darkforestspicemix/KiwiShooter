/** Stable numeric ids for game objects, so views can keep their own object per entity. */
const ids = new WeakMap<object, number>();
let next = 1;

export function idOf(obj: object): number {
  let id = ids.get(obj);
  if (id === undefined) {
    id = next++;
    ids.set(obj, id);
  }
  return id;
}
