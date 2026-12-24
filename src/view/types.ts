import type { EnemyKind, MortarLook, PickupKind } from '../config/balance';
import type { Biome } from '../config/chapters';
import type { Ellipse } from '../systems/terrain';

/**
 * Plain data describing what to draw. The game logic (Phaser physics) is the single source of truth;
 * any view (the 2D Phaser sprites, the 3D Three.js layer) draws from this, so both always agree.
 */

export type ObstacleType = 'tree' | 'rock' | 'log' | 'logV' | 'drift';

/** The static map, described once per chapter. */
export interface MapDescription {
  biome: Biome;
  width: number;
  height: number;
  obstacles: { id: number; type: ObstacleType; x: number; y: number; w: number; h: number }[];
  ice: Ellipse[];
  rockPools: Ellipse[];
  /** Volcano only: cracks that fill with lava now and then. */
  cracks: { path: { x: number; y: number }[]; width: number }[];
  /** Autumn only: piles of leaves. */
  piles: { x: number; y: number; r: number }[];
  /** Caves only: lantern mushrooms. */
  lamps: { x: number; y: number }[];
  /** Geyser Fields only: the geysers' mouths. */
  vents: { x: number; y: number }[];
  /** Geyser Fields: hot pools and mud. Stormy Fiord: puddles. Swamp: bog. Desert: quicksand. */
  pools: { x: number; y: number; r: number; kind: 'hot' | 'mud' | 'puddle' | 'bog' | 'quicksand' }[];
  /** Coast only: how far the sea floods from the bottom edge at high tide. */
  floodDepth: number;
}

/** What a map's own dangers look like right now, in the order of the MapDescription's lists. */
export interface TerrainView {
  /** Each crack, 0 cold to 1 full of lava. */
  heat?: number[];
  /** Each geyser: 0 quiet, up to 0.5 bubbling, 1 going off. */
  vents?: number[];
  piles?: { up: boolean; shake: number }[];
  /** Caves: how far the kiwi's lamp reaches, 1 as usual. Set means the map is dark. */
  light?: number;
  /** Desert: how hard the sandstorm blows, 0 to 1, and which way (radians). */
  storm?: number;
  wind?: number;
}

/** A ring of water rolling outward, with gaps to slip through (radians). */
export interface RingWaveView {
  id: number;
  x: number;
  y: number;
  r: number;
  gaps: number[];
  gap: number;
  alpha: number;
}

/** A way on to the next map. */
export interface PortalView {
  x: number;
  y: number;
  color: number;
}

export type StatusIcon = 'alert' | 'dizzy' | null;

export interface ActorView {
  id: number;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  visible: boolean;
  alpha: number;
  /** Texture key: tells a view which pose to show (e.g. 'hedgehog-curled', 'bighog-ball'). */
  pose: string;
  status: StatusIcon;
  /** Hit flash, frost tint, etc. null when untinted. */
  tint: number | null;
  /** Height above the ground (3D units). */
  lift: number;
}

export interface EnemyView extends ActorView {
  kind: EnemyKind;
  boss: boolean;
  /** Bigger than its kind (a wanted one); 1 for most. The scales above don't include it. */
  size: number;
  untargetable: boolean;
  burning: boolean;
  /** Its burn is poison. */
  poisoned: boolean;
  /** Its place in a chain (centipedes): 0 at the head. */
  link: number;
}

export interface ProjectileView {
  id: number;
  texture: string;
  x: number;
  y: number;
  rotation: number;
  hostile: boolean;
}

export interface PickupView {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  visible: boolean;
}

/** Things that belong to a goal: what to gather, guard, or bring it to. */
export type PropKind = 'grub' | 'egg' | 'nest' | 'burrow' | 'lantern' | 'web' | 'vortex' | 'geyser' | 'buoy' | 'puffer' | 'hive' | 'snowball' | 'ice';

export interface PropView {
  id: number;
  kind: PropKind;
  x: number;
  y: number;
  rotation: number;
  /** Height above the ground in 3D units: an egg on a thief's back. */
  lift: number;
  /** Being carried: no need to shine for attention. */
  held: boolean;
  visible: boolean;
  /** Things that grow: a snowball's radius in px, how far a pufferfish is blown up (1: not at all), the size of whoever is in the ice. */
  size?: number;
  /** How far it has rolled, in px. */
  spin?: number;
}

/** A coloured ring under a predator that matters to the goal. */
export type MarkKind = 'bounty' | 'guard' | 'thief';

export interface MarkView {
  id: number;
  x: number;
  y: number;
  kind: MarkKind;
  radius: number;
}

export const MARK_COLOR: Record<MarkKind, number> = { bounty: 0xffc23a, guard: 0xff8a3d, thief: 0xff4a38 };

/** Everything that moves or changes, for one frame. */
export interface WorldSnapshot {
  time: number;
  kiwi: ActorView;
  enemies: EnemyView[];
  projectiles: ProjectileView[];
  pickups: PickupView[];
  props: PropView[];
  marks: MarkView[];
  /** 0 by day, 1 at night (foraging). Views ease into it. */
  night: number;
  terrain: TerrainView;
  waves: RingWaveView[];
  portals: PortalView[];
  /** Obstacles destroyed so far (snowdrifts), and those cracked. */
  removedObstacles: number[];
  crackedObstacles: number[];
  /** 0 = low tide, 1 = high tide; null on maps without a tide. */
  tideLevel: number | null;
  /** Centre of the 2D camera's view. Only meaningful in 2D: Phaser stops updating a hidden camera. */
  camera: { x: number; y: number };
  aim: { x: number; y: number };
}

/** A burst without fire: what a pufferfish, a snowball or a beehive leaves behind. */
export type SoftBlast = 'spray' | 'snow' | 'honey';

/** Short-lived visual effects, announced as they happen so every view can show them. */
export type ViewEvent =
  | { type: 'hit'; x: number; y: number; tint: number }
  | { type: 'death'; x: number; y: number; kind: EnemyKind; pose: string }
  | { type: 'blast'; x: number; y: number; radius: number; scorch: boolean; look?: SoftBlast }
  | { type: 'snowPuff'; x: number; y: number }
  /** A pile of leaves flying apart. */
  | { type: 'leaves'; x: number; y: number; n: number }
  /** A rock on its way down, to land at `landsAt` (game time). */
  | { type: 'drop'; x: number; y: number; look: 'boulder' | 'stalactite'; landsAt: number; radius: number }
  /** Lightning, just now; `puddle`: into water, which lights up all over. */
  | { type: 'bolt'; x: number; y: number; radius: number; puddle: boolean }
  /** A ball of mud bursting. */
  | { type: 'splat'; x: number; y: number; radius: number }
  /** A spark jumping from one enemy to the next. */
  /** `from`: how high it starts (3D units), if not at an enemy's back. */
  | { type: 'spark'; path: { x: number; y: number }[]; from?: number }
  /** An electric eel lets go of everything it has. */
  | { type: 'zap'; x: number; y: number; radius: number }
  /** A toad's tongue, out and back. */
  | { type: 'tongue'; x: number; y: number; toX: number; toY: number; ms: number }
  /** About to blow up. */
  | { type: 'fuse'; x: number; y: number; ms: number }
  /** Everything here goes up in the air on a column of water. */
  | { type: 'gush'; x: number; y: number; radius: number }
  | { type: 'kiwiHurt' }
  | { type: 'shake'; ms: number; intensity: number }
  | { type: 'floatText'; x: number; y: number; text: string; color: string; size: number }
  /** A warning ring on the ground (boss stomp, eruption). Lasts until `untilMs` (game time) or ringEnd. */
  | { type: 'ring'; id: number; x: number; y: number; radius: number; color: number; grow: boolean; untilMs: number }
  | { type: 'ringEnd'; id: number }
  /** A lobbed mortar egg: from, to, flight time. It lands as a 'blast'. */
  | { type: 'lob'; fromX: number; fromY: number; toX: number; toY: number; ms: number; blastRadius: number; look?: MortarLook | 'ink'; standsMs?: number }
  /** Spores hang about here for a while, or lava lies about. */
  | { type: 'cloud'; x: number; y: number; radius: number; ms: number; look?: 'spores' | 'lava' | 'ink' }
  | { type: 'shockwave'; x: number; y: number; radius: number };
